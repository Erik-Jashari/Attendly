// Protects routes. Modules use requireRole(role) as middleware and currentUser(req) afterwards.
import { ForbiddenError, HttpError } from '../http/error-handler.js';
import { readToken } from './token.js';

export const AuthGuard = {
  requireRole(role) {
    return (req, _res, next) => {
      // Expects the header "Authorization: Bearer <token>".
      const user = readToken(req.get('authorization')?.replace('Bearer ', ''));
      if (!user) throw new HttpError(401, 'Duhet të kyçeni.');
      if (user.role !== role) throw new ForbiddenError();
      req.user = user;
      next();
    };
  },

  currentUser(req) {
    return req.user;
  },
};
