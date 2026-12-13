import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { test } from 'node:test';
/* global fetch */
import express from 'express';
import { AttendanceCalculator } from '../src/business/reports/AttendanceCalculator.js';
import { AttendanceReport } from '../src/business/reports/AttendanceReport.js';
import { CsvReportExporter } from '../src/business/reports/CsvReportExporter.js';
import { PdfReportExporter } from '../src/business/reports/PdfReportExporter.js';
import { LimitStatus } from '../src/business/reports/LimitStatus.js';
import { ReportsService } from '../src/business/reports/ReportsService.js';
import { StudentSummary } from '../src/business/reports/StudentSummary.js';
import { ReportsRepository } from '../src/data/reports/ReportsRepository.js';
import { createToken } from '../src/common/auth/token.js';
import { DomainErrorCode } from '../src/common/errors/domain-errors.js';
import { errorHandler } from '../src/common/http/error-handler.js';
import { ReportsController } from '../src/presentation/reports/ReportsController.js';
import { ReportsRoutes } from '../src/presentation/reports/ReportsRoutes.js';

const calc = new AttendanceCalculator();
const records = (...statuses) => statuses.map((status) => ({ status }));

// ---------- AttendanceCalculator.attendanceRate ----------

test('attendanceRate: (PRESENT + LATE) / (PRESENT + LATE + ABSENT) × 100', () => {
  assert.equal(calc.attendanceRate(records('PRESENT', 'LATE', 'ABSENT', 'PRESENT')), 75);
});

test('attendanceRate: EXCUSED records do not count', () => {
  assert.equal(calc.attendanceRate(records('PRESENT', 'EXCUSED', 'EXCUSED', 'ABSENT')), 50);
});

test('attendanceRate: rounded to one decimal', () => {
  assert.equal(calc.attendanceRate(records('PRESENT', 'PRESENT', 'ABSENT')), 66.7);
});

test('attendanceRate: null when there is nothing to count', () => {
  assert.equal(calc.attendanceRate([]), null);
  assert.equal(calc.attendanceRate(records('EXCUSED')), null);
});

// ---------- AttendanceCalculator.unexcusedAbsences ----------

test('unexcusedAbsences counts only ABSENT', () => {
  assert.equal(calc.unexcusedAbsences(records('ABSENT', 'EXCUSED', 'LATE', 'ABSENT')), 2);
});

// ---------- AttendanceCalculator.limitStatus ----------

test('limitStatus with maxAbsences = 3', () => {
  assert.equal(calc.limitStatus(0, 3), LimitStatus.OK);
  assert.equal(calc.limitStatus(1, 3), LimitStatus.OK);
  assert.equal(calc.limitStatus(2, 3), LimitStatus.WARNING); // one absence left
  assert.equal(calc.limitStatus(3, 3), LimitStatus.WARNING); // at the limit
  assert.equal(calc.limitStatus(4, 3), LimitStatus.OVER_LIMIT);
});

test('limitStatus with maxAbsences = 1: the first absence already warns', () => {
  assert.equal(calc.limitStatus(0, 1), LimitStatus.WARNING);
  assert.equal(calc.limitStatus(1, 1), LimitStatus.WARNING);
  assert.equal(calc.limitStatus(2, 1), LimitStatus.OVER_LIMIT);
});

// ---------- «constant» value objects ----------

test('AttendanceReport cannot be changed after creation', () => {
  const student = new StudentSummary({
    studentId: 's1', studentNumber: '001', fullName: 'A B',
    present: 1, late: 0, absent: 0, excused: 0,
    attendanceRate: 100, unexcusedAbsences: 0, limitStatus: LimitStatus.OK,
  });
  const report = new AttendanceReport({
    courseId: 'k1', courseCode: 'SE101', courseName: 'Software',
    generatedAt: new Date(), periodFrom: new Date(), periodTo: new Date(),
    attendanceRate: 100, studentsOverLimit: 0, students: [student],
  });
  assert.throws(() => { 'use strict'; report.attendanceRate = 0; }, TypeError);
  assert.throws(() => report.students.push(student), TypeError);
  assert.throws(() => { student.absent = 5; }, TypeError);
});

