/* eslint-disable no-unused-vars */

/**
 * «interface» One export format of the attendance report (pattern Strategy, DDD 8.2 R).
 * Each format is its own class; ReportsService picks the one whose format() matches the request.
 * A new format (e.g. Excel, QA-6) is a new subclass registered in app.js, without changing ReportsService.
 */
export class ReportExporter {
  /** @returns {string} the format this exporter produces, e.g. 'csv' */
  format() {
    throw new Error('Not implemented');
  }

  /**
   * @param {import('./AttendanceReport.js').AttendanceReport} report
   * @returns {import('./ExportFile.js').ExportFile} (content only; ReportsService sets the file name)
   */
  export(report) {
    throw new Error('Not implemented');
  }
}
