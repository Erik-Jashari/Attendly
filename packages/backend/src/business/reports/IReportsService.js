/* eslint-disable no-unused-vars */

/**
 * «interface» Public interface of the reports module (DDD 8.2 I, Tabela 8-4).
 * Used only by ReportsController; no other module depends on reports.
 * Errors are DomainErrors (common/errors): NotFoundError, ForbiddenError, InvalidInputError.
 *
 * @typedef {import('./AttendanceReport.js').AttendanceReport} AttendanceReport
 * @typedef {import('./CourseAttendance.js').CourseAttendance} CourseAttendance
 * @typedef {import('./ExportFile.js').ExportFile} ExportFile
 */
export class IReportsService {
  /**
   * The courses the logged-in professor teaches, ordered by code, for choosing a report (C0).
   * @param {string} professorId the logged-in professor
   * @returns {Promise<{ id: string, code: string, name: string }[]>} may be empty
   * @throws InvalidInputError
   */
  getProfessorCourses(professorId) {
    throw new Error('Not implemented');
  }

  /**
   * The attendance report of one course for one period (FR-10). Changes nothing.
   * @param {string} courseId
   * @param {string} professorId the logged-in professor
   * @param {Date} from start of the period (inclusive)
   * @param {Date} to end of the period (inclusive)
   * @returns {Promise<AttendanceReport>}
   * @throws NotFoundError, ForbiddenError, InvalidInputError
   */
  generateReport(courseId, professorId, from, to) {
    throw new Error('Not implemented');
  }

  /**
   * The same report as a CSV or PDF file (FR-11). Changes nothing.
   * @param {string} courseId
   * @param {string} professorId
   * @param {Date} from
   * @param {Date} to
   * @param {string} format 'csv' or 'pdf'
   * @returns {Promise<ExportFile>}
   * @throws NotFoundError, ForbiddenError, InvalidInputError
   */
  exportReport(courseId, professorId, from, to, format) {
    throw new Error('Not implemented');
  }

  /**
   * The logged-in student's history and limit status per course (FR-12, FR-13). Changes nothing.
   * @param {string} studentId the logged-in student
   * @returns {Promise<CourseAttendance[]>}
   */
  getStudentOverview(studentId) {
    throw new Error('Not implemented');
  }

  /**
   * Registers an export format; from now on exportReport() uses it for e.format().
   * @param {import('./ReportExporter.js').ReportExporter} exporter
   * @throws InvalidInputError (null, or no format()/export())
   */
  registerExporter(exporter) {
    throw new Error('Not implemented');
  }
}
