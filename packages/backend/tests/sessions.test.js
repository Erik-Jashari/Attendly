import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ClassSession } from '../src/business/sessions/ClassSession.js';
import { InvalidTokenError } from '../src/business/sessions/InvalidTokenError.js';
import { ISessionsService } from '../src/business/sessions/ISessionsService.js';
import { QrToken } from '../src/business/sessions/QrToken.js';
import { QrTokenFactory } from '../src/business/sessions/QrTokenFactory.js';
import { SessionClosedListener } from '../src/business/sessions/SessionClosedListener.js';
import { SessionStatus } from '../src/business/sessions/SessionStatus.js';
import { DomainError } from '../src/common/errors/domain-errors.js';

const START = new Date('2026-12-10T09:00:00Z');
const END = new Date('2026-12-10T10:30:00Z');
const T0 = new Date('2026-12-10T09:05:00Z');
const secondsAfter = (date, s) => new Date(date.getTime() + s * 1000);

function makeSession(overrides = {}) {
  return new ClassSession({
    id: 's1',
    courseId: 'k1',
    professorId: 'p1',
    date: new Date('2026-12-10'),
    startTime: START,
    endTime: END,
    room: 'A-101',
    status: SessionStatus.SCHEDULED,
    ...overrides,
  });
}

const makeToken = () =>
  new QrToken({ id: 't1', sessionId: 's1', value: 'abc', createdAt: T0, lifetime: 30 });

// ---------- ClassSession ----------

test('ClassSession: only OPEN is open', () => {
  assert.equal(makeSession().isOpen(), false);
  assert.equal(makeSession({ status: SessionStatus.OPEN }).isOpen(), true);
  assert.equal(makeSession({ status: SessionStatus.CLOSED }).isOpen(), false);
});

test('ClassSession: isConductedBy checks the professor', () => {
  assert.equal(makeSession().isConductedBy('p1'), true);
  assert.equal(makeSession().isConductedBy('p2'), false);
});

test('ClassSession: hasEnded only after endTime', () => {
  const session = makeSession();
  assert.equal(session.endsAt(), END);
  assert.equal(session.hasEnded(END), false);
  assert.equal(session.hasEnded(secondsAfter(END, 1)), true);
});

test('ClassSession.fromRecord ignores extra fields and is immutable', () => {
  const session = ClassSession.fromRecord({ ...makeSession(), tokens: [] });
  assert.equal(session.tokens, undefined);
  assert.equal(session.startTime, START); // attendance needs startTime as a Date
  assert.throws(() => {
    session.status = SessionStatus.CLOSED;
  }, TypeError);
});

// ---------- QrToken ----------

test('QrToken: expires 30 s after createdAt', () => {
  assert.deepEqual(makeToken().expiresAt(), secondsAfter(T0, 30));
});

test('QrToken: without grace, valid up to exactly 30 s', () => {
  const token = makeToken();
  assert.equal(token.isValidAt(secondsAfter(T0, 30), 0), true);
  assert.equal(token.isValidAt(secondsAfter(T0, 30.001), 0), false);
});

test('QrToken: with 5 s grace, valid up to exactly 35 s', () => {
  const token = makeToken();
  assert.equal(token.isValidAt(secondsAfter(T0, 35), 5), true);
  assert.equal(token.isValidAt(secondsAfter(T0, 35.001), 5), false);
});

test('QrToken: negative grace is rejected', () => {
  assert.throws(() => makeToken().isValidAt(T0, -1), RangeError);
});

// ---------- InvalidTokenError ----------

test('InvalidTokenError is a DomainError that attendance recognises by name', () => {
  const err = new InvalidTokenError();
  assert.ok(err instanceof DomainError);
  assert.equal(err.name, 'InvalidTokenError');
  assert.equal(err.code, 'INVALID_TOKEN');
});

// ---------- QrTokenFactory ----------

test('QrTokenFactory: new unsaved token with createdAt = now and lifetime 30', () => {
  const token = new QrTokenFactory(() => T0).create('s1');
  assert.ok(token instanceof QrToken);
  assert.equal(token.id, undefined);
  assert.equal(token.sessionId, 's1');
  assert.equal(token.createdAt, T0);
  assert.equal(token.lifetime, 30);
});

test('QrTokenFactory: 128-bit base64url values (22 characters), all different', () => {
  const factory = new QrTokenFactory();
  const values = Array.from({ length: 1000 }, () => factory.create('s1').value);
  for (const value of values) assert.match(value, /^[A-Za-z0-9_-]{22}$/);
  assert.equal(new Set(values).size, values.length);
});

test('QrTokenFactory: a session id is required', () => {
  assert.throws(() => new QrTokenFactory().create(''), { name: 'InvalidInputError' });
});

// ---------- interfaces ----------

test('interfaces: every operation throws Not implemented', () => {
  const operations = [
    'openSession',
    'closeSession',
    'getCurrentToken',
    'validateToken',
    'getSession',
    'getSessionsForProfessor',
    'addSessionClosedListener',
  ];
  const service = new ISessionsService();
  for (const op of operations) assert.throws(() => service[op](), /Not implemented/);
  assert.throws(() => new SessionClosedListener().onSessionClosed('s1'), /Not implemented/);
});
