import { UserRole } from '@attendly/shared';
import { Router } from 'express';
import { AuthGuard } from '../../common/auth/auth-guard.js';

/** Connects the /api/sessions URLs to SessionsController. Only professors may use them. */
export class SessionsRoutes {
  /**
   * @param {import('./SessionsController.js').SessionsController} controller
   * @returns {import('express').Router}
   */
  static create(controller) {
    const router = Router();
    // Every route is for professors only: a student must never get the QR code without being in the room.
    router.use(AuthGuard.requireRole(UserRole.PROFESSOR));

    router.get('/mine', controller.listMine); // before '/:id', otherwise 'mine' would be taken as an id
    router.get('/:id', controller.get);
    router.post('/:id/open', controller.open);
    router.post('/:id/close', controller.close);
    router.get('/:id/qr', controller.currentQr);
    return router;
  }
}
