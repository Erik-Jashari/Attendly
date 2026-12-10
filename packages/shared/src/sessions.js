// sessions module: constants shared by backend and frontend.

/** @typedef {'SCHEDULED' | 'OPEN' | 'CLOSED'} SessionStatusValue */

/** States of a ClassSession: SCHEDULED → OPEN → CLOSED (CLOSED is final). */
export const SessionStatus = Object.freeze({
  SCHEDULED: 'SCHEDULED',
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
});
