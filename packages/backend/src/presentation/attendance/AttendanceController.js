import { HttpError } from '../../common/http/error-handler.js';

/** Translates HTTP to IAttendanceService calls. No business rules here. */
export class AttendanceController {
  constructor(service, authGuard) {
    this.service = service;
    this.authGuard = authGuard;
  }

  scan = async (req, res) => {
    const token = req.body?.token;
    if (typeof token !== 'string' || !token) throw new HttpError(400, 'Mungon kodi QR.');
    // The student id always comes from the logged-in user, never from the request body.
    const record = await this.service.scan(token, this.authGuard.currentUser(req).id);
    res.status(201).json(record);
  };

  myAttendance = async (req, res) => {
    res.json(await this.service.getStudentRecords(this.authGuard.currentUser(req).id));
  };

  sessionRecords = async (req, res) => {
    const professorId = this.authGuard.currentUser(req).id;
    res.json(await this.service.getSessionRecords(req.params.id, professorId));
  };
}
