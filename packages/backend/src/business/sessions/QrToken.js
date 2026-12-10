/**
 * Domain class for the concept QrToken: the random value shown as a QR code.
 * Its state (valid / expired) is not stored: it is computed from the time.
 */
export class QrToken {
  /**
   * @param {object} data
   * @param {string} [data.id] empty until the token is saved
   * @param {string} data.sessionId
   * @param {string} data.value
   * @param {Date} data.createdAt
   * @param {number} data.lifetime in seconds
   */
  constructor({ id, sessionId, value, createdAt, lifetime }) {
    this.id = id;
    this.sessionId = sessionId;
    this.value = value;
    this.createdAt = createdAt;
    this.lifetime = lifetime;
    Object.freeze(this);
  }

  /** Builds a QrToken from a plain database record (TokenRecord). */
  static fromRecord(row) {
    return new QrToken(row);
  }

  /** @returns {Date} createdAt + lifetime */
  expiresAt() {
    return new Date(this.createdAt.getTime() + this.lifetime * 1000);
  }

  /**
   * Post: true only if now ≤ createdAt + (lifetime + graceSeconds) s. The object does not change.
   * @param {Date} now
   * @param {number} graceSeconds extra seconds after expiry (pre: ≥ 0)
   */
  isValidAt(now, graceSeconds) {
    if (!(graceSeconds >= 0)) throw new RangeError('graceSeconds must be ≥ 0');
    return now.getTime() <= this.expiresAt().getTime() + graceSeconds * 1000;
  }
}
