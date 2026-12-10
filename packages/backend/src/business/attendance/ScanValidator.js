/** Runs the scan rules in order; the first failing rule stops the scan. */
export class ScanValidator {
  /** @param {import('./ScanRule.js').ScanRule[]} rules */
  constructor(rules) {
    this.rules = rules;
  }

  async validate(ctx) {
    for (const rule of this.rules) {
      await rule.check(ctx);
    }
  }
}
