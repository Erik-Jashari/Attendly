/**
 * «constant» An exported report file (FR-11): name, MIME type and content.
 */
export class ExportFile {
  /**
   * @param {object} data
   * @param {string} data.fileName
   * @param {string} data.mimeType
   * @param {Buffer} data.content
   */
  constructor({ fileName, mimeType, content }) {
    this.fileName = fileName;
    this.mimeType = mimeType;
    this.content = content;
    Object.freeze(this);
  }
}
