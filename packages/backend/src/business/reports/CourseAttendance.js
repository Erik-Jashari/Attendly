/**
 * «constant» A student's history in one course and their standing against the limit (FR-12, FR-13).
 */
export class CourseAttendance {
  /**
   * @param {object} data
   * @param {string} data.courseId
   * @param {string} data.courseName
   * @param {object[]} data.records the student's records in the course, newest first
   * @param {number} data.unexcusedAbsences m
   * @param {number} data.maxAbsences the course's limit
   * @param {import('@attendly/shared').LimitStatusValue} data.limitStatus
   */
  constructor({ courseId, courseName, records, unexcusedAbsences, maxAbsences, limitStatus }) {
    this.courseId = courseId;
    this.courseName = courseName;
    this.records = Object.freeze([...records]);
    this.unexcusedAbsences = unexcusedAbsences;
    this.maxAbsences = maxAbsences;
    this.limitStatus = limitStatus;
    Object.freeze(this);
  }
}
