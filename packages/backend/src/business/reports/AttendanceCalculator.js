import { AttendanceStatus } from '@attendly/shared';
import { LimitStatus } from './LimitStatus.js';

/**
 * The calculation rules of the reports module (DDD 9.2). No dependencies, so it is tested
 * without a database, and it is the only place where the formulas live.
 * Used by both the professor's report and the student's overview.
 */
export class AttendanceCalculator {
  /**
   * @param {{ status: string }[]} records
   * @param {string} status one of AttendanceStatus
   * @returns {number} how many records have this status
   */
  countByStatus(records, status) {
    return records.filter((r) => r.status === status).length;
  }

  /**
   * (PRESENT + LATE) / (PRESENT + LATE + ABSENT) × 100, rounded to one decimal.
   * EXCUSED records do not count.
   * @param {{ status: string }[]} records records of CLOSED sessions
   * @returns {number | null} null when there is nothing to count
   */
  attendanceRate(records) {
    const p = this.countByStatus(records, AttendanceStatus.PRESENT);
    const l = this.countByStatus(records, AttendanceStatus.LATE);
    const a = this.countByStatus(records, AttendanceStatus.ABSENT);
    const total = p + l + a;
    if (total === 0) return null;
    return Math.round(((p + l) / total) * 1000) / 10;
  }

  /**
   * Unexcused absences (m): only ABSENT records; EXCUSED does not count.
   * @param {{ status: string }[]} records the student's records in a course up to `to`
   * @returns {number}
   */
  unexcusedAbsences(records) {
    return this.countByStatus(records, AttendanceStatus.ABSENT);
  }

  /**
   * @param {number} absences m, ≥ 0
   * @param {number} maxAbsences the course's limit, ≥ 1
   * @returns {import('@attendly/shared').LimitStatusValue}
   */
  limitStatus(absences, maxAbsences) {
    if (absences > maxAbsences) return LimitStatus.OVER_LIMIT;
    if (absences >= maxAbsences - 1) return LimitStatus.WARNING;
    return LimitStatus.OK;
  }
}
