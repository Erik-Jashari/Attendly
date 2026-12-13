import { UserRole } from '@attendly/shared';
import { Router } from 'express';
import { AuthGuard } from '../../common/auth/auth-guard.js';

/** Connects the /api/reports URLs to ReportsController (Tabela 8-5), each with its role. */
export class ReportsRoutes {
  /**
   * @param {import('./ReportsController.js').ReportsController} controller
   * @returns {import('express').Router}
   */
  static create(controller) {
    const router = Router();
    const professor = AuthGuard.requireRole(UserRole.PROFESSOR);
    const student = AuthGuard.requireRole(UserRole.STUDENT);

    router.get('/courses', professor, controller.getMyCourses);
    router.get('/courses/:id', professor, controller.getCourseReport);
    router.get('/courses/:id/export', professor, controller.exportCourseReport);
    router.get('/me', student, controller.getMyOverview);
    return router;
  }
}
