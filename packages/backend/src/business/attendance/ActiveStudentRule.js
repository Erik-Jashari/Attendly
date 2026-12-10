import { ScanRejectReason } from '@attendly/shared';
import { ScanRejectedError } from '../../common/http/error-handler.js';
import { ScanRule } from './ScanRule.js';

export class ActiveStudentRule extends ScanRule {
  constructor(repository) {
    super();
    this.repository = repository;
  }

  async check({ studentId }) {
    const student = await this.repository.findStudent(studentId);
    if (!student?.isActive) throw new ScanRejectedError(ScanRejectReason.NOT_ACTIVE);
  }
}
