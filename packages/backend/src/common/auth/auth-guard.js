// TEMPORARY until the shared authentication is written (team work).
// Contract the modules rely on: requireRole(role) middleware and currentUser(req).
import { env } from '../config/env.js';
import { ForbiddenError, HttpError } from '../http/error-handler.js';

export const AuthGuard = {
  requireRole(role) {
    return (req, _res, next) => {
      // Dev mode only: trusts headers. Without DEV_STUBS every request is rejected.
      const id = env.devStubs ? req.get('x-dev-user-id') : undefined;
      if (!id) throw new HttpError(401, 'Duhet të kyçeni.');
      if (req.get('x-dev-role') !== role) throw new ForbiddenError();
      req.user = { id, role };
      next();
    };
  },

  currentUser(req) {
    return req.user;
  },
};
