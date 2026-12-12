/**
 * «constant» The attendance report of one course for one period (FR-10).
 * Not stored in the database: ReportsService computes it on every request.
 */
export class AttendanceReport {
  /**
   * @param {object} data
   * @param {string} data.courseId
   * @param {string} data.courseCode
   * @param {string} data.courseName
   * @param {Date} data.generatedAt
   * @param {Date} data.periodFrom
   * @param {Date} data.periodTo
   * @param {number | null} data.attendanceRate percentage over all records of the period, or null
   * @param {number} data.studentsOverLimit number of students with limitStatus OVER_LIMIT
   * @param {import('./StudentSummary.js').StudentSummary[]} data.students
   */
  constructor({
    courseId,
    courseCode,
    courseName,
    generatedAt,
    periodFrom,
    periodTo,
    attendanceRate,
    studentsOverLimit,
    students,
  }) {
    this.courseId = courseId;
    this.courseCode = courseCode;
    this.courseName = courseName;
    this.generatedAt = generatedAt;
    this.periodFrom = periodFrom;
    this.periodTo = periodTo;
    this.attendanceRate = attendanceRate;
    this.studentsOverLimit = studentsOverLimit;
    this.students = Object.freeze([...students]);
    Object.freeze(this);
  }
}
