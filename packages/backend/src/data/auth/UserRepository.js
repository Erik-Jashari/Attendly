import { Database } from '../../common/database/prisma.client.js';

export class UserRepository {
  findByEmail(email) {
    return Database.getClient().user.findUnique({ where: { email } });
  }
}
