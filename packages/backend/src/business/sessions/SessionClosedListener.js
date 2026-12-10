/* eslint-disable no-unused-vars */

/**
 * «interface» Observer (design pattern): implemented by anyone who wants to know when a
 * session closes, e.g. AttendanceService, which then creates the ABSENT records.
 * Register it with ISessionsService.addSessionClosedListener() in app.js.
 *
 * Thanks to this interface, sessions never imports another module: it only knows listeners.
 */
export class SessionClosedListener {
  /**
   * Called exactly once for each session that closes (manually or automatically).
   * @param {string} sessionId
   * @returns {Promise<void> | void}
   */
  onSessionClosed(sessionId) {
    throw new Error('Not implemented');
  }
}
