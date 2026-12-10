// TEMPORARY stand-in for the sessions module (Erik). Replace in app.js with SessionsService.
// With DEV_STUBS=true it knows exactly one open session, configured through DEV_* variables.
import { env } from '../config/env.js';

export class StubSessionsService {
  #session = {
    id: process.env.DEV_SESSION_ID,
    courseId: process.env.DEV_COURSE_ID,
    professorId: process.env.DEV_PROFESSOR_ID,
    status: 'OPEN',
    startTime: new Date(),
  };

  async validateToken(value) {
    if (env.devStubs && this.#session.id && value === process.env.DEV_QR_TOKEN) {
      return this.#session;
    }
    const err = new Error('Invalid token');
    err.name = 'InvalidTokenError';
    throw err;
  }

  async getSession() {
    return this.#session;
  }

  addSessionClosedListener() {}
}
