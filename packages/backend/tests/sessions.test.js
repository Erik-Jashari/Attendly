import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { AttendanceService } from '../src/business/attendance/AttendanceService.js';
import { ScanValidator } from '../src/business/attendance/ScanValidator.js';
import { ClassSession } from '../src/business/sessions/ClassSession.js';
import { InvalidTokenError } from '../src/business/sessions/InvalidTokenError.js';
import { ISessionsService } from '../src/business/sessions/ISessionsService.js';
import { QrToken } from '../src/business/sessions/QrToken.js';
import { QrTokenFactory } from '../src/business/sessions/QrTokenFactory.js';
import { SessionClosedListener } from '../src/business/sessions/SessionClosedListener.js';
import { SessionScheduler } from '../src/business/sessions/SessionScheduler.js';
import { SessionsService } from '../src/business/sessions/SessionsService.js';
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

test('ClassSession.fromRecord keeps the course code and name only if the record has them', () => {
  const withCourse = ClassSession.fromRecord({
    ...makeSession(),
    course: { code: 'DSS101', name: 'Dizajni i Sistemit të Softuerit' },
  });
  assert.equal(withCourse.courseCode, 'DSS101');
  assert.equal(withCourse.courseName, 'Dizajni i Sistemit të Softuerit');
  assert.equal(withCourse.course, undefined);

  const withoutCourse = ClassSession.fromRecord({ ...makeSession() });
  assert.equal(withoutCourse.courseCode, null);
  assert.equal(withoutCourse.courseName, null);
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

// ---------- SessionsService ----------

/** In-memory SessionsRepository: same methods, returns plain records like Prisma. */
class FakeSessionsRepository {
  sessions = new Map();
  tokens = [];

  addSession(overrides = {}) {
    const row = { ...makeSession(), tokens: undefined, ...overrides };
    this.sessions.set(row.id, row);
    return row;
  }

  async findById(id) {
    return this.sessions.get(id) ?? null;
  }
  async findByProfessorAndDate(professorId, date) {
    return [...this.sessions.values()]
      .filter((s) => s.professorId === professorId && s.date.getTime() === date.getTime())
      .sort((a, b) => a.startTime - b.startTime);
  }
  async findOpen() {
    return [...this.sessions.values()].filter((s) => s.status === SessionStatus.OPEN);
  }
  async updateStatusIf(id, from, to) {
    // Check and change without await in between, like the single UPDATE in the database.
    const row = this.sessions.get(id);
    if (row?.status !== from) return false;
    this.sessions.set(id, { ...row, status: to });
    return true;
  }
  async saveToken(sessionId, value, createdAt, lifetime) {
    const row = { id: `t${this.tokens.length + 1}`, sessionId, value, createdAt, lifetime };
    this.tokens.push(row);
    return row;
  }
  async findLatestToken(sessionId) {
    const own = this.tokens.filter((t) => t.sessionId === sessionId);
    return own.sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;
  }
  async findTokenByValue(value) {
    const token = this.tokens.find((t) => t.value === value);
    return token ? { ...token, session: this.sessions.get(token.sessionId) } : null;
  }
}

/** Service with a fake repository and a clock the test can move: `clock.now = ...`. */
function setupService({ at = T0 } = {}) {
  const clock = { now: at };
  const now = () => clock.now;
  const repository = new FakeSessionsRepository();
  const service = new SessionsService(repository, new QrTokenFactory(now), now);
  return { service, repository, clock };
}

test('getSession returns a ClassSession, or NotFoundError', async () => {
  const { service, repository } = setupService();
  repository.addSession();
  const session = await service.getSession('s1');
  assert.ok(session instanceof ClassSession);
  assert.equal(session.id, 's1');
  await assert.rejects(service.getSession('missing'), { name: 'NotFoundError' });
});

test('getSessionsForProfessor: only that professor and day, ordered by startTime', async () => {
  const { service, repository } = setupService();
  repository.addSession({ id: 'late', startTime: new Date('2026-12-10T13:00:00Z') });
  repository.addSession({ id: 'early', startTime: new Date('2026-12-10T08:00:00Z') });
  repository.addSession({ id: 'other-prof', professorId: 'p2' });
  repository.addSession({ id: 'other-day', date: new Date('2026-12-11') });

  const sessions = await service.getSessionsForProfessor('p1', new Date('2026-12-10'));
  assert.deepEqual(sessions.map((s) => s.id), ['early', 'late']);
  assert.deepEqual(await service.getSessionsForProfessor('p1', new Date('2026-12-12')), []);
});

test('getSessionsForProfessor: each session carries its course code and name', async () => {
  const { service, repository } = setupService();
  repository.addSession({ course: { code: 'DSS101', name: 'Dizajni i Sistemit të Softuerit' } });

  const [session] = await service.getSessionsForProfessor('p1', new Date('2026-12-10'));
  assert.ok(session instanceof ClassSession);
  assert.equal(session.courseCode, 'DSS101');
  assert.equal(session.courseName, 'Dizajni i Sistemit të Softuerit');
});

test('getSessionsForProfessor: invalid date or missing professor is InvalidInputError', async () => {
  const { service } = setupService();
  await assert.rejects(service.getSessionsForProfessor('p1', new Date('nonsense')), {
    name: 'InvalidInputError',
  });
  await assert.rejects(service.getSessionsForProfessor('p1', '2026-12-10'), {
    name: 'InvalidInputError',
  });
  await assert.rejects(service.getSessionsForProfessor('', new Date('2026-12-10')), {
    name: 'InvalidInputError',
  });
});

test('openSession: SCHEDULED → OPEN with exactly one new token (createdAt = now, 30 s)', async () => {
  const { service, repository } = setupService();
  repository.addSession();
  const session = await service.openSession('s1', 'p1');

  assert.ok(session instanceof ClassSession);
  assert.equal(session.status, SessionStatus.OPEN);
  assert.equal(repository.sessions.get('s1').status, SessionStatus.OPEN);
  assert.equal(repository.tokens.length, 1);
  assert.equal(repository.tokens[0].sessionId, 's1');
  assert.equal(repository.tokens[0].createdAt, T0);
  assert.equal(repository.tokens[0].lifetime, 30);
});

test('openSession: another professor is ForbiddenError, nothing changes', async () => {
  const { service, repository } = setupService();
  repository.addSession();
  await assert.rejects(service.openSession('s1', 'p2'), { name: 'ForbiddenError' });
  assert.equal(repository.sessions.get('s1').status, SessionStatus.SCHEDULED);
  assert.equal(repository.tokens.length, 0);
});

test('openSession: not SCHEDULED, or already ended, is InvalidStateError', async () => {
  const { service, repository, clock } = setupService();
  repository.addSession({ id: 'open', status: SessionStatus.OPEN });
  repository.addSession({ id: 'closed', status: SessionStatus.CLOSED });
  repository.addSession({ id: 'ended' });
  await assert.rejects(service.openSession('open', 'p1'), { name: 'InvalidStateError' });
  await assert.rejects(service.openSession('closed', 'p1'), { name: 'InvalidStateError' });
  await assert.rejects(service.openSession('missing', 'p1'), { name: 'NotFoundError' });

  clock.now = END; // exactly at endTime it may still be opened
  repository.addSession({ id: 'at-end' });
  await service.openSession('at-end', 'p1');
  clock.now = secondsAfter(END, 1);
  await assert.rejects(service.openSession('ended', 'p1'), { name: 'InvalidStateError' });
  assert.equal(repository.tokens.length, 1);
});

test('openSession: two concurrent opens, only one wins and one token is created', async () => {
  const { service, repository } = setupService();
  repository.addSession();
  const results = await Promise.allSettled([
    service.openSession('s1', 'p1'),
    service.openSession('s1', 'p1'),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
  assert.equal(results.find((r) => r.reason).reason.name, 'InvalidStateError');
  assert.equal(repository.tokens.length, 1);
});

test('getCurrentToken: same token for 30 s, then a new one; old tokens are kept', async () => {
  const { service, repository, clock } = setupService();
  repository.addSession();
  await service.openSession('s1', 'p1');
  const first = await service.getCurrentToken('s1');
  assert.ok(first instanceof QrToken);

  clock.now = secondsAfter(T0, 30);
  assert.equal((await service.getCurrentToken('s1')).value, first.value);

  clock.now = secondsAfter(T0, 30.001);
  const second = await service.getCurrentToken('s1');
  assert.notEqual(second.value, first.value);
  assert.equal(second.createdAt, clock.now);
  assert.equal(repository.tokens.length, 2);
});

test('the lifetime given by QrTokenFactory is the one that is saved', async () => {
  const repository = new FakeSessionsRepository();
  const factory = new QrTokenFactory(() => T0);
  const create = factory.create.bind(factory);
  factory.create = (sessionId) => new QrToken({ ...create(sessionId), lifetime: 60 });
  const service = new SessionsService(repository, factory, () => T0);
  repository.addSession();

  await service.openSession('s1', 'p1');
  assert.equal(repository.tokens[0].lifetime, 60);
  // Still valid after 45 s, because it lives 60 s.
  const token = await new SessionsService(repository, factory, () => secondsAfter(T0, 45))
    .getCurrentToken('s1');
  assert.equal(token.value, repository.tokens[0].value);
});

test('getCurrentToken: only for an OPEN session', async () => {
  const { service, repository } = setupService();
  repository.addSession();
  await assert.rejects(service.getCurrentToken('s1'), { name: 'InvalidStateError' });
  await assert.rejects(service.getCurrentToken('missing'), { name: 'NotFoundError' });
  assert.equal(repository.tokens.length, 0);
});

test('validateToken: returns the session up to 30 + 5 s, then InvalidTokenError', async () => {
  const { service, repository, clock } = setupService();
  repository.addSession();
  await service.openSession('s1', 'p1');
  const { value } = await service.getCurrentToken('s1');

  clock.now = secondsAfter(T0, 34);
  const session = await service.validateToken(value);
  assert.ok(session instanceof ClassSession);
  assert.equal(session.id, 's1');
  assert.equal(session.startTime, START); // what attendance uses for PRESENT / LATE

  clock.now = secondsAfter(T0, 35);
  await service.validateToken(value);
  clock.now = secondsAfter(T0, 36);
  await assert.rejects(service.validateToken(value), { name: 'InvalidTokenError' });
});

test('validateToken: empty, unknown, or session not OPEN is InvalidTokenError; nothing changes', async () => {
  const { service, repository } = setupService();
  repository.addSession();
  await service.openSession('s1', 'p1');
  const { value } = await service.getCurrentToken('s1');

  await assert.rejects(service.validateToken(''), { name: 'InvalidTokenError' });
  await assert.rejects(service.validateToken(undefined), { name: 'InvalidTokenError' });
  await assert.rejects(service.validateToken('forged'), { name: 'InvalidTokenError' });

  repository.sessions.set('s1', { ...repository.sessions.get('s1'), status: SessionStatus.CLOSED });
  await assert.rejects(service.validateToken(value), { name: 'InvalidTokenError' });
  assert.equal(repository.tokens.length, 1);
});

// ---------- closing + Observer ----------

/** A listener that records which sessions it was told about. */
const recordingListener = () => ({
  closed: [],
  onSessionClosed(sessionId) {
    this.closed.push(sessionId);
  },
});

async function openedService() {
  const setup = setupService();
  setup.repository.addSession();
  await setup.service.openSession('s1', 'p1');
  return setup;
}

test('addSessionClosedListener: needs onSessionClosed; the same listener is kept once', async () => {
  const { service } = await openedService();
  assert.throws(() => service.addSessionClosedListener(null), { name: 'InvalidInputError' });
  assert.throws(() => service.addSessionClosedListener({}), { name: 'InvalidInputError' });

  const listener = recordingListener();
  service.addSessionClosedListener(listener);
  service.addSessionClosedListener(listener);
  await service.closeSession('s1', 'p1');
  assert.deepEqual(listener.closed, ['s1']);
});

test('closeSession: OPEN → CLOSED, every listener notified once, the token stops working', async () => {
  const { service, repository } = await openedService();
  const { value } = await service.getCurrentToken('s1');
  const a = recordingListener();
  const b = recordingListener();
  service.addSessionClosedListener(a);
  service.addSessionClosedListener(b);

  await service.closeSession('s1', 'p1');
  assert.equal(repository.sessions.get('s1').status, SessionStatus.CLOSED);
  assert.deepEqual(a.closed, ['s1']);
  assert.deepEqual(b.closed, ['s1']);
  await assert.rejects(service.validateToken(value), { name: 'InvalidTokenError' });
});

test('closeSession: wrong professor, not OPEN, or unknown session', async () => {
  const { service, repository } = await openedService();
  const listener = recordingListener();
  service.addSessionClosedListener(listener);
  repository.addSession({ id: 'scheduled' });

  await assert.rejects(service.closeSession('s1', 'p2'), { name: 'ForbiddenError' });
  await assert.rejects(service.closeSession('scheduled', 'p1'), { name: 'InvalidStateError' });
  await assert.rejects(service.closeSession('missing', 'p1'), { name: 'NotFoundError' });
  await service.closeSession('s1', 'p1');
  await assert.rejects(service.closeSession('s1', 'p1'), { name: 'InvalidStateError' });
  assert.deepEqual(listener.closed, ['s1']);
});

test('manual close and scheduler at the same moment: listeners notified exactly once', async () => {
  const { service, repository } = await openedService();
  const listener = recordingListener();
  service.addSessionClosedListener(listener);

  const [manual, auto] = await Promise.all([
    service.closeSession('s1', 'p1'),
    service.autoCloseExpired(secondsAfter(END, 1)),
  ]);
  assert.equal(manual, undefined); // the losing close is not an error
  assert.ok(auto === 0 || auto === 1);
  assert.equal(repository.sessions.get('s1').status, SessionStatus.CLOSED);
  assert.deepEqual(listener.closed, ['s1']);
});

test('autoCloseExpired: closes only OPEN sessions past endTime and counts them', async () => {
  const { service, repository } = setupService();
  const listener = recordingListener();
  service.addSessionClosedListener(listener);
  const later = new Date('2026-12-10T12:00:00Z');
  repository.addSession({ id: 'ended', status: SessionStatus.OPEN });
  repository.addSession({ id: 'running', status: SessionStatus.OPEN, endTime: later });
  repository.addSession({ id: 'scheduled' });

  assert.equal(await service.autoCloseExpired(END), 0); // exactly at endTime: not yet
  assert.equal(await service.autoCloseExpired(secondsAfter(END, 1)), 1);
  assert.equal(repository.sessions.get('ended').status, SessionStatus.CLOSED);
  assert.equal(repository.sessions.get('running').status, SessionStatus.OPEN);
  assert.equal(repository.sessions.get('scheduled').status, SessionStatus.SCHEDULED);
  assert.equal(await service.autoCloseExpired(secondsAfter(END, 2)), 0); // idempotent
  assert.deepEqual(listener.closed, ['ended']);
});

test('a failing listener is logged, the others are still notified, the session stays CLOSED', async (t) => {
  const log = t.mock.method(globalThis.console, 'error', () => {});
  const { service, repository } = await openedService();
  const after = recordingListener();
  service.addSessionClosedListener({
    onSessionClosed: async () => {
      throw new Error('attendance is down');
    },
  });
  service.addSessionClosedListener(after);

  await service.closeSession('s1', 'p1');
  assert.equal(repository.sessions.get('s1').status, SessionStatus.CLOSED);
  assert.deepEqual(after.closed, ['s1']);
  assert.equal(log.mock.callCount(), 1);
});

test('works with the real AttendanceService: scan (C3), then absences on close (C4)', async () => {
  const { service } = await openedService();
  const records = [];
  const absencesFor = [];
  const attendance = new AttendanceService({
    repository: {
      async create(data) {
        const record = { id: `r${records.length + 1}`, ...data };
        records.push(record);
        return record;
      },
      async createAbsentForMissing(sessionId, courseId) {
        absencesFor.push({ sessionId, courseId });
      },
    },
    sessions: service,
    validator: new ScanValidator([]),
    now: () => T0,
  });
  service.addSessionClosedListener(attendance);

  const { value } = await service.getCurrentToken('s1');
  assert.equal((await attendance.scan(value, 'student1')).status, 'PRESENT');
  await assert.rejects(attendance.scan('forged', 'student1'), { reason: 'INVALID_TOKEN' });

  await service.closeSession('s1', 'p1');
  assert.deepEqual(absencesFor, [{ sessionId: 's1', courseId: 'k1' }]);
});

// ---------- SessionScheduler ----------

/** Lets the async tick() finish after the fake clock fired it. */
const flush = () => setImmediate();

function fakeAutoCloser({ fail = false } = {}) {
  return {
    calls: [],
    async autoCloseExpired(now) {
      this.calls.push(now);
      if (fail) throw new Error('database is down');
      return 0;
    },
  };
}

test('SessionScheduler: runs immediately on start, then every 60 s', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const service = fakeAutoCloser();
  const scheduler = new SessionScheduler(service);
  scheduler.start();
  assert.equal(service.calls.length, 1); // closes what ended while the server was down
  assert.ok(service.calls[0] instanceof Date);

  t.mock.timers.tick(59_999);
  assert.equal(service.calls.length, 1);
  t.mock.timers.tick(1);
  assert.equal(service.calls.length, 2);
  t.mock.timers.tick(60_000);
  assert.equal(service.calls.length, 3);
  scheduler.stop();
});

test('SessionScheduler: a second start() creates no second timer; stop() stops it', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const service = fakeAutoCloser();
  const scheduler = new SessionScheduler(service, 1000);
  scheduler.start();
  scheduler.start();
  t.mock.timers.tick(1000);
  assert.equal(service.calls.length, 2);

  scheduler.stop();
  t.mock.timers.tick(5000);
  assert.equal(service.calls.length, 2);
});

test('SessionScheduler: an error is logged and the timer keeps running', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const log = t.mock.method(globalThis.console, 'error', () => {});
  const service = fakeAutoCloser({ fail: true });
  const scheduler = new SessionScheduler(service, 1000);
  scheduler.start();
  await flush();
  t.mock.timers.tick(1000);
  await flush();

  assert.equal(service.calls.length, 2);
  assert.equal(log.mock.callCount(), 2);
  scheduler.stop();
});

test('SessionScheduler + SessionsService: an expired session gets closed by the timer', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { service, repository } = setupService();
  repository.addSession({ status: SessionStatus.OPEN, endTime: new Date(Date.now() - 1000) });
  const listener = recordingListener();
  service.addSessionClosedListener(listener);

  const scheduler = new SessionScheduler(service);
  scheduler.start();
  await flush();
  assert.equal(repository.sessions.get('s1').status, SessionStatus.CLOSED);
  assert.deepEqual(listener.closed, ['s1']);
  scheduler.stop();
});
