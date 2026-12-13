import bcrypt from 'bcryptjs';
import { createToken } from '../../common/auth/token.js';

export class AuthService {
  constructor(repository) {
    this.repository = repository;
  }

  /** @returns {Promise<{token: string, user: object} | null>} null if the email or password is wrong */
  async login(email, password) {
    const user = await this.repository.findByEmail(email.trim().toLowerCase());
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;

    const { id, firstName, lastName, role } = user; // never send passwordHash to the client
    return { token: createToken(user), user: { id, firstName, lastName, role } };
  }
}
