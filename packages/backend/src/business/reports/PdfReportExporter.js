import { ReportFormat } from '@attendly/shared';
import { Buffer } from 'node:buffer';
import PDFDocument from 'pdfkit';
import { ExportFile } from './ExportFile.js';
import { ReportExporter } from './ReportExporter.js';

const MARGIN = 40;
const ROW_HEIGHT = 18;

/** Table columns: header text, width in points, value of a StudentSummary. */
const COLUMNS = [
  { title: 'Nr. i studentit', width: 80, value: (s) => s.studentNumber },
  { title: 'Emri', width: 145, value: (s) => s.fullName },
  { title: 'Prezent', width: 42, value: (s) => s.present },
  { title: 'Vonë', width: 34, value: (s) => s.late },
  { title: 'Mung.', width: 36, value: (s) => s.absent },
  { title: 'Arsyet.', width: 40, value: (s) => s.excused },
  { title: '%', width: 40, value: (s) => formatRate(s.attendanceRate) },
  { title: 'm', width: 28, value: (s) => s.unexcusedAbsences },
  { title: 'Gjendja', width: 70, value: (s) => s.limitStatus },
];

/**
 * Exports the report as an A4 PDF (FR-11): a heading with the course, period and totals,
 * then a table with one row per student. Long tables continue on new pages with the header repeated.
 * The standard Helvetica font covers the Albanian letters ë and ç.
 */
export class PdfReportExporter extends ReportExporter {
  format() {
    return ReportFormat.PDF;
  }

  /** @returns {Promise<ExportFile>} pdfkit writes to a stream, so the file is ready asynchronously */
  export(report) {
    const doc = new PDFDocument({ size: 'A4', margin: MARGIN, info: { Title: `Raporti ${report.courseCode}` } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    const done = new Promise((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    this.drawHeading(doc, report);
    this.drawTable(doc, report);
    doc.end();

    return done.then((content) => new ExportFile({ fileName: '', mimeType: 'application/pdf', content }));
  }

  drawHeading(doc, r) {
    doc.font('Helvetica-Bold').fontSize(16).text('Raporti i prezencës');
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(10);
    doc.text(`Lënda: ${r.courseCode} - ${r.courseName}`);
    doc.text(`Periudha: ${formatDate(r.periodFrom)} - ${formatDate(r.periodTo)}`);
    doc.text(`Përqindja e prezencës: ${formatRate(r.attendanceRate)}`);
    doc.text(`Studentë mbi limitin: ${r.studentsOverLimit}`);
    doc.text(`Gjeneruar më: ${formatDate(r.generatedAt)}`);
    doc.moveDown();
  }

  drawTable(doc, r) {
    let y = this.drawRow(doc, doc.y, COLUMNS.map((c) => c.title), true);
    if (r.students.length === 0) {
      doc.font('Helvetica-Oblique').fontSize(9).text('Nuk ka studentë të regjistruar.', MARGIN, y + 4);
      return;
    }
    for (const student of r.students) {
      if (y + ROW_HEIGHT > doc.page.height - MARGIN) {
        doc.addPage();
        y = this.drawRow(doc, MARGIN, COLUMNS.map((c) => c.title), true);
      }
      y = this.drawRow(doc, y, COLUMNS.map((c) => c.value(student)));
    }
  }

  /** Draws one table row at height y and returns the y of the next row. */
  drawRow(doc, y, cells, isHeader = false) {
    const width = COLUMNS.reduce((sum, c) => sum + c.width, 0);
    if (isHeader) doc.rect(MARGIN, y, width, ROW_HEIGHT).fill('#e6e6e6').fillColor('black');
    doc.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
    let x = MARGIN;
    COLUMNS.forEach((column, i) => {
      doc.text(String(cells[i] ?? ''), x + 3, y + 5, { width: column.width - 6, lineBreak: false, ellipsis: true });
      x += column.width;
    });
    doc.moveTo(MARGIN, y + ROW_HEIGHT).lineTo(MARGIN + width, y + ROW_HEIGHT).strokeColor('#bbbbbb').stroke();
    return y + ROW_HEIGHT;
  }
}

/** @param {number | null} rate */
function formatRate(rate) {
  return rate === null ? '-' : `${rate}%`;
}

/** @param {Date} d @returns {string} DD.MM.YYYY */
function formatDate(d) {
  return d.toISOString().slice(0, 10).split('-').reverse().join('.');
}
