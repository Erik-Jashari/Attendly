import { AttendanceStatus, SessionStatus } from '@attendly/shared';
import {
  ForbiddenError,
  InvalidInputError,
  NotFoundError,
} from '../../common/errors/domain-errors.js';
import { AttendanceCalculator } from './AttendanceCalculator.js';
import { AttendanceReport } from './AttendanceReport.js';
import { CourseAttendance } from './CourseAttendance.js';
import { ExportFile } from './ExportFile.js';
import { IReportsService } from './IReportsService.js';
import { LimitStatus } from './LimitStatus.js';
import { StudentSummary } from './StudentSummary.js';

/** The limit counts for the whole course, so records are read from the very beginning up to `to`. */
const MIN_DATE = new Date(0);

/**
 * Applies the rules of the reports module (DDD 8.2, op-specs 9-2 to 9-4).
 * Only reads: attendance records come from IAttendanceService, sessions from ISessionsService,
 * courses and students from ReportsRepository. Nothing is stored; every report is computed on request.
 */
export class ReportsService extends IReportsService {
  #repository;
  #attendance;
  #sessions;
  #calculator;
  #now;
  /**
   * Strategy: the registered export formats, format() → exporter. Filled by app.js.
   * @type {Map<string, import('./ReportExporter.js').ReportExporter>}
   */
  #exporters = new Map();

  /**
   * Dependencies come from app.js (constructor injection), so tests can pass fakes.
   * @param {object} deps
   * @param {import('../../data/reports/ReportsRepository.js').ReportsRepository} deps.repository
   * @param {import('../attendance/IAttendanceService.js').IAttendanceService} deps.attendance
   * @param {import('../sessions/ISessionsService.js').ISessionsService} deps.sessions
   * @param {AttendanceCalculator} [deps.calculator]
   * @param {() => Date} [deps.now]
   */
  constructor({ repository, attendance, sessions, calculator = new AttendanceCalculator(), now = () => new Date() }) {
    super();
    this.#repository = repository;
    this.#attendance = attendance;
    this.#sessions = sessions;
    this.#calculator = calculator;
    this.#now = now;
  }

  async getProfessorCourses(professorId) {
    if (!professorId) throw new InvalidInputError('Mungon profesori.');
    return this.#repository.findCoursesTaughtBy(professorId);
  }

  async generateReport(courseId, professorId, from, to) {
    if (!courseId || !professorId) throw new InvalidInputError('Mungon lënda ose profesori.');
    if (!isValidDate(from) || !isValidDate(to)) throw new InvalidInputError('Periudha nuk është e vlefshme.');
    if (from > to) throw new InvalidInputError('Data "nga" nuk mund të jetë pas datës "deri".');

    const course = await this.#checkTeacher(courseId, professorId);
    const students = await this.#repository.findActiveStudents(courseId);

    // One call for all records up to `to`, then filtered in memory (DDD 11).
    const records = await this.#attendance.getRecords(courseId, MIN_DATE, to);
    const closed = await this.#closedRecords(records);
    const inPeriod = closed.filter(({ session }) => session.date >= from && session.date <= to);

    const summaries = students.map((student) => {
      const mine = (list) => list.filter(({ record }) => record.studentId === student.id).map(({ record }) => record);
      const periodRecords = mine(inPeriod);
      const m = this.#calculator.unexcusedAbsences(mine(closed));
      return new StudentSummary({
        studentId: student.id,
        studentNumber: student.studentNumber ?? '',
        fullName: `${student.firstName} ${student.lastName}`,
        present: this.#calculator.countByStatus(periodRecords, AttendanceStatus.PRESENT),
        late: this.#calculator.countByStatus(periodRecords, AttendanceStatus.LATE),
        absent: this.#calculator.countByStatus(periodRecords, AttendanceStatus.ABSENT),
        excused: this.#calculator.countByStatus(periodRecords, AttendanceStatus.EXCUSED),
        attendanceRate: this.#calculator.attendanceRate(periodRecords),
        unexcusedAbsences: m,
        limitStatus: this.#calculator.limitStatus(m, course.maxAbsences),
      });
    });

    return new AttendanceReport({
      courseId: course.id,
      courseCode: course.code,
      courseName: course.name,
      generatedAt: this.#now(),
      periodFrom: from,
      periodTo: to,
      attendanceRate: this.#calculator.attendanceRate(inPeriod.map(({ record }) => record)),
      studentsOverLimit: summaries.filter((s) => s.limitStatus === LimitStatus.OVER_LIMIT).length,
      students: summaries,
    });
  }

