/* eslint-disable no-unused-vars */

/**
 * «interface» One export format of the attendance report (pattern Strategy, DDD 8.2 R).
 * Each format is its own class; ReportsService picks the one whose format() matches the request.
 * A new format (e.g. Excel, QA-6) is a new subclass registered in app.js, without changing ReportsService.
 *
 * @typedef {import('./ExportFile.js').ExportFile} ExportFile
 */
export class ReportExporter {
  /** @returns {string} the format this exporter produces, e.g. 'csv' */
  format() {
    throw new Error('Not implemented');
  }

  /**
   * @param {import('./AttendanceReport.js').AttendanceReport} report
   * @returns {ExportFile | Promise<ExportFile>} content only; ReportsService sets the file name.
   *   May be async, because some libraries (e.g. pdfkit) write to a stream.
   */
  export(report) {
    throw new Error('Not implemented');
  }
}
