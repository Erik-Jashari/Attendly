import { AuthGuard } from '../../common/auth/auth-guard.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Translates HTTP to ISessionsService calls and back to JSON. No business rules and no
 * database access here; errors are thrown by the service and turned into HTTP by errorHandler
 * (Express 5 forwards errors of async handlers by itself, so there is no try/catch).
 */
export class SessionsController {
  #service;

  /** @param {import('../../business/sessions/ISessionsService.js').ISessionsService} service */
  constructor(service) {
    this.#service = service;
  }

  /** GET /api/sessions/mine?date=YYYY-MM-DD → 200 ClassSession[] */
  listMine = async (req, res) => {
    const professorId = AuthGuard.currentUser(req).id;
    const query = req.query.date;
    // A badly formatted date becomes an Invalid Date; the service rejects it (InvalidInputError → 400).
    const date = typeof query === 'string' && ISO_DATE.test(query) ? new Date(query) : new Date(NaN);
    res.json(await this.#service.getSessionsForProfessor(professorId, date));
  };

  /** GET /api/sessions/:id → 200 ClassSession */
  get = async (req, res) => {
    res.json(await this.#service.getSession(req.params.id));
  };

  /** POST /api/sessions/:id/open → 200 ClassSession */
  open = async (req, res) => {
    const professorId = AuthGuard.currentUser(req).id;
    res.json(await this.#service.openSession(req.params.id, professorId));
  };

  /** POST /api/sessions/:id/close → 204 */
  close = async (req, res) => {
    const professorId = AuthGuard.currentUser(req).id;
    await this.#service.closeSession(req.params.id, professorId);
    res.status(204).end();
  };

  /** GET /api/sessions/:id/qr → 200 { value, expiresAt } */
  currentQr = async (req, res) => {
    const token = await this.#service.getCurrentToken(req.params.id);
    res.json({ value: token.value, expiresAt: token.expiresAt() });
  };
}