  async exportReport(courseId, professorId, from, to, format) {
    const exporter = this.#exporters.get(String(format ?? '').toLowerCase());
    if (!exporter) {
      const known = [...this.#exporters.keys()].join(', ') || 'asnjë';
      throw new InvalidInputError(`Formati "${format}" nuk mbështetet (të lejuara: ${known}).`);
    }
    const report = await this.generateReport(courseId, professorId, from, to);
    const file = await exporter.export(report); // an exporter may be async (PDF)
    return new ExportFile({
      fileName: `raporti_${report.courseCode}_${isoDay(from)}_${isoDay(to)}.${exporter.format()}`,
      mimeType: file.mimeType,
      content: file.content,
    });
  }

  /**
   * Registers an export format; from now on exportReport() uses it for e.format().
   * Not part of IReportsService: only the composition root (app.js) calls it.
   * @param {import('./ReportExporter.js').ReportExporter} exporter
   * @throws InvalidInputError (null, or no format()/export())
   */
  registerExporter(exporter) {
    if (typeof exporter?.format !== 'function' || typeof exporter.export !== 'function') {
      throw new InvalidInputError('Eksportuesi duhet të ketë format() dhe export().');
    }
    this.#exporters.set(exporter.format().toLowerCase(), exporter);
  }

  async getStudentOverview(studentId) {
    if (!studentId) throw new InvalidInputError('Mungon studenti.');

    const records = await this.#attendance.getStudentRecords(studentId); // newest first
    const closed = await this.#closedRecords(records);

    /** @type {Map<string, { record: object, session: object }[]>} courseId → records, order kept */
    const byCourse = new Map();
    for (const item of closed) {
      const list = byCourse.get(item.session.courseId) ?? [];
      list.push(item);
      byCourse.set(item.session.courseId, list);
    }

    const courses = await this.#repository.findCoursesByIds([...byCourse.keys()]);
    return courses
      .map((course) => {
        const items = byCourse.get(course.id);
        const m = this.#calculator.unexcusedAbsences(items.map(({ record }) => record));
        return new CourseAttendance({
          courseId: course.id,
          courseName: course.name,
          records: items.map(({ record, session }) => ({
            id: record.id,
            sessionId: session.id,
            date: session.date,
            startTime: session.startTime,
            scannedAt: record.scannedAt,
            status: record.status,
          })),
          unexcusedAbsences: m,
          maxAbsences: course.maxAbsences,
          limitStatus: this.#calculator.limitStatus(m, course.maxAbsences),
        });
      })
      .sort((a, b) => a.courseName.localeCompare(b.courseName, 'sq'));
  }

  /** NotFoundError if the course does not exist, ForbiddenError if the professor does not teach it. */
  async #checkTeacher(courseId, professorId) {
    const course = await this.#repository.findCourse(courseId);
    if (!course) throw new NotFoundError('Lënda nuk u gjet.');
    if (!(await this.#repository.teachesCourse(professorId, courseId))) {
      throw new ForbiddenError('Nuk e jepni këtë lëndë.');
    }
    return course;
  }

  /**
   * Pairs each record with its session and keeps only CLOSED sessions.
   * getSession() is called ONCE per distinct session, not once per record (NFR-4).
   */
  async #closedRecords(records) {
    const ids = [...new Set(records.map((r) => r.sessionId))];
    const sessions = await Promise.all(ids.map((id) => this.#sessions.getSession(id)));
    const byId = new Map(sessions.map((s) => [s.id, s]));
    return records
      .map((record) => ({ record, session: byId.get(record.sessionId) }))
      .filter(({ session }) => session?.status === SessionStatus.CLOSED);
  }
}

function isValidDate(d) {
  return d instanceof Date && !Number.isNaN(d.getTime());
}

/** @param {Date} d @returns {string} YYYY-MM-DD */
function isoDay(d) {
  return d.toISOString().slice(0, 10);
}
