/* eslint-disable no-unused-vars */

/** Public interface of the attendance module (used by its controller, reports and justifications). */
export class IAttendanceService {
  scan(tokenValue, studentId) {
    throw new Error('Not implemented');
  }

  markExcused(recordId) {
    throw new Error('Not implemented');
  }

  getRecord(recordId) {
    throw new Error('Not implemented');
  }

  getRecords(courseId, from, to) {
    throw new Error('Not implemented');
  }

  getStudentRecords(studentId) {
    throw new Error('Not implemented');
  }

  getSessionRecords(sessionId, professorId) {
    throw new Error('Not implemented');
  }
}
