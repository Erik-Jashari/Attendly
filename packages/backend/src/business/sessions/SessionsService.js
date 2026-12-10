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
    await this.#repository.saveToken(sessionId, token.value, token.createdAt);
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
    const saved = await this.#repository.saveToken(sessionId, token.value, token.createdAt);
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

  /** @returns {Promise<ClassSession>} @throws NotFoundError */
  async #loadSession(sessionId) {
    const row = await this.#repository.findById(sessionId);
    if (!row) throw new NotFoundError('Seanca nuk u gjet.');
    return ClassSession.fromRecord(row);
  }
}