// ---------- ReportsRepository (with a fake Prisma client) ----------

test('ReportsRepository.teachesCourse asks for the "teaches" link and returns a Boolean', async () => {
  let where;
  const db = { course: { count: async (q) => { where = q.where; return 1; } } };
  assert.equal(await new ReportsRepository(db).teachesCourse('p1', 'k1'), true);
  assert.deepEqual(where, { id: 'k1', professors: { some: { id: 'p1' } } });
});

test('ReportsRepository.findActiveStudents returns only the students of ACTIVE enrollments', async () => {
  let where;
  const student = { id: 's1', studentNumber: '001', firstName: 'A', lastName: 'B' };
  const db = { enrollment: { findMany: async (q) => { where = q.where; return [{ student }]; } } };
  assert.deepEqual(await new ReportsRepository(db).findActiveStudents('k1'), [student]);
  assert.deepEqual(where, { courseId: 'k1', status: 'ACTIVE' });
});

test('ReportsRepository.findCoursesByIds does not query the database for an empty list', async () => {
  const db = { course: { findMany: async () => assert.fail('should not query') } };
  assert.deepEqual(await new ReportsRepository(db).findCoursesByIds([]), []);
});

// ---------- ReportsService (with fake repository, attendance and sessions) ----------

const day = (d) => new Date(`2026-12-${String(d).padStart(2, '0')}T00:00:00Z`);

function setupReports() {
  // Course k1 (max 2 absences), taught by p1; two active students.
  const sessions = new Map([
    ['c1', { id: 'c1', courseId: 'k1', status: 'CLOSED', date: day(1), startTime: day(1) }],
    ['c2', { id: 'c2', courseId: 'k1', status: 'CLOSED', date: day(5), startTime: day(5) }],
    ['c3', { id: 'c3', courseId: 'k1', status: 'CLOSED', date: day(8), startTime: day(8) }],
    ['c4', { id: 'c4', courseId: 'k1', status: 'OPEN', date: day(9), startTime: day(9) }],
    ['c9', { id: 'c9', courseId: 'k2', status: 'CLOSED', date: day(6), startTime: day(6) }],
  ]);
  const records = [
    { id: 'r1', sessionId: 'c1', studentId: 's1', status: 'ABSENT' }, // before the period
    { id: 'r2', sessionId: 'c2', studentId: 's1', status: 'ABSENT' },
    { id: 'r3', sessionId: 'c3', studentId: 's1', status: 'ABSENT' },
    { id: 'r4', sessionId: 'c4', studentId: 's1', status: 'PRESENT' }, // OPEN: not counted
    { id: 'r5', sessionId: 'c1', studentId: 's2', status: 'PRESENT' },
    { id: 'r6', sessionId: 'c2', studentId: 's2', status: 'LATE' },
    { id: 'r7', sessionId: 'c3', studentId: 's2', status: 'EXCUSED' },
    { id: 'r8', sessionId: 'c9', studentId: 's1', status: 'PRESENT' }, // other course
  ];
  const getSessionCalls = [];
  const repository = {
    async findCourse(id) {
      if (id === 'k1') return { id: 'k1', code: 'SE101', name: 'Software', maxAbsences: 2 };
      return null;
    },
    async teachesCourse(professorId) { return professorId === 'p1'; },
    async findCoursesTaughtBy(professorId) {
      return professorId === 'p1' ? [{ id: 'k1', code: 'SE101', name: 'Software' }] : [];
    },
    async findActiveStudents() {
      return [
        { id: 's1', studentNumber: '001', firstName: 'Arta', lastName: 'Berisha' },
        { id: 's2', studentNumber: '002', firstName: 'Blerim', lastName: 'Gashi' },
      ];
    },
    async findCoursesByIds(ids) {
      const all = [
        { id: 'k1', code: 'SE101', name: 'Software', maxAbsences: 2 },
        { id: 'k2', code: 'DB201', name: 'Databaza', maxAbsences: 3 },
      ];
      return all.filter((c) => ids.includes(c.id));
    },
  };
  const attendance = {
    async getRecords(courseId, _from, to) {
      return records.filter((r) => {
        const s = sessions.get(r.sessionId);
        return s.courseId === courseId && s.date <= to;
      });
    },
    async getStudentRecords(studentId) {
      return records
        .filter((r) => r.studentId === studentId)
        .sort((a, b) => sessions.get(b.sessionId).date - sessions.get(a.sessionId).date);
    },
  };
  const sessionsService = {
    async getSession(id) { getSessionCalls.push(id); return sessions.get(id); },
  };
  const now = new Date('2026-12-13T12:00:00Z');
  const service = new ReportsService({ repository, attendance, sessions: sessionsService, now: () => now });
  return { service, getSessionCalls, now };
}

