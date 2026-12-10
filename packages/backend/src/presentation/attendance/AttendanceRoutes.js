import { UserRole } from '@attendly/shared';
import { Router } from 'express';

export class AttendanceRoutes {
  static create(controller, authGuard) {
    const router = Router();
    const student = authGuard.requireRole(UserRole.STUDENT);
    const professor = authGuard.requireRole(UserRole.PROFESSOR);

    router.post('/scan', student, controller.scan);
    router.get('/me', student, controller.myAttendance);
    router.get('/sessions/:id', professor, controller.sessionRecords);
    return router;
  }
}
