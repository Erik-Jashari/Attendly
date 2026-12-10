import { ScanRejectReason } from '@attendly/shared';
import { ScanRejectedError } from '../../common/http/error-handler.js';
import { ScanRule } from './ScanRule.js';

export class EnrollmentRule extends ScanRule {
  constructor(repository) {
    super();
    this.repository = repository;
  }

  async check({ studentId, session }) {
    if (!(await this.repository.isEnrolled(studentId, session.courseId))) {
      throw new ScanRejectedError(ScanRejectReason.NOT_ENROLLED);
    }
  }
}
