/* eslint-disable no-unused-vars */

/**
 * «interface» Public interface of the sessions module ("Services Provided", SAD 2.2 / DDD 1.2 I).
 * Used by SessionsController and by other modules: attendance (validateToken, getSession,
 * addSessionClosedListener) and reports (getSession). Errors are DomainErrors (common/errors).
 *
 * @typedef {import('./ClassSession.js').ClassSession} ClassSession
 * @typedef {import('./QrToken.js').QrToken} QrToken
 * @typedef {import('./SessionClosedListener.js').SessionClosedListener} SessionClosedListener
 */
export class ISessionsService {
  /**
   * Opens a SCHEDULED session and creates its first QR token.
   * @param {string} sessionId
   * @param {string} professorId the logged-in professor
   * @returns {Promise<ClassSession>} the session with status OPEN
   * @throws NotFoundError, ForbiddenError, InvalidStateError
   */
  openSession(sessionId, professorId) {
    throw new Error('Not implemented');
  }

  /**
   * Closes an OPEN session and notifies every listener exactly once.
   * @param {string} sessionId
   * @param {string} professorId the logged-in professor
   * @returns {Promise<void>}
   * @throws NotFoundError, ForbiddenError, InvalidStateError
   */
  closeSession(sessionId, professorId) {
    throw new Error('Not implemented');
  }

  /**
   * Returns the current token of an OPEN session; creates a new one if the latest has expired.
   * @param {string} sessionId
   * @returns {Promise<QrToken>}
   * @throws NotFoundError, InvalidStateError
   */
  getCurrentToken(sessionId) {
    throw new Error('Not implemented');
  }

  /**
   * Tells attendance whether a scanned token is valid now, and for which session.
   * @param {string} value the scanned token value
   * @returns {Promise<ClassSession>} the OPEN session the token belongs to
   * @throws InvalidTokenError (empty, unknown, expired, or session not OPEN)
   */
  validateToken(value) {
    throw new Error('Not implemented');
  }

  /**
   * @param {string} sessionId
   * @returns {Promise<ClassSession>}
   * @throws NotFoundError
   */
  getSession(sessionId) {
    throw new Error('Not implemented');
  }

  /**
   * The professor's sessions on one day, ordered by startTime (may be empty).
   * @param {string} professorId
   * @param {Date} date
   * @returns {Promise<ClassSession[]>}
   * @throws InvalidInputError (invalid date)
   */
  getSessionsForProfessor(professorId, date) {
    throw new Error('Not implemented');
  }

  /**
   * Registers a listener that is notified of every session that closes from now on.
   * @param {SessionClosedListener} listener
   * @throws InvalidInputError (null, or no onSessionClosed method)
   */
  addSessionClosedListener(listener) {
    throw new Error('Not implemented');
  }
}
