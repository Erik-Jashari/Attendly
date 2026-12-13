import express from 'express';
import { ActiveStudentRule } from './business/attendance/ActiveStudentRule.js';
import { AttendanceService } from './business/attendance/AttendanceService.js';
import { AuthService } from './business/auth/AuthService.js';
import { DuplicateScanRule } from './business/attendance/DuplicateScanRule.js';
import { EnrollmentRule } from './business/attendance/EnrollmentRule.js';
import { ScanValidator } from './business/attendance/ScanValidator.js';
import { CsvReportExporter } from './business/reports/CsvReportExporter.js';
import { PdfReportExporter } from './business/reports/PdfReportExporter.js';
import { ReportsService } from './business/reports/ReportsService.js';
import { QrTokenFactory } from './business/sessions/QrTokenFactory.js';
import { SessionScheduler } from './business/sessions/SessionScheduler.js';
import { SessionsService } from './business/sessions/SessionsService.js';
import { AuthGuard } from './common/auth/auth-guard.js';
import { errorHandler } from './common/http/error-handler.js';
import { AttendanceRepository } from './data/attendance/AttendanceRepository.js';
import { UserRepository } from './data/auth/UserRepository.js';
import { ReportsRepository } from './data/reports/ReportsRepository.js';
import { SessionsRepository } from './data/sessions/SessionsRepository.js';
import { AttendanceController } from './presentation/attendance/AttendanceController.js';
import { AttendanceRoutes } from './presentation/attendance/AttendanceRoutes.js';
import { AuthController } from './presentation/auth/AuthController.js';
import { AuthRoutes } from './presentation/auth/AuthRoutes.js';
import { ReportsController } from './presentation/reports/ReportsController.js';
import { ReportsRoutes } from './presentation/reports/ReportsRoutes.js';
import { SessionsController } from './presentation/sessions/SessionsController.js';
import { SessionsRoutes } from './presentation/sessions/SessionsRoutes.js';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const sessionsService = new SessionsService(new SessionsRepository(), new QrTokenFactory());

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
  // Closes OPEN sessions at most 60 s after their endTime (and, at startup, those that ended while down).
  new SessionScheduler(sessionsService, 60_000).start();

  // reports only reads: attendance and sessions through their services (DDD 8.2 C4).
  const reportsService = new ReportsService({
    repository: new ReportsRepository(),
    attendance: attendanceService,
    sessions: sessionsService,
  });
  // Export formats (Strategy). A new format is one more line here, without changing ReportsService.
  reportsService.registerExporter(new CsvReportExporter());
  reportsService.registerExporter(new PdfReportExporter());

  // Module routes (presentation layer) are mounted here.
  const authService = new AuthService(new UserRepository());
  app.use('/api/auth', AuthRoutes.create(new AuthController(authService)));
  app.use('/api/sessions', SessionsRoutes.create(new SessionsController(sessionsService)));
  app.use(
    '/api/attendance',
    AttendanceRoutes.create(new AttendanceController(attendanceService, AuthGuard), AuthGuard),
  );
  app.use('/api/reports', ReportsRoutes.create(new ReportsController(reportsService)));
  // app.use('/api/justifications', justificationsRouter);

  app.use(errorHandler);
  return app;
}
