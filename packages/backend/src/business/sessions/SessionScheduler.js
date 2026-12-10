/**
 * The single timer of the sessions module: every `intervalMs` it asks SessionsService to close
 * the OPEN sessions whose endTime has passed. It does not decide itself which sessions close.
 * start() also runs once immediately, so sessions that ended while the server was down
 * are closed at startup.
 */
export class SessionScheduler {
  #service;
  #intervalMs;
  /** @type {ReturnType<typeof setInterval> | undefined} */
  #timer;

  /**
   * @param {import('./SessionsService.js').SessionsService} service
   * @param {number} [intervalMs] 60 s, so a session closes at most 60 s after its endTime
   */
  constructor(service, intervalMs = 60_000) {
    this.#service = service;
    this.#intervalMs = intervalMs;
  }

  /** Runs tick() now and then every intervalMs. A second call does not create a second timer. */
  start() {
    if (this.#timer) return;
    this.#tick();
    this.#timer = setInterval(() => this.#tick(), this.#intervalMs);
    this.#timer.unref?.(); // the timer alone does not keep the Node process alive
  }

  stop() {
    clearInterval(this.#timer);
    this.#timer = undefined;
  }

  /** Errors are logged and the timer keeps running. */
  async #tick() {
    try {
      const closed = await this.#service.autoCloseExpired(new Date());
      if (closed > 0) console.log(`SessionScheduler: closed ${closed} session(s) past their end time.`);
    } catch (err) {
      console.error('SessionScheduler: auto-close failed:', err);
    }
  }
}
