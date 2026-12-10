import { AttendanceStatus, ScanRejectReason } from '@attendly/shared';
import {
  ForbiddenError,
  HttpError,
  InvalidStateError,
  NotFoundError,
  ScanRejectedError,
} from '../../common/http/error-handler.js';
import { IAttendanceService } from './IAttendanceService.js';
import { ScanContext } from './ScanContext.js';

const LATE_TOLERANCE_MS = 15 * 60 * 1000;

/**
 * Also implements the sessions module's SessionClosedListener (onSessionClosed).
 *
 * `sessions` is the ISessionsService of the sessions module, injected by app.js. Expected contract:
 *  - validateToken(value) -> ClassSession, throws an error named 'InvalidTokenError'
 *  - getSession(id)       -> ClassSession, throws NotFoundError
 *  - ClassSession: { id, courseId, professorId, status, startTime: Date }
 */
export class AttendanceService extends IAttendanceService {
  constructor({ repository, sessions, validator, now = () => new Date() }) {
    super();
    this.repository = repository;
    this.sessions = sessions;
    this.validator = validator;
    this.now = now;
  }

  async scan(tokenValue, studentId) {
    const session = await this.#sessionForToken(tokenValue);
    const scannedAt = this.now();
    await this.validator.validate(new ScanContext({ studentId, session, scannedAt }));

    const onTime = scannedAt.getTime() <= session.startTime.getTime() + LATE_TOLERANCE_MS;
    const record = await this.repository.create({
      sessionId: session.id,
      studentId,
      scannedAt,
      status: onTime ? AttendanceStatus.PRESENT : AttendanceStatus.LATE,
    });
    if (!record) throw new ScanRejectedError(ScanRejectReason.ALREADY_SCANNED);
    return record;
  }

  async onSessionClosed(sessionId) {
    const session = await this.sessions.getSession(sessionId);
    if (session.status !== 'CLOSED') throw new InvalidStateError('Session is not closed');
    await this.repository.createAbsentForMissing(sessionId, session.courseId);
  }

  async markExcused(recordId) {
    const changed = await this.repository.changeStatus(
      recordId,
      AttendanceStatus.ABSENT,
      AttendanceStatus.EXCUSED,
    );
    if (changed) return;
    await this.getRecord(recordId); // NotFoundError if it does not exist
    throw new InvalidStateError('Only an ABSENT record can be excused');
  }

  async getRecord(recordId) {
    const record = await this.repository.findById(recordId);
    if (!record) throw new NotFoundError('Attendance record not found');
    return record;
  }

  async getRecords(courseId, from, to) {
    if (!(from <= to)) throw new HttpError(400, '"from" must not be after "to"');
    return this.repository.findByCourseAndPeriod(courseId, from, to);
  }

  getStudentRecords(studentId) {
    return this.repository.findByStudent(studentId);
  }

  async getSessionRecords(sessionId, professorId) {
    const session = await this.sessions.getSession(sessionId);
    if (session.professorId !== professorId) throw new ForbiddenError();
    return this.repository.findBySession(sessionId);
  }

  async #sessionForToken(tokenValue) {
    try {
      return await this.sessions.validateToken(tokenValue);
    } catch (err) {
      if (err.name !== 'InvalidTokenError') throw err;
      throw new ScanRejectedError(ScanRejectReason.INVALID_TOKEN);
    }
  }
}
