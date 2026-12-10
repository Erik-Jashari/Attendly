import { DomainError } from '../../common/errors/domain-errors.js';

/**
 * Thrown by validateToken() when a scanned token is empty, unknown, expired, or its session
 * is not OPEN. All cases throw the same error, so a forged token reveals nothing.
 * The attendance module recognises it by its name ('InvalidTokenError').
 */
export class InvalidTokenError extends DomainError {
  static CODE = 'INVALID_TOKEN';

  constructor(message = 'Kodi QR nuk vlen.') {
    super(message, InvalidTokenError.CODE);
  }
}