test('generateReport: rate over the period, limit over the whole course up to "to"', async () => {
  const { service, now } = setupReports();
  const report = await service.generateReport('k1', 'p1', day(3), day(10));

  assert.equal(report.courseCode, 'SE101');
  assert.equal(report.generatedAt, now);
  const [s1, s2] = report.students;
  // s1: in the period ABSENT, ABSENT (c4 is OPEN); before it one more ABSENT → m = 3 > 2
  assert.deepEqual([s1.present, s1.absent, s1.attendanceRate], [0, 2, 0]);
  assert.equal(s1.unexcusedAbsences, 3);
  assert.equal(s1.limitStatus, LimitStatus.OVER_LIMIT);
  // s2: LATE and EXCUSED in the period → 100 %, no absences
  assert.deepEqual([s2.late, s2.excused, s2.attendanceRate], [1, 1, 100]);
  assert.equal(s2.limitStatus, LimitStatus.OK);
  // course: LATE / (LATE + ABSENT + ABSENT) = 33.3 %
  assert.equal(report.attendanceRate, 33.3);
  assert.equal(report.studentsOverLimit, 1);
});

test('generateReport calls getSession once per session, not once per record', async () => {
  const { service, getSessionCalls } = setupReports();
  await service.generateReport('k1', 'p1', day(1), day(10));
  assert.deepEqual(getSessionCalls.sort(), ['c1', 'c2', 'c3', 'c4']);
});

test('generateReport: unknown course → NOT_FOUND, other professor → FORBIDDEN', async () => {
  const { service } = setupReports();
  await assert.rejects(service.generateReport('kX', 'p1', day(1), day(2)), { code: DomainErrorCode.NOT_FOUND });
  await assert.rejects(service.generateReport('k1', 'p2', day(1), day(2)), { code: DomainErrorCode.FORBIDDEN });
});

test('generateReport: "from" after "to" or an invalid date → INVALID_INPUT', async () => {
  const { service } = setupReports();
  await assert.rejects(service.generateReport('k1', 'p1', day(5), day(1)), { code: DomainErrorCode.INVALID_INPUT });
  await assert.rejects(service.generateReport('k1', 'p1', new Date('x'), day(1)), { code: DomainErrorCode.INVALID_INPUT });
});

test('generateReport: no records in the period → attendanceRate is null', async () => {
  const { service } = setupReports();
  const report = await service.generateReport('k1', 'p1', day(20), day(25));
  assert.equal(report.attendanceRate, null);
  assert.equal(report.students[1].attendanceRate, null);
});

