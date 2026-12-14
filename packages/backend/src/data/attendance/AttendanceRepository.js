import { Database } from '../../common/database/prisma.client.js';

/** Only class of the attendance module that talks to the database. */
export class AttendanceRepository {
  get #db() {
    return Database.getClient();
  }

  /** @returns the new record, or null if this student already has one for the session */
  async create({ sessionId, studentId, scannedAt, status }) {
    try {
      return await this.#db.attendanceRecord.create({
        data: { sessionId, studentId, scannedAt, status },
      });
    } catch (err) {
      if (err.code === 'P2002') return null; // unique (sessionId, studentId): concurrent scan
      throw err;
    }
  }

  findById(id) {
    return this.#db.attendanceRecord.findUnique({ where: { id } });
  }

  findBySessionAndStudent(sessionId, studentId) {
    return this.#db.attendanceRecord.findUnique({
      where: { sessionId_studentId: { sessionId, studentId } },
    });
  }

  /** With each student's name (for the professor's live list), in scan order. */
  findBySession(sessionId) {
    return this.#db.attendanceRecord.findMany({
      where: { sessionId },
      include: { student: { select: { firstName: true, lastName: true } } },
      orderBy: { scannedAt: 'asc' },
    });
  }

  findByCourseAndPeriod(courseId, from, to) {
    return this.#db.attendanceRecord.findMany({
      where: { session: { courseId, date: { gte: from, lte: to } } },
    });
  }

  /** Newest first. */
  findByStudent(studentId) {
    return this.#db.attendanceRecord.findMany({
      where: { studentId },
      orderBy: { session: { startTime: 'desc' } },
    });
  }

  findStudent(studentId) {
    return this.#db.user.findUnique({
      where: { id: studentId },
      select: { id: true, isActive: true },
    });
  }

  async isEnrolled(studentId, courseId) {
    const count = await this.#db.enrollment.count({
      where: { studentId, courseId, status: 'ACTIVE' },
    });
    return count > 0;
  }

  /** Idempotent: students who already have a record are skipped. */
  async createAbsentForMissing(sessionId, courseId) {
    const missing = await this.#db.enrollment.findMany({
      where: {
        courseId,
        status: 'ACTIVE',
        student: { attendanceRecords: { none: { sessionId } } },
      },
      select: { studentId: true },
    });
    const { count } = await this.#db.attendanceRecord.createMany({
      data: missing.map(({ studentId }) => ({ sessionId, studentId, status: 'ABSENT' })),
      skipDuplicates: true,
    });
    return count;
  }

  /** Atomic status change. @returns false if the record is not in `fromStatus` */
  async changeStatus(id, fromStatus, toStatus) {
    const { count } = await this.#db.attendanceRecord.updateMany({
      where: { id, status: fromStatus },
      data: { status: toStatus },
    });
    return count === 1;
  }
}
