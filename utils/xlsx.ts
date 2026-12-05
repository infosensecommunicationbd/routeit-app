/**
 * Minimal .xlsx support for the import templates — no dependency.
 *
 * Why it exists: a CSV cannot carry cell formatting, so a CSV template opened
 * in Excel turns "+8801712345678" into 8.80E+12 the moment it is saved. An
 * .xlsx template can mark the phone column as Text, which survives typing new
 * rows and saving. Reading .xlsx back means the merchant can upload the file
 * they filled in, without a "Save as CSV" step that reintroduces the damage.
 *
 * Scope is deliberately small: one sheet, string/number/boolean cells (date-
 * formatted numbers come back as "YYYY-MM-DD HH:MM"), no
 * formulas evaluated (their cached values are read), no ZIP64. Writing stores
 * entries uncompressed; reading inflates with the browser's built-in
 * DecompressionStream.
 */

// ---------------------------------------------------------------- ZIP ---- //

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** A stored (uncompressed) ZIP archive of the given files. */
function zipStore(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const name = encoder.encode(file.name);
    const crc = crc32(file.data);
    const size = file.data.length;

    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 names
    lv.setUint16(8, 0, true); // stored
    lv.setUint16(12, 0x21, true); // 1980-01-01
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    chunks.push(local, file.data);

    const header = new Uint8Array(46 + name.length);
    const hv = new DataView(header.buffer);
    hv.setUint32(0, 0x02014b50, true);
    hv.setUint16(4, 20, true);
    hv.setUint16(6, 20, true);
    hv.setUint16(8, 0x0800, true);
    hv.setUint16(10, 0, true);
    hv.setUint16(14, 0x21, true);
    hv.setUint32(16, crc, true);
    hv.setUint32(20, size, true);
    hv.setUint32(24, size, true);
    hv.setUint16(28, name.length, true);
    hv.setUint32(42, offset, true);
    header.set(name, 46);
    central.push(header);

    offset += local.length + size;
  }

  const centralSize = central.reduce((sum, c) => sum + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const all = [...chunks, ...central, end];
  const out = new Uint8Array(all.reduce((sum, c) => sum + c.length, 0));
  let pos = 0;
  for (const c of all) { out.set(c, pos); pos += c.length; }
  return out;
}

/** Every entry of a ZIP archive, inflated, keyed by path. */
async function unzip(buffer: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This file is not a valid Excel workbook.');

  const count = view.getUint16(eocd + 10, true);
  let ptr = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const out = new Map<string, Uint8Array>();

  for (let i = 0; i < count; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) throw new Error('This file is not a valid Excel workbook.');
    const method = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const nameLength = view.getUint16(ptr + 28, true);
    const extraLength = view.getUint16(ptr + 30, true);
    const commentLength = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLength));
    ptr += 46 + nameLength + extraLength + commentLength;

    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const raw = bytes.subarray(start, start + compressedSize);

    if (method === 0) {
      out.set(name, raw);
    } else if (method === 8) {
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out.set(name, new Uint8Array(await new Response(stream).arrayBuffer()));
    }
  }
  return out;
}

// --------------------------------------------------------------- XLSX ---- //

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    // Control characters other than tab/newline are illegal in XML 1.0.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

const columnLetters = (index: number): string => {
  let n = index + 1;
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};