test('getStudentOverview: one CourseAttendance per course, sorted by name, only CLOSED sessions', async () => {
  const { service } = setupReports();
  const overview = await service.getStudentOverview('s1');

  assert.deepEqual(overview.map((c) => c.courseName), ['Databaza', 'Software']);
  const software = overview[1];
  assert.deepEqual(software.records.map((r) => r.id), ['r3', 'r2', 'r1']); // newest first, no OPEN c4
  assert.equal(software.unexcusedAbsences, 3);
  assert.equal(software.limitStatus, LimitStatus.OVER_LIMIT);
  assert.equal(overview[0].limitStatus, LimitStatus.OK);
});

test('getStudentOverview: a student without records gets an empty list', async () => {
  const { service } = setupReports();
  assert.deepEqual(await service.getStudentOverview('s3'), []);
});

// ---------- CsvReportExporter and exportReport (Strategy) ----------

test('CsvReportExporter: BOM, header, one row per student, quoting', async () => {
  const { service } = setupReports();
  const report = await service.generateReport('k1', 'p1', day(3), day(10));
  const file = new CsvReportExporter().export(report);
  const text = file.content.toString('utf8');

  assert.equal(file.mimeType, 'text/csv; charset=utf-8');
  assert.ok(text.startsWith('﻿Nr. i studentit,Emri,'));
  const lines = text.trimEnd().split('\r\n');
  assert.equal(lines.length, 1 + report.students.length);
  assert.equal(lines[1], '001,Arta Berisha,0,0,2,0,0,3,OVER_LIMIT');
  assert.equal(new CsvReportExporter().escape('Gashi, "Bl"'), '"Gashi, ""Bl"""');
});

test('exportReport picks the exporter by format and names the file', async () => {
  const { service } = setupReports();
  service.registerExporter(new CsvReportExporter());
  const file = await service.exportReport('k1', 'p1', day(3), day(10), 'CSV');
  assert.equal(file.fileName, 'raporti_SE101_2026-12-03_2026-12-10.csv');
  assert.ok(file.content.length > 0);
});

test('exportReport: unregistered format → INVALID_INPUT; a new format needs no change in ReportsService', async () => {
  const { service } = setupReports();
  await assert.rejects(service.exportReport('k1', 'p1', day(3), day(10), 'csv'), {
    code: DomainErrorCode.INVALID_INPUT,
  });
  service.registerExporter({
    format: () => 'txt',
    export: (r) => ({ mimeType: 'text/plain', content: Buffer.from(String(r.studentsOverLimit)) }),
  });
  const file = await service.exportReport('k1', 'p1', day(3), day(10), 'txt');
  assert.equal(file.content.toString(), '1');
});

test('registerExporter rejects null or an object without format()/export()', () => {
  const { service } = setupReports();
  assert.throws(() => service.registerExporter(null), { code: DomainErrorCode.INVALID_INPUT });
  assert.throws(() => service.registerExporter({ format: () => 'x' }), { code: DomainErrorCode.INVALID_INPUT });
});

// ---------- PdfReportExporter ----------

test('PdfReportExporter: a valid PDF file, registered and exported like CSV', async () => {
  const { service } = setupReports();
  service.registerExporter(new PdfReportExporter());
  const file = await service.exportReport('k1', 'p1', day(3), day(10), 'pdf');

  assert.equal(file.mimeType, 'application/pdf');
  assert.equal(file.fileName, 'raporti_SE101_2026-12-03_2026-12-10.pdf');
  assert.equal(file.content.subarray(0, 5).toString('latin1'), '%PDF-');
  assert.ok(file.content.subarray(-6).toString('latin1').includes('%%EOF'));
});

test('PdfReportExporter: many students continue on a second page', async () => {
  const students = Array.from({ length: 80 }, (_, i) => new StudentSummary({
    studentId: `s${i}`, studentNumber: String(i).padStart(3, '0'), fullName: `Studenti ${i}`,
    present: 1, late: 0, absent: 0, excused: 0,
    attendanceRate: 100, unexcusedAbsences: 0, limitStatus: LimitStatus.OK,
  }));
  const report = new AttendanceReport({
    courseId: 'k1', courseCode: 'SE101', courseName: 'Software',
    generatedAt: day(13), periodFrom: day(1), periodTo: day(10),
    attendanceRate: 100, studentsOverLimit: 0, students,
  });
  const file = await new PdfReportExporter().export(report);
  const pages = file.content.toString('latin1').match(/\/Type \/Page\b/g) ?? [];
  assert.ok(pages.length >= 2, `expected at least 2 pages, got ${pages.length}`);
});

