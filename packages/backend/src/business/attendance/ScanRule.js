/* eslint-disable no-unused-vars */

/** One scan check (Strategy). Implementations throw ScanRejectedError to refuse the scan. */
export class ScanRule {
  /** @param {import('./ScanContext.js').ScanContext} ctx */
  async check(ctx) {
    throw new Error('Not implemented');
  }
}
