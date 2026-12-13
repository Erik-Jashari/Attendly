import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import { AuthService } from '../src/business/auth/AuthService.js';
import { AuthGuard } from '../src/common/auth/auth-guard.js';

const user = {
  id: 'u1',
  firstName: 'Ana',
  lastName: 'Test',
  role: 'STUDENT',
  email: 'ana@attendly.test',
  passwordHash: await bcrypt.hash('secret', 4),
};
const service = new AuthService({ findByEmail: async (email) => (email === user.email ? user : null) });

const request = (header) => ({ get: () => header });
const guard = (role, req) => AuthGuard.requireRole(role)(req, {}, () => {});

test('login: wrong email or password gives null', async () => {
  assert.equal(await service.login('nobody@attendly.test', 'secret'), null);
  assert.equal(await service.login(user.email, 'wrong'), null);
});

test('login: returns a token the guard accepts, without the password hash', async () => {
  const { token, user: publicUser } = await service.login(' ANA@attendly.test ', 'secret');
  assert.equal(publicUser.passwordHash, undefined);

  const req = request(`Bearer ${token}`);
  guard('STUDENT', req);
  assert.deepEqual(AuthGuard.currentUser(req), { id: 'u1', role: 'STUDENT' });
  assert.throws(() => guard('PROFESSOR', req), { status: 403 });
});

test('guard: a missing or invalid token gives 401', () => {
  assert.throws(() => guard('STUDENT', request(undefined)), { status: 401 });
  assert.throws(() => guard('STUDENT', request('Bearer not-a-token')), { status: 401 });
});
