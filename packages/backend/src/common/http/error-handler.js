import { ScanRejectMessages } from '@attendly/shared';

export class HttpError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} message
   */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export class NotFoundError extends HttpError {
  constructor(message = 'Not found') {
    super(404, message);
    this.name = 'NotFoundError';
  }
}

export class ForbiddenError extends HttpError {
  constructor(message = 'Forbidden') {
    super(403, message);
    this.name = 'ForbiddenError';
  }
}

export class InvalidStateError extends HttpError {
  constructor(message = 'Invalid state') {
    super(409, message);
    this.name = 'InvalidStateError';
  }
}

export class ScanRejectedError extends HttpError {
  /** @param {keyof typeof ScanRejectMessages} reason */
  constructor(reason) {
    super(400, ScanRejectMessages[reason]);
    this.name = 'ScanRejectedError';
    this.reason = reason;
  }
}

/** @type {import('express').ErrorRequestHandler} */
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, reason: err.reason });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