// ---------- ReportsRoutes + ReportsController (real HTTP, real JWT, fake data) ----------

async function withReportsServer(run) {
  const { service } = setupReports();
  service.registerExporter(new CsvReportExporter());
  const app = express();
  app.use('/api/reports', ReportsRoutes.create(new ReportsController(service)));
  app.use(errorHandler);
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://localhost:${server.address().port}/api/reports`;
  const get = (path, user) =>
    fetch(base + path, { headers: user ? { authorization: `Bearer ${createToken(user)}` } : {} });
  try {
    await run(get);
  } finally {
    server.close();
  }
}

const professor = { id: 'p1', role: 'PROFESSOR' };
const student = { id: 's1', role: 'STUDENT' };

test('GET /courses/:id: the professor gets the report as JSON', async () => {
  await withReportsServer(async (get) => {
    const res = await get('/courses/k1?from=2026-12-03&to=2026-12-10', professor);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.courseCode, 'SE101');
    assert.equal(body.studentsOverLimit, 1);
    assert.equal(body.students.length, 2);
  });
});

test('GET /courses/:id: no login 401, a student 403, another professor 403, bad period 400', async () => {
  await withReportsServer(async (get) => {
    const path = '/courses/k1?from=2026-12-03&to=2026-12-10';
    assert.equal((await get(path)).status, 401);
    assert.equal((await get(path, student)).status, 403);
    assert.equal((await get(path, { id: 'p2', role: 'PROFESSOR' })).status, 403);
    assert.equal((await get('/courses/kX?from=2026-12-03&to=2026-12-10', professor)).status, 404);
    assert.equal((await get('/courses/k1?from=12/03/2026&to=2026-12-10', professor)).status, 400);
    assert.equal((await get('/courses/k1', professor)).status, 400);
  });
});

test('GET /courses/:id/export: a CSV download with its file name; unknown format 400', async () => {
  await withReportsServer(async (get) => {
    const res = await get('/courses/k1/export?from=2026-12-03&to=2026-12-10&format=csv', professor);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /^text\/csv/);
    assert.match(res.headers.get('content-disposition'), /attachment; filename="?raporti_SE101_2026-12-03_2026-12-10\.csv"?/);
    assert.ok((await res.text()).includes('Arta Berisha'));
    const bad = await get('/courses/k1/export?from=2026-12-03&to=2026-12-10&format=xls', professor);
    assert.equal(bad.status, 400);
  });
});

test('GET /me: the student id comes from the login, a professor gets 403', async () => {
  await withReportsServer(async (get) => {
    const res = await get('/me', student);
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).map((c) => c.courseName), ['Databaza', 'Software']);
    assert.equal((await get('/me', professor)).status, 403);
  });
});

test('ReportsRepository.findCoursesTaughtBy asks for the "teaches" link, ordered by code', async () => {
  let query;
  const db = { course: { findMany: async (q) => { query = q; return []; } } };
  await new ReportsRepository(db).findCoursesTaughtBy('p1');
  assert.deepEqual(query.where, { professors: { some: { id: 'p1' } } });
  assert.deepEqual(query.orderBy, { code: 'asc' });
});

test('GET /courses: the professor gets only the courses they teach; a student 403', async () => {
  await withReportsServer(async (get) => {
    const res = await get('/courses', professor);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), [{ id: 'k1', code: 'SE101', name: 'Software' }]);
    assert.deepEqual(await (await get('/courses', { id: 'p2', role: 'PROFESSOR' })).json(), []);
    assert.equal((await get('/courses', student)).status, 403);
  });
});
