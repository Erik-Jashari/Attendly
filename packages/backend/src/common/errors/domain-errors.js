// Errors thrown by the business layer (shared work, agreed in SAD 4.3 and the DDD).
// They know nothing about HTTP: each one carries a `code`, and `errorHandler` (common/http)
// turns the code into an HTTP status. That is why business never throws HttpError.

/** The codes of the general domain errors. A module may add its own (e.g. sessions: INVALID_TOKEN). */
export const DomainErrorCode = Object.freeze({
  NOT_FOUND: 'NOT_FOUND',
  FORBIDDEN: 'FORBIDDEN',
  INVALID_STATE: 'INVALID_STATE',
  INVALID_INPUT: 'INVALID_INPUT',
});

/** Abstract base class: throw one of its subclasses, never DomainError itself. */
export class DomainError extends Error {
  /**
   * @param {string} message
   * @param {string} code machine-readable reason, e.g. 'NOT_FOUND'
   */
  constructor(message, code) {
    if (new.target === DomainError) {
      throw new Error('DomainError is abstract: throw one of its subclasses.');
    }
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

/** The requested object does not exist. */
export class NotFoundError extends DomainError {
  constructor(message = 'Nuk u gjet.') {
    super(message, DomainErrorCode.NOT_FOUND);
  }
}

/** The user may not do this (e.g. a professor who does not teach the session). */
export class ForbiddenError extends DomainError {
  constructor(message = 'Nuk keni leje për këtë veprim.') {
    super(message, DomainErrorCode.FORBIDDEN);
  }
}

/** The object is not in a state that allows this operation (e.g. closing a session that is not open). */
export class InvalidStateError extends DomainError {
  constructor(message = 'Ky veprim nuk lejohet në gjendjen aktuale.') {
    super(message, DomainErrorCode.INVALID_STATE);
  }
}

/** A parameter is missing or invalid (e.g. a date that cannot be parsed). */
export class InvalidInputError extends DomainError {
  constructor(message = 'Të dhëna të pavlefshme.') {
    super(message, DomainErrorCode.INVALID_INPUT);
  }
}
