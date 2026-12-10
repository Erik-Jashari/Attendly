import { SessionStatus } from './SessionStatus.js';

/**
 * Domain class for the concept ClassSession: one lesson of a course on a date, in a room,
 * conducted by one professor. It answers questions about itself but never changes its
 * own status: status changes go through SessionsRepository.updateStatusIf().
 */
export class ClassSession {
  /**
   * @param {object} data
   * @param {string} data.id
   * @param {string} data.courseId
   * @param {string} data.professorId
   * @param {Date} data.date
   * @param {Date} data.startTime
   * @param {Date} data.endTime
   * @param {string} data.room
   * @param {import('@attendly/shared').SessionStatusValue} data.status
   */
  constructor({ id, courseId, professorId, date, startTime, endTime, room, status }) {
    this.id = id;
    this.courseId = courseId;
    this.professorId = professorId;
    this.date = date;
    this.startTime = startTime;
    this.endTime = endTime;
    this.room = room;
    this.status = status;
    Object.freeze(this);
  }

  /**
   * Builds a ClassSession from a plain database record (SessionRecord).
   * The data layer may not import business classes, so the conversion happens here.
   */
  static fromRecord(row) {
    return new ClassSession(row);
  }

  /** @returns {boolean} true while students may scan */
  isOpen() {
    return this.status === SessionStatus.OPEN;
  }

  /** @param {string} professorId */
  isConductedBy(professorId) {
    return this.professorId === professorId;
  }

  /** @returns {Date} the moment the session ends */
  endsAt() {
    return this.endTime;
  }

  /** @param {Date} now */
  hasEnded(now) {
    return now.getTime() > this.endsAt().getTime();
  }
}
