import { HttpError } from '../../common/http/error-handler.js';

export class AuthController {
  constructor(service) {
    this.service = service;
  }

  /** POST /api/auth/login {email, password} → 200 {token, user} */
  login = async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new HttpError(400, 'Shkruani email-in dhe fjalëkalimin.');
    }
    const result = await this.service.login(email, password);
    if (!result) throw new HttpError(401, 'Email ose fjalëkalim i gabuar.');
    res.json(result);
  };
}
