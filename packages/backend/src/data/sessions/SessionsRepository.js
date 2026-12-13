import { Database } from '../../common/database/prisma.client.js';

/**
 * Only class of the sessions module that talks to the database (ClassSession and QrToken tables).
 * Returns plain Prisma records (SessionRecord, TokenRecord) and contains no business rules:
 * data may not import business, so SessionsService turns the records into domain objects
 * with ClassSession.fromRecord() / QrToken.fromRecord().
 */
export class SessionsRepository {
  #db;

  /** @param {import('@prisma/client').PrismaClient} [db] */
  constructor(db = Database.getClient()) {
    this.#db = db;
  }

  /** @returns SessionRecord or null */
  findById(id) {
    return this.#db.classSession.findUnique({ where: { id } });
  }

  /**
   * The professor's sessions on one day, ordered by startTime, each with its course's
   * code and name (Course is shared data, not another module), so the page can show them.
   */
  findByProfessorAndDate(professorId, date) {
    return this.#db.classSession.findMany({
      where: { professorId, date },
      orderBy: { startTime: 'asc' },
      include: { course: { select: { code: true, name: true } } },
    });
  }

  /** All OPEN sessions (few at any moment); SessionsService decides which have ended. */
  findOpen() {
    return this.#db.classSession.findMany({ where: { status: 'OPEN' } });
  }

  /**
   * Compare-and-set: changes the status only if it is currently `from`, in one UPDATE
   * (… WHERE id = ? AND status = ?), so two concurrent calls can never both succeed.
   * @returns {Promise<boolean>} true if this call changed the row
   */
  async updateStatusIf(id, from, to) {
    const { count } = await this.#db.classSession.updateMany({
      where: { id, status: from },
      data: { status: to },
    });
    return count === 1;
  }

  /**
   * Saves the token with the lifetime QrTokenFactory gave it (not the column default),
   * so changing QrTokenFactory.LIFETIME_SECONDS is enough to change the lifetime.
   * @returns the saved TokenRecord
   */
  saveToken(sessionId, value, createdAt, lifetime) {
    return this.#db.qrToken.create({ data: { sessionId, value, createdAt, lifetime } });
  }

  /** @returns the newest TokenRecord of the session, or null */
  findLatestToken(sessionId) {
    return this.#db.qrToken.findFirst({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * One query on the unique index of QrToken.value, with the session included,
   * so validateToken stays fast (< 100 ms).
   * @returns TokenRecord with `session`, or null
   */
  findTokenByValue(value) {
    return this.#db.qrToken.findUnique({
      where: { value },
      include: { session: true },
    });
  }
}
