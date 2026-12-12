import { Router } from 'express';

export class AuthRoutes {
  static create(controller) {
    const router = Router();
    router.post('/login', controller.login);
    return router;
  }
}
