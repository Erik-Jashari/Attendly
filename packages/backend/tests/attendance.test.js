import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ActiveStudentRule } from '../src/business/attendance/ActiveStudentRule.js';
import { AttendanceService } from '../src/business/attendance/AttendanceService.js';
import { DuplicateScanRule } from '../src/business/attendance/DuplicateScanRule.js';
import { EnrollmentRule } from '../src/business/attendance/EnrollmentRule.js';
import { ScanValidator } from '../src/business/attendance/ScanValidator.js';

const START = new Date('2026-12-10T09:00:00Z');
const minutesAfterStart = (m, ms = 0) => new Date(START.getTime() + m * 60_000 + ms);

class FakeRepository {
  records = [];
  students = new Map([['s1', { isActive: true }], ['s2', { isActive: true }]]);
  enrolled = ['s1', 's2'];

  async findStudent(id) { return this.students.get(id); }
  async isEnrolled(id) { return this.enrolled.includes(id); }
  async findById(id) { return this.records.find((r) => r.id === id); }
  async findBySessionAndStudent(sessionId, studentId) {
    return this.records.find((r) => r.sessionId === sessionId && r.studentId === studentId);
  }
  async create(data) {
    // Check and insert without await in between, like the unique constraint in the database.
    if (this.records.some((r) => r.sessionId === data.sessionId && r.studentId === data.studentId)) {
      return null;
    }
    const record = { id: `r${this.records.length + 1}`, ...data };
    this.records.push(record);
    return record;
  }
  async createAbsentForMissing(sessionId) {
    for (const studentId of this.enrolled) {
      await this.create({ sessionId, studentId, status: 'ABSENT' });
    }
  }
  async changeStatus(id, from, to) {
    const record = this.records.find((r) => r.id === id && r.status === from);
    if (record) record.status = to;
    return Boolean(record);
  }
}

function setup({ at = minutesAfterStart(1), status = 'OPEN' } = {}) {
  const repository = new FakeRepository();
  const session = { id: 'c1', courseId: 'k1', professorId: 'p1', status, startTime: START };
  const sessions = {
    async validateToken(value) {
      if (value === 'ok') return session;
      throw Object.assign(new Error('bad'), { name: 'InvalidTokenError' });
    },
    async getSession() { return session; },
  };
  const validator = new ScanValidator([
    new ActiveStudentRule(repository),
    new EnrollmentRule(repository),
    new DuplicateScanRule(repository),
  ]);
  const service = new AttendanceService({ repository, sessions, validator, now: () => at });
  return { service, repository };
}

const rejects = (promise, reason) => assert.rejects(promise, { reason });

test('PRESENT up to exactly 15 minutes after start', async () => {
  const { service } = setup({ at: minutesAfterStart(15) });
  assert.equal((await service.scan('ok', 's1')).status, 'PRESENT');
});

test('LATE after 15 minutes', async () => {
  const { service } = setup({ at: minutesAfterStart(15, 1) });
  assert.equal((await service.scan('ok', 's1')).status, 'LATE');
});

test('rejection reasons, and nothing is stored', async () => {
  const { service, repository } = setup();
  await rejects(service.scan('expired', 's1'), 'INVALID_TOKEN');
  repository.students.set('s1', { isActive: false });
  await rejects(service.scan('ok', 's1'), 'NOT_ACTIVE');
  repository.enrolled = [];
  await rejects(service.scan('ok', 's2'), 'NOT_ENROLLED');
  assert.equal(repository.records.length, 0);
});

test('second scan is ALREADY_SCANNED, also when both are concurrent', async () => {
  const { service, repository } = setup();
  const results = await Promise.allSettled([service.scan('ok', 's1'), service.scan('ok', 's1')]);
  assert.deepEqual(results.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
  assert.equal(results.find((r) => r.reason).reason.reason, 'ALREADY_SCANNED');
  await rejects(service.scan('ok', 's1'), 'ALREADY_SCANNED');
  assert.equal(repository.records.length, 1);
});

test('closing a session creates absences exactly once', async () => {
  const { service, repository } = setup({ status: 'CLOSED' });
  await service.onSessionClosed('c1');
  await service.onSessionClosed('c1');
  assert.deepEqual(repository.records.map((r) => r.status), ['ABSENT', 'ABSENT']);
});

test('absences are not created for a session that is still open', async () => {
  const { service } = setup();
  await assert.rejects(service.onSessionClosed('c1'), { name: 'InvalidStateError' });
});

test('only ABSENT can become EXCUSED', async () => {
  const { service, repository } = setup();
  const present = await service.scan('ok', 's1');
  await assert.rejects(service.markExcused(present.id), { name: 'InvalidStateError' });
  await assert.rejects(service.markExcused('missing'), { name: 'NotFoundError' });
  await repository.createAbsentForMissing('c1');
  await service.markExcused('r2');
  assert.equal((await service.getRecord('r2')).status, 'EXCUSED');
});

test('period must be ordered; session records only for its professor', async () => {
  const { service } = setup();
  await assert.rejects(service.getRecords('k1', new Date(2), new Date(1)), { status: 400 });
  await assert.rejects(service.getSessionRecords('c1', 'other'), { name: 'ForbiddenError' });
});
