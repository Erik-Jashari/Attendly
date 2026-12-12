/* global process, console */
// Development data for manual testing. Safe to run again: it resets the test session.
// Every account logs in as <id>@attendly.test with the password below.
import bcrypt from 'bcryptjs';
import { Database } from '../src/common/database/prisma.client.js';

if (process.env.NODE_ENV === 'production') throw new Error('The seed is for development only.');

const db = Database.getClient();
const passwordHash = await bcrypt.hash('attendly123', 10);

const upsert = (model, data) =>
  db[model].upsert({ where: { id: data.id }, create: data, update: data });

const person = (id, firstName, lastName, role) => ({
  id,
  firstName,
  lastName,
  role,
  email: `${id}@attendly.test`,
  passwordHash,
  isActive: true,
});

await upsert('user', person('dev-professor', 'Test', 'Profesori', 'PROFESSOR'));
await upsert('user', person('dev-student', 'Test', 'Studenti', 'STUDENT'));
// Never scans, so closing the session marks this one ABSENT.
await upsert('user', person('dev-student-2', 'Test', 'Mungesa', 'STUDENT'));

const course = {
  id: 'dev-course',
  code: 'DEV101',
  name: 'Lënda testuese',
  semester: 'Dev',
  credits: 6,
  maxAbsences: 3,
};
const professors = { connect: { id: 'dev-professor' } };
await db.course.upsert({
  where: { id: course.id },
  create: { ...course, professors },
  update: { ...course, professors },
});

for (const studentId of ['dev-student', 'dev-student-2']) {
  await db.enrollment.upsert({
    where: { studentId_courseId: { studentId, courseId: course.id } },
    create: { studentId, courseId: course.id },
    update: { status: 'ACTIVE' },
  });
}

// Forget the previous test run.
const sessionId = 'dev-session';
await db.justification.deleteMany({ where: { record: { sessionId } } });
await db.attendanceRecord.deleteMany({ where: { sessionId } });
await db.qrToken.deleteMany({ where: { sessionId } });

// A session today (local date, as the professor page asks for it), starting now, for 2 hours.
const now = new Date();
const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
await upsert('classSession', {
  id: sessionId,
  courseId: course.id,
  professorId: 'dev-professor',
  date: today,
  startTime: now,
  endTime: new Date(now.getTime() + 2 * 60 * 60 * 1000),
  room: 'A1',
  status: 'SCHEDULED',
});

await Database.disconnect();
console.log('Seeded: one session for today. Log in as dev-professor@attendly.test or');
console.log('dev-student@attendly.test (password: attendly123).');
