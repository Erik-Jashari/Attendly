/** Value object with the data of one scan. */
export class ScanContext {
  constructor({ studentId, session, scannedAt }) {
    this.studentId = studentId;
    this.session = session;
    this.scannedAt = scannedAt;
    Object.freeze(this);
  }
}
