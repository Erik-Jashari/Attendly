import { ReportFormat } from '@attendly/shared';
import { ExportFile } from './ExportFile.js';
import { ReportExporter } from './ReportExporter.js';

/** UTF-8 byte order mark, so Excel shows ë and ç correctly. */
const BOM = '﻿';

const HEADER = [
  'Nr. i studentit',
  'Emri',
  'Prezent',
  'Vonë',
  'Mungesa',
  'Arsyetuar',
  'Përqindja (%)',
  'Mungesa të palejuara',
  'Gjendja ndaj limitit',
];

/** Exports the report as CSV (op-spec Tabela 9-8). */
export class CsvReportExporter extends ReportExporter {
  format() {
    return ReportFormat.CSV;
  }

  export(report) {
    const rows = report.students.map((s) => [
      s.studentNumber,
      s.fullName,
      s.present,
      s.late,
      s.absent,
      s.excused,
      s.attendanceRate ?? '',
      s.unexcusedAbsences,
      s.limitStatus,
    ]);
    const text = [HEADER, ...rows].map((row) => row.map((v) => this.escape(v)).join(',')).join('\r\n');
    return new ExportFile({
      fileName: '',
      mimeType: 'text/csv; charset=utf-8',
      content: Buffer.from(BOM + text + '\r\n', 'utf8'),
    });
  }

  /** Values with a comma, quote or line break are wrapped in quotes; inner quotes are doubled. */
  escape(value) {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }
}
