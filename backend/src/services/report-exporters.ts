import xl from 'excel4node';
import PDFDocument from 'pdfkit';

/**
 * A format-agnostic representation of a generated report. Data builders in
 * report.service.ts produce one of these; the renderers below turn it into a
 * CSV string or an XLSX/PDF Buffer. This keeps "what the report contains"
 * separate from "how it is formatted".
 */
export interface ReportColumn {
  key: string;
  label: string;
}

export interface ReportSection {
  heading?: string;
  /** A label/value block (e.g. summary metrics). */
  keyValues?: Array<{ label: string; value: string | number }>;
  /** A tabular block. Both columns and rows must be present together. */
  columns?: ReportColumn[];
  rows?: Array<Record<string, unknown>>;
}

export interface ReportDocument {
  title: string;
  /** ISO timestamp of when the report was generated. */
  generatedAt: string;
  /** Human-readable applied filters (date range, jurisdiction, ...). */
  filters?: Array<{ label: string; value: string }>;
  sections: ReportSection[];
}

export type ReportFormat = 'csv' | 'xlsx' | 'pdf';

export const FORMAT_META: Record<ReportFormat, { ext: string; contentType: string }> = {
  csv: { ext: 'csv', contentType: 'text/csv; charset=utf-8' },
  xlsx: { ext: 'xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  pdf: { ext: 'pdf', contentType: 'application/pdf' },
};

function cell(value: unknown): string {
  return value == null ? '' : String(value);
}

function csvField(value: unknown): string {
  const s = cell(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------
export function toCsv(doc: ReportDocument): string {
  const lines: string[] = [];
  lines.push(csvField(doc.title));
  lines.push(`Generated,${csvField(new Date(doc.generatedAt).toLocaleString())}`);
  for (const f of doc.filters ?? []) {
    lines.push(`${csvField(f.label)},${csvField(f.value)}`);
  }
  lines.push('');

  for (const section of doc.sections) {
    if (section.heading) lines.push(csvField(section.heading));
    if (section.keyValues) {
      for (const kv of section.keyValues) {
        lines.push(`${csvField(kv.label)},${csvField(kv.value)}`);
      }
    }
    if (section.columns && section.rows) {
      lines.push(section.columns.map((c) => csvField(c.label)).join(','));
      for (const row of section.rows) {
        lines.push(section.columns.map((c) => csvField(row[c.key])).join(','));
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// XLSX (excel4node)
// ---------------------------------------------------------------------------
export async function toXlsx(doc: ReportDocument): Promise<Buffer> {
  const wb = new xl.Workbook();
  const ws = wb.addWorksheet('Report');

  const titleStyle = wb.createStyle({ font: { bold: true, size: 14 } });
  const metaStyle = wb.createStyle({ font: { color: '#666666', size: 10 } });
  const headingStyle = wb.createStyle({ font: { bold: true, size: 12 } });
  const thStyle = wb.createStyle({
    font: { bold: true, color: '#FFFFFF' },
    fill: { type: 'pattern', patternType: 'solid', fgColor: '#1F4E78' },
  });

  let row = 1;
  ws.cell(row, 1).string(doc.title).style(titleStyle);
  row += 1;
  ws.cell(row, 1).string(`Generated: ${new Date(doc.generatedAt).toLocaleString()}`).style(metaStyle);
  row += 1;
  for (const f of doc.filters ?? []) {
    ws.cell(row, 1).string(`${f.label}: ${f.value}`).style(metaStyle);
    row += 1;
  }
  row += 1;

  const writeValue = (r: number, c: number, value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) ws.cell(r, c).number(value);
    else ws.cell(r, c).string(cell(value));
  };

  for (const section of doc.sections) {
    if (section.heading) {
      ws.cell(row, 1).string(section.heading).style(headingStyle);
      row += 1;
    }
    if (section.keyValues) {
      for (const kv of section.keyValues) {
        ws.cell(row, 1).string(kv.label);
        writeValue(row, 2, kv.value);
        row += 1;
      }
    }
    if (section.columns && section.rows) {
      section.columns.forEach((col, i) => ws.cell(row, i + 1).string(col.label).style(thStyle));
      row += 1;
      for (const dataRow of section.rows) {
        section.columns.forEach((col, i) => writeValue(row, i + 1, dataRow[col.key]));
        row += 1;
      }
    }
    row += 1;
  }

  // excel4node returns a Promise<Buffer> from writeToBuffer().
  return wb.writeToBuffer();
}

// ---------------------------------------------------------------------------
// PDF (pdfkit) — pdfkit has no native table, so we lay out columns manually.
// ---------------------------------------------------------------------------
export function toPdf(doc: ReportDocument): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const pdf = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks: Buffer[] = [];
    pdf.on('data', (c: Buffer) => chunks.push(c));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);

    const left = pdf.page.margins.left;
    const right = pdf.page.width - pdf.page.margins.right;
    const contentWidth = right - left;
    const bottom = pdf.page.height - pdf.page.margins.bottom;

    const ensureSpace = (needed: number) => {
      if (pdf.y + needed > bottom) pdf.addPage();
    };

    // Header
    pdf.font('Helvetica-Bold').fontSize(18).fillColor('#1F4E78').text(doc.title, left, pdf.y);
    pdf.moveDown(0.3);
    pdf.font('Helvetica').fontSize(9).fillColor('#666666')
      .text(`Generated: ${new Date(doc.generatedAt).toLocaleString()}`);
    for (const f of doc.filters ?? []) {
      pdf.text(`${f.label}: ${f.value}`);
    }
    pdf.fillColor('#000000').moveDown(0.8);

    for (const section of doc.sections) {
      if (section.heading) {
        ensureSpace(24);
        pdf.font('Helvetica-Bold').fontSize(13).fillColor('#1F4E78').text(section.heading);
        pdf.fillColor('#000000').moveDown(0.3);
      }

      if (section.keyValues) {
        pdf.font('Helvetica').fontSize(10);
        for (const kv of section.keyValues) {
          ensureSpace(16);
          const y = pdf.y;
          pdf.font('Helvetica-Bold').text(`${kv.label}`, left, y, { width: contentWidth / 2 });
          pdf.font('Helvetica').text(String(kv.value), left + contentWidth / 2, y, { width: contentWidth / 2 });
          pdf.moveDown(0.2);
        }
        pdf.moveDown(0.4);
      }

      if (section.columns && section.rows) {
        const cols = section.columns;
        const colWidth = contentWidth / cols.length;
        const padding = 4;

        const drawRow = (values: string[], bold: boolean) => {
          pdf.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
          const heights = values.map((v) => pdf.heightOfString(v, { width: colWidth - padding * 2 }));
          const rowHeight = Math.max(16, ...heights) + padding;
          ensureSpace(rowHeight);
          const y = pdf.y;
          if (bold) pdf.rect(left, y, contentWidth, rowHeight).fill('#1F4E78');
          values.forEach((v, i) => {
            pdf.fillColor(bold ? '#FFFFFF' : '#000000')
              .text(v, left + i * colWidth + padding, y + padding / 2, { width: colWidth - padding * 2 });
          });
          pdf.fillColor('#000000');
          pdf.y = y + rowHeight;
        };

        drawRow(cols.map((c) => c.label), true);
        for (const dataRow of section.rows) {
          drawRow(cols.map((c) => cell(dataRow[c.key])), false);
        }
        pdf.moveDown(0.6);
      }
    }

    pdf.end();
  });
}

export function renderReport(doc: ReportDocument, format: ReportFormat): string | Promise<Buffer> {
  switch (format) {
    case 'xlsx':
      return toXlsx(doc);
    case 'pdf':
      return toPdf(doc);
    case 'csv':
    default:
      return toCsv(doc);
  }
}
