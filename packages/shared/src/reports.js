// reports module: constants shared by backend and frontend.

/** @typedef {'OK' | 'WARNING' | 'OVER_LIMIT'} LimitStatusValue */

/**
 * A student's standing against the course's absence limit (m = unexcused absences):
 *  - OK          m < maxAbsences − 1
 *  - WARNING     maxAbsences − 1 ≤ m ≤ maxAbsences
 *  - OVER_LIMIT  m > maxAbsences
 */
export const LimitStatus = Object.freeze({
  OK: 'OK',
  WARNING: 'WARNING',
  OVER_LIMIT: 'OVER_LIMIT',
});

/** Allowed export formats (FR-11). */
export const ReportFormat = Object.freeze({
  CSV: 'csv',
  PDF: 'pdf',
});
