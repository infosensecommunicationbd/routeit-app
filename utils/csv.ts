/**
 * Shared CSV parsing — the single quote-aware parser used by every CSV-import
 * surface (merchant Customers import, Orders batch import). Previously each
 * surface had its own parser: the Customers modal had a correct quote-aware
 * one, while the Orders import used a naive `line.split(',')` that shifted
 * every column whenever a field contained a comma (e.g. an address like
 * `"123 Main St, Apt 4"`), silently corrupting the import. Both now route
 * through `parseCsvLine` so a quoted comma is never treated as a delimiter.
 *
 * RFC-4180-ish: fields may be wrapped in double quotes; a doubled `""` inside
 * a quoted field is an escaped quote; commas and stray quotes outside quotes
 * are handled leniently. Values are trimmed.
 */

/** Split ONE physical CSV line into fields, honoring double-quoted fields
 *  (so commas inside quotes are preserved) and `""` escapes. */
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { cur += ch; }
    } else {
      if (ch === ',') { out.push(cur); cur = ''; }
      else if (ch === '"') { inQuotes = true; }
      else { cur += ch; }
    }
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/**
 * True for a line that carries no data: empty, whitespace, or only
 * delimiters (`,,,,`). Spreadsheet exports routinely append those for rows
 * that were cleared rather than deleted, and treating them as records shows
 * the merchant phantom rows full of "missing field" errors.
 */
export function isBlankCsvLine(line: string): boolean {
  if (line.trim().length === 0) return true;
  return parseCsvLine(line).every((field) => field.length === 0);
}

/** Split a CSV document into its non-blank physical lines (CRLF-safe). */
export function csvDataLines(text: string): string[] {
  return text.replace(/\r\n?/g, '\n').split('\n').filter((line) => !isBlankCsvLine(line));
}

export interface ParsedCsv {
  /** Lower-cased header names, in file order. */
  headers: string[];
  /** One object per data row, keyed by lower-cased header. */
  rows: Record<string, string>[];
  /** Set when parsing could not proceed (empty file / missing required column). */
  error?: string;
}

/**
 * Parse a full CSV document into `{ headers, rows }`. Headers are lower-cased
 * so callers can key case-insensitively. Blank lines are skipped. Optionally
 * enforce required columns (returns an `error` when any is absent). Blank and
 * delimiter-only lines are skipped (see isBlankCsvLine).
 */
export function parseCsv(text: string, opts?: { requiredColumns?: string[] }): ParsedCsv {
  const lines = csvDataLines(text);
  if (lines.length === 0) return { headers: [], rows: [], error: 'File is empty' };

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  for (const col of opts?.requiredColumns ?? []) {
    if (!headers.includes(col)) {
      return { headers, rows: [], error: `Missing required column: ${col}` };
    }
  }

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => { obj[h] = values[idx] ?? ''; });
    rows.push(obj);
  }
  return { headers, rows };
}
