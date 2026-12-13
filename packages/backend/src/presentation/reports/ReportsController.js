import { AuthGuard } from '../../common/auth/auth-guard.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Translates HTTP to IReportsService calls and back to JSON or a file (DDD 8.2, Tabela 8-5).
 * No business rules and no database access here. professorId and studentId always come from the
 * logged-in user, never from the URL (NFR-2). Errors are DomainErrors from the service; errorHandler
 * turns them into HTTP (Express 5 forwards errors of async handlers by itself).
 */
export class ReportsController {
  #service;

  /** @param {import('../../business/reports/IReportsService.js').IReportsService} service */
  constructor(service) {
    this.#service = service;
  }

  /** GET /api/reports/courses → 200 the logged-in professor's courses { id, code, name }[] */
  getMyCourses = async (req, res) => {
    res.json(await this.#service.getProfessorCourses(AuthGuard.currentUser(req).id));
  };

  /** GET /api/reports/courses/:id?from=YYYY-MM-DD&to=YYYY-MM-DD → 200 AttendanceReport */
  getCourseReport = async (req, res) => {
    const { from, to } = this.parsePeriod(req.query);
    const professorId = AuthGuard.currentUser(req).id;
    res.json(await this.#service.generateReport(req.params.id, professorId, from, to));
  };

  /** GET /api/reports/courses/:id/export?from=&to=&format=csv|pdf → 200 file download */
  exportCourseReport = async (req, res) => {
    const { from, to } = this.parsePeriod(req.query);
    const professorId = AuthGuard.currentUser(req).id;
    const format = typeof req.query.format === 'string' ? req.query.format : '';
    const file = await this.#service.exportReport(req.params.id, professorId, from, to, format);
    res.attachment(file.fileName);
    res.type(file.mimeType);
    res.send(file.content);
  };

  /** GET /api/reports/me → 200 CourseAttendance[] of the logged-in student */
  getMyOverview = async (req, res) => {
    res.json(await this.#service.getStudentOverview(AuthGuard.currentUser(req).id));
  };

  /**
   * Reads ?from=&to= as UTC days. A missing or badly formatted date becomes an Invalid Date,
   * which the service rejects with InvalidInputError (→ 400), so the rule lives in one place.
   * @returns {{ from: Date, to: Date }}
   */
  parsePeriod(query) {
    const toDate = (v) => (typeof v === 'string' && ISO_DATE.test(v) ? new Date(`${v}T00:00:00Z`) : new Date(NaN));
    return { from: toDate(query.from), to: toDate(query.to) };
  }
}