const columnIndex = (ref: string): number => {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

/**
 * Build a one-sheet workbook. Columns in `textColumns` are formatted as Text
 * for the whole column, so values typed into new rows stay text too.
 */
export function buildXlsx(rows: string[][], options: { textColumns?: number[]; sheetName?: string } = {}): Blob {
  const textColumns = new Set(options.textColumns ?? []);
  const width = Math.max(1, ...rows.map((r) => r.length));
  const enc = new TextEncoder();

  // Style 0: default. 1: Text (@). 2: bold header. 3: bold header on a text column.
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  const cols = Array.from({ length: width }, (_, i) =>
    `<col min="${i + 1}" max="${i + 1}" width="22" customWidth="1"${textColumns.has(i) ? ' style="1"' : ''}/>`,
  ).join('');

  const sheetRows = rows.map((row, r) => {
    const cells = row.map((value, c) => {
      const ref = `${columnLetters(c)}${r + 1}`;
      const isHeader = r === 0;
      const isText = textColumns.has(c);
      const style = isHeader ? (isText ? 3 : 2) : isText ? 1 : 0;
      if (!isHeader && !isText && value !== '' && /^-?\d+(\.\d+)?$/.test(value)) {
        return `<c r="${ref}"${style ? ` s="${style}"` : ''}><v>${value}</v></c>`;
      }
      if (value === '') return style ? `<c r="${ref}" s="${style}"/>` : '';
      return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    }).join('');
    return `<row r="${r + 1}">${cells}</row>`;
  }).join('');

  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols}</cols>
<sheetData>${sheetRows}</sheetData>
</worksheet>`;

  const sheetName = escapeXml(options.sheetName ?? 'Import');
  const files = [
    {
      name: '[Content_Types].xml',
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
    },
    {
      name: '_rels/.rels',
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    { name: 'xl/styles.xml', xml: styles },
    { name: 'xl/worksheets/sheet1.xml', xml: sheet },
  ];

  const zip = zipStore(files.map((f) => ({ name: f.name, data: enc.encode(f.xml) })));
  return new Blob([zip], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const byLocalName = (root: Document | Element, name: string): Element[] =>
  Array.from(root.getElementsByTagNameNS('*', name));

const textOf = (el: Element | undefined): string =>
  el ? byLocalName(el, 't').filter((t) => t.parentElement?.localName !== 'rPh').map((t) => t.textContent ?? '').join('') : '';

/** Built-in number formats that render as a date and/or time. */
const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

/** Whether a custom number-format code is a date/time format. */
const isDateFormatCode = (code: string): boolean => {
  // Drop quoted literals, escapes and [colour]/[condition] sections — "[Red]"
  // or "\d" must not read as a date token. [h]/[mm] elapsed time is kept.
  const bare = code
    .replace(/"[^"]*"/g, '')
    .replace(/\\./g, '')
    .replace(/\[(?![hms]+\])[^\]]*\]/gi, '');
  return /[dmyhs]/i.test(bare) && !/^general$/i.test(bare.trim());
};

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * An Excel date serial as merchant wall-clock text: "YYYY-MM-DD HH:MM", or
 * "YYYY-MM-DD" when there is no time part. The same shape the import's own
 * date columns are documented in. Serials carry no timezone, so this is read
 * in UTC to avoid shifting the wall time.
 */
const serialToText = (serial: number, date1904: boolean): string => {
  const epoch = Date.UTC(1899, 11, 30) + (date1904 ? 1462 * 86_400_000 : 0);
  const d = new Date(epoch + Math.round(serial * 86_400) * 1000);
  const date = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  const hasTime = Math.abs(serial - Math.trunc(serial)) > 1e-9;
  return hasTime ? `${date} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}` : date;
};

/** A plain number string for a numeric cell — full digits, never "8.8E+12". */
const numericText = (v: string): string => {
  if (!/e/i.test(v)) return v;
  const n = Number(v);
  return Number.isFinite(n) && Number.isInteger(n) && Math.abs(n) < 1e21 ? n.toFixed(0) : v;
};

/** The first sheet of an .xlsx file as rows of cell text. */
export async function readXlsx(buffer: ArrayBuffer): Promise<string[][]> {
  const entries = await unzip(buffer);
  const decoder = new TextDecoder();
  const parser = new DOMParser();
  const xml = (path: string): Document | null => {
    const data = entries.get(path);
    return data ? parser.parseFromString(decoder.decode(data), 'application/xml') : null;
  };

  // First sheet, resolved through the workbook relationships.
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const workbook = xml('xl/workbook.xml');
  const rels = xml('xl/_rels/workbook.xml.rels');
  const firstSheet = workbook ? byLocalName(workbook, 'sheet')[0] : undefined;
  const relId = firstSheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')
    ?? firstSheet?.getAttribute('r:id');
  if (rels && relId) {
    const target = byLocalName(rels, 'Relationship').find((r) => r.getAttribute('Id') === relId)?.getAttribute('Target');
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  }

  const sheet = xml(sheetPath);
  if (!sheet) throw new Error('This workbook has no readable sheet.');

  const shared = (() => {
    const doc = xml('xl/sharedStrings.xml');
    return doc ? byLocalName(doc, 'si').map((si) => textOf(si)) : [];
  })();

  // Which cell styles are dates. A real Excel date is a number with a date
  // format; without this it would arrive as a serial like 46223.6041666667.
  const date1904 = workbook ? ['1', 'true'].includes(byLocalName(workbook, 'workbookPr')[0]?.getAttribute('date1904') ?? '') : false;
  const dateStyles = (() => {
    const doc = xml('xl/styles.xml');
    if (!doc) return new Set<number>();
    const custom = new Map<number, string>();
    byLocalName(doc, 'numFmt').forEach((f) => custom.set(Number(f.getAttribute('numFmtId')), f.getAttribute('formatCode') ?? ''));
    const cellXfs = byLocalName(doc, 'cellXfs')[0];
    const out = new Set<number>();
    if (cellXfs) {
      byLocalName(cellXfs, 'xf').forEach((xf, index) => {
        const id = Number(xf.getAttribute('numFmtId') ?? 0);
        const code = custom.get(id);
        if (code !== undefined ? isDateFormatCode(code) : BUILTIN_DATE_FORMATS.has(id)) out.add(index);
      });
    }
    return out;
  })();

  const rows: string[][] = [];
  byLocalName(sheet, 'row').forEach((rowEl, rowPos) => {
    const rowNumber = Number(rowEl.getAttribute('r')) || rowPos + 1;
    const row: string[] = [];
    byLocalName(rowEl, 'c').forEach((cell, cellPos) => {
      const ref = cell.getAttribute('r');
      const col = ref ? columnIndex(ref) : cellPos;
      const type = cell.getAttribute('t');
      const v = byLocalName(cell, 'v')[0]?.textContent ?? '';
      let value: string;
      if (type === 's') value = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') value = textOf(byLocalName(cell, 'is')[0]);
      else if (type === 'b') value = v === '1' ? 'TRUE' : 'FALSE';
      else if (type === 'str' || type === 'e' || type === 'd') value = v;
      else if (v !== '' && dateStyles.has(Number(cell.getAttribute('s') ?? 0)) && Number.isFinite(Number(v))) {
        value = serialToText(Number(v), date1904);
      } else value = numericText(v);
      row[col] = value;
    });
    rows[rowNumber - 1] = Array.from(row, (c) => c ?? '');
  });
  return Array.from(rows, (r) => r ?? []);
}
