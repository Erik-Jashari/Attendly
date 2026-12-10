import { randomBytes } from 'node:crypto';
import { InvalidInputError } from '../../common/errors/domain-errors.js';
import { QrToken } from './QrToken.js';

/**
 * Factory (design pattern): the only place that knows how a QR token is made
 * (random generator, length, lifetime). If the way tokens are made changes
 * (e.g. signed tokens), only this class changes. It does not save the token.
 */
export class QrTokenFactory {
  /** How long a token is shown before it is rotated, in seconds. */
  static LIFETIME_SECONDS = 30;

  /** Random bytes per token: 16 bytes = 128 bits. */
  static #VALUE_BYTES = 16;

  #now;

  /** @param {() => Date} [now] clock, replaceable in tests */
  constructor(now = () => new Date()) {
    this.#now = now;
  }

  /**
   * Post: a new, unsaved QrToken with createdAt = now and lifetime = LIFETIME_SECONDS.
   * @param {string} sessionId (pre: not empty)
   * @returns {QrToken}
   */
  create(sessionId) {
    if (!sessionId) throw new InvalidInputError('Mungon seanca e tokenit.');
    return new QrToken({
      sessionId,
      value: this.#randomValue(),
      createdAt: this.#now(),
      lifetime: QrTokenFactory.LIFETIME_SECONDS,
    });
  }

  /** Cryptographically random, unpredictable value: 128 bits as base64url (22 characters). */
  #randomValue() {
    return randomBytes(QrTokenFactory.#VALUE_BYTES).toString('base64url');
  }
}
