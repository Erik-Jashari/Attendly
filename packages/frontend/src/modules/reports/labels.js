// Albanian texts for the values the reports module shows (NFR-7: the interface is in Albanian).
import { AttendanceStatus, LimitStatus } from '@attendly/shared';

export const STATUS_TEXT = {
  [AttendanceStatus.PRESENT]: 'Prezent',
  [AttendanceStatus.LATE]: 'Me vonesë',
  [AttendanceStatus.ABSENT]: 'Mungon',
  [AttendanceStatus.EXCUSED]: 'E arsyetuar',
};

export const LIMIT_TEXT = {
  [LimitStatus.OK]: 'Në rregull',
  [LimitStatus.WARNING]: 'Afër limitit',
  [LimitStatus.OVER_LIMIT]: 'Mbi limitin',
};

/** Shared badge classes (src/index.css) for each limit status. */
export const LIMIT_BADGE = {
  [LimitStatus.OK]: 'badge badge-ok',
  [LimitStatus.WARNING]: 'badge badge-warn',
  [LimitStatus.OVER_LIMIT]: 'badge badge-danger',
};

/** Shared badge classes for each attendance status. */
export const STATUS_BADGE = {
  [AttendanceStatus.PRESENT]: 'badge badge-ok',
  [AttendanceStatus.LATE]: 'badge badge-warn',
  [AttendanceStatus.ABSENT]: 'badge badge-danger',
  [AttendanceStatus.EXCUSED]: 'badge badge-info',
};

export const LIMIT_COLOR = {
  [LimitStatus.OK]: undefined,
  [LimitStatus.WARNING]: '#b26a00',
  [LimitStatus.OVER_LIMIT]: 'crimson',
};

/** @param {number | null} rate */
export const formatRate = (rate) => (rate === null || rate === undefined ? '–' : `${rate}%`);

/** @param {string} iso a date from the server @returns {string} DD.MM.YYYY */
export const formatDate = (iso) => iso.slice(0, 10).split('-').reverse().join('.');

/** @param {Date} d @returns {string} YYYY-MM-DD in local time */
export function toInputDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
