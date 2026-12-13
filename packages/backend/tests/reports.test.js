import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AttendanceCalculator } from '../src/business/reports/AttendanceCalculator.js';
import { AttendanceReport } from '../src/business/reports/AttendanceReport.js';
import { LimitStatus } from '../src/business/reports/LimitStatus.js';
import { StudentSummary } from '../src/business/reports/StudentSummary.js';
import { ReportsRepository } from '../src/data/reports/ReportsRepository.js';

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
