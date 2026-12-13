import {
  ForbiddenError,
  InvalidInputError,
  InvalidStateError,
  NotFoundError,
} from '../../common/errors/domain-errors.js';
import { ClassSession } from './ClassSession.js';
import { InvalidTokenError } from './InvalidTokenError.js';
import { ISessionsService } from './ISessionsService.js';
import { QrToken } from './QrToken.js';
import { SessionStatus } from './SessionStatus.js';

/**
 * Applies the rules of the sessions module (SAD 2.2, DDD op-specs).
 * Knows nothing about HTTP or Prisma: it talks to SessionsRepository and throws DomainErrors.
 * Session state lives only in the database, so nothing is lost when the server restarts.
 */
export class SessionsService extends ISessionsService {
  /** Extra seconds a token is still accepted after it expires (network delay of a last-second scan). */
  static GRACE_SECONDS = 5;

  #repository;
  #tokenFactory;
  #now;
  /**
   * Observer: notified when a session closes. The only in-memory state (re-registered by app.js).
   * @type {import('./SessionClosedListener.js').SessionClosedListener[]}
   */
  #listeners = [];

  /**
   * @param {import('../../data/sessions/SessionsRepository.js').SessionsRepository} repository
   * @param {import('./QrTokenFactory.js').QrTokenFactory} tokenFactory
   * @param {() => Date} [now] clock, replaceable in tests
   */
  constructor(repository, tokenFactory, now = () => new Date()) {
    super();
    this.#repository = repository;
    this.#tokenFactory = tokenFactory;
    this.#now = now;
  }

  async getSession(sessionId) {
    return this.#loadSession(sessionId);
  }

  async getSessionsForProfessor(professorId, date) {
    if (!professorId) throw new InvalidInputError('Mungon profesori.');
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      throw new InvalidInputError('Data nuk është e vlefshme.');
    }
    const rows = await this.#repository.findByProfessorAndDate(professorId, date);
    return rows.map((row) => ClassSession.fromRecord(row));
  }

  async openSession(sessionId, professorId) {
    const session = await this.#loadSession(sessionId);
    if (!session.isConductedBy(professorId)) {
      throw new ForbiddenError('Nuk jeni profesori i kësaj seance.');
    }
    if (session.status !== SessionStatus.SCHEDULED) {
      throw new InvalidStateError('Seanca është hapur ose mbyllur tashmë.');
    }
    if (session.hasEnded(this.#now())) {
      throw new InvalidStateError('Seanca ka përfunduar dhe nuk mund të hapet.');
    }
    // Compare-and-set: if someone else opened it in the meantime, only one call wins.
    const opened = await this.#repository.updateStatusIf(
      sessionId,
      SessionStatus.SCHEDULED,
      SessionStatus.OPEN,
    );
    if (!opened) throw new InvalidStateError('Seanca është hapur ose mbyllur tashmë.');

    const token = this.#tokenFactory.create(sessionId);
    await this.#repository.saveToken(sessionId, token.value, token.createdAt, token.lifetime);
    return new ClassSession({ ...session, status: SessionStatus.OPEN });
  }

  async getCurrentToken(sessionId) {
    const session = await this.#loadSession(sessionId);
    if (!session.isOpen()) throw new InvalidStateError('Seanca nuk është e hapur.');

    // Rotation uses grace 0: the new code is shown as soon as the old one expires.
    const latest = await this.#repository.findLatestToken(sessionId);
    if (latest) {
      const token = QrToken.fromRecord(latest);
      if (token.isValidAt(this.#now(), 0)) return token;
    }
    // Old tokens are kept (not deleted): a scan of the previous code is still accepted during the grace.
    const token = this.#tokenFactory.create(sessionId);
    const saved = await this.#repository.saveToken(
      sessionId,
      token.value,
      token.createdAt,
      token.lifetime,
    );
    return QrToken.fromRecord(saved);
  }

  async validateToken(value) {
    // Every failure throws the same error, so a forged token reveals nothing.
    if (typeof value !== 'string' || !value) throw new InvalidTokenError();
    const row = await this.#repository.findTokenByValue(value);
    if (!row) throw new InvalidTokenError();

    const token = QrToken.fromRecord(row);
    const session = ClassSession.fromRecord(row.session);
    if (!token.isValidAt(this.#now(), SessionsService.GRACE_SECONDS) || !session.isOpen()) {
      throw new InvalidTokenError();
    }
    return session;
  }

  addSessionClosedListener(listener) {
    if (typeof listener?.onSessionClosed !== 'function') {
      throw new InvalidInputError('Dëgjuesi duhet të ketë metodën onSessionClosed.');
    }
    // Registering the same listener twice must not notify it twice.
    if (!this.#listeners.includes(listener)) this.#listeners.push(listener);
  }

  async closeSession(sessionId, professorId) {
    const session = await this.#loadSession(sessionId);
    if (!session.isConductedBy(professorId)) {
      throw new ForbiddenError('Nuk jeni profesori i kësaj seance.');
    }
    if (!session.isOpen()) throw new InvalidStateError('Seanca nuk është e hapur.');
    // false means SessionScheduler closed it in the meantime and already notified the
    // listeners. The postcondition (CLOSED, notified once) holds, so this is not an error.
    await this.#closeAndNotify(session);
  }

  /**
   * Closes every OPEN session whose endTime has passed. Called by SessionScheduler.
   * @param {Date} [now]
   * @returns {Promise<number>} how many sessions THIS call closed
   */
  async autoCloseExpired(now = this.#now()) {
    let count = 0;
    for (const row of await this.#repository.findOpen()) {
      const session = ClassSession.fromRecord(row);
      if (session.hasEnded(now) && (await this.#closeAndNotify(session))) count++;
    }
    return count;
  }

  /** @returns {Promise<ClassSession>} @throws NotFoundError */
  async #loadSession(sessionId) {
    const row = await this.#repository.findById(sessionId);
    if (!row) throw new NotFoundError('Seanca nuk u gjet.');
    return ClassSession.fromRecord(row);
  }

  /**
   * OPEN → CLOSED in one compare-and-set. Only the call that actually changed the row
   * notifies the listeners, so a manual close and the scheduler can never notify twice.
   * @returns {Promise<boolean>} true if this call closed the session
   */
  async #closeAndNotify(session) {
    const closed = await this.#repository.updateStatusIf(
      session.id,
      SessionStatus.OPEN,
      SessionStatus.CLOSED,
    );
    if (closed) await this.#notifyListeners(session.id);
    return closed;
  }

  /** Notifies listeners one by one. One failing listener is logged and does not stop the others. */
  async #notifyListeners(sessionId) {
    for (const listener of this.#listeners) {
      try {
        await listener.onSessionClosed(sessionId);
      } catch (err) {
        console.error(`SessionClosedListener failed for session ${sessionId}:`, err);
      }
    }
  }
}
