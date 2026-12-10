import express from 'express';
import { ActiveStudentRule } from './business/attendance/ActiveStudentRule.js';
import { AttendanceService } from './business/attendance/AttendanceService.js';
import { DuplicateScanRule } from './business/attendance/DuplicateScanRule.js';
import { EnrollmentRule } from './business/attendance/EnrollmentRule.js';
import { ScanValidator } from './business/attendance/ScanValidator.js';
import { AuthGuard } from './common/auth/auth-guard.js';
import { StubSessionsService } from './common/dev/stub-sessions.service.js';
import { errorHandler } from './common/http/error-handler.js';
import { AttendanceRepository } from './data/attendance/AttendanceRepository.js';
import { AttendanceController } from './presentation/attendance/AttendanceController.js';
import { AttendanceRoutes } from './presentation/attendance/AttendanceRoutes.js';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // TODO: swap the stub for the real SessionsService once the sessions module exists.
  const sessionsService = new StubSessionsService();

  const attendanceRepository = new AttendanceRepository();
  const attendanceService = new AttendanceService({
    repository: attendanceRepository,
    sessions: sessionsService,
    validator: new ScanValidator([
      new ActiveStudentRule(attendanceRepository),
      new EnrollmentRule(attendanceRepository),
      new DuplicateScanRule(attendanceRepository),
    ]),
  });
  // Without this registration no absences are created when a session closes.
  sessionsService.addSessionClosedListener(attendanceService);

  // Module routes (presentation layer) are mounted here, e.g.:
  // app.use('/api/sessions', sessionsRouter);
  app.use(
    '/api/attendance',
    AttendanceRoutes.create(new AttendanceController(attendanceService, AuthGuard), AuthGuard),
  );
  // app.use('/api/reports', reportsRouter);
  // app.use('/api/justifications', justificationsRouter);

  app.use(errorHandler);
  return app;
}
