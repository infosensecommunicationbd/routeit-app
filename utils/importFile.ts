import { csvDataLines, parseCsvLine } from './csv';
import { buildXlsx, readXlsx } from './xlsx';

/**
 * The file side of every spreadsheet import: what may be uploaded, how it is
 * read, and the template that is handed out.
 *
 * Imports accept CSV and Excel (.xlsx). Either way the caller gets CSV text,
 * so the parsing/validation each import already does is unchanged.
 */

export const IMPORT_FILE_ACCEPT =
  '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function isImportFile(file: File): boolean {
  return /\.(csv|xlsx)$/i.test(file.name);
}

const toCsvField = (value: string): string => {
  // The line-based CSV parser cannot carry a newline inside a cell.
  const flat = value.replace(/\r?\n/g, ' ');
  return /[",]/.test(flat) ? `"${flat.replace(/"/g, '""')}"` : flat;
};

/** Read an uploaded CSV or .xlsx file as CSV text. */
export async function readImportFile(file: File): Promise<string> {
  if (/\.xlsx$/i.test(file.name)) {
    const rows = await readXlsx(await file.arrayBuffer());
    return rows.map((row) => row.map(toCsvField).join(',')).join('\n');
  }
  if (/\.xls$/i.test(file.name)) {
    throw new Error('Old .xls files are not supported. Save the file as .xlsx or CSV and try again.');
  }
  return file.text();
}

/**
 * Columns that must stay text in the template. Phone above all — a General
 * cell turns "+8801712345678" into 8.80E+12 — plus dates and references
 * Excel would otherwise reformat.
 */
const TEXT_COLUMN = /phone|mobile|scheduled|ref|reference|external|zip|postal/i;

/**
 * Download an import template as .xlsx, built from the same CSV string the
 * import documents, with phone-like columns formatted as Text.
 */
export function downloadImportTemplate(templateCsv: string, fileName: string): void {
  const rows = csvDataLines(templateCsv).map(parseCsvLine);
  const textColumns = (rows[0] ?? []).flatMap((header, i) => (TEXT_COLUMN.test(header) ? [i] : []));
  const blob = buildXlsx(rows, { textColumns });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.replace(/\.csv$/i, '.xlsx');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
