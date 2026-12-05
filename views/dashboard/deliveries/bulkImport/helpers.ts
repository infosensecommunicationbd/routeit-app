import type { CreateOrderPayload } from '../../../../services/orders';
import type { CsvPreviewRow } from './types';
import { csvDataLines, parseCsvLine } from '../../../../utils/csv';
import { wallTimeToUtcIso, getMerchantTimezone } from '../../../../utils/date';
import { BULK_ORDERS_TEMPLATE_CSV } from './constants';
import { normalizeImportedPhone } from '../../../../utils/importPhone';
import { downloadImportTemplate } from '../../../../utils/importFile';

/** Look up a value in a CSV row using any of the candidate header names. */
export const pick = (row: CsvPreviewRow, ...keys: string[]): string => {
  for (const key of keys) {
    if (row[key] !== undefined && String(row[key]).trim() !== '') return String(row[key]).trim();
  }
  return '';
};

/** Every header spelling the importer reads, per field. The single source for
 *  both `mapRowToPayload` and the "Ignored columns" notice, so a header is only
 *  reported as ignored when no field would read it. */
export const COLUMN_ALIASES = {
  customerName: ['Customer Name', 'customer_name', 'Name'],
  phone: ['Phone', 'customer_phone', 'Customer Phone'],
  email: ['Email', 'customer_email', 'Customer Email'],
  address: ['Customer Address', 'customer_address', 'Address', 'Dropoff Address', 'dropoff_address', 'Dropoff'],
  deliveryType: ['Delivery Type', 'delivery_type', 'Service'],
  paymentMethod: ['Payment Method', 'payment_method'],
  notes: ['Notes', 'notes'],
  refId: ['Ref ID', 'Reference', 'ref_id', 'External ID'],
  codAmount: ['COD Amount', 'cod_amount'],
  weight: ['Weight', 'Weight (kg)', 'weight_kg'],
  scheduledAt: ['Scheduled at', 'Scheduled At', 'scheduled_at'],
} as const;

const KNOWN_HEADERS = new Set<string>(Object.values(COLUMN_ALIASES).flat());

/** Headers in the file that the importer does not map to any field. Blank
 *  headers (a trailing comma) are not reported. */
export const findIgnoredColumns = (rows: CsvPreviewRow[]): string[] => {
  if (rows.length === 0) return [];
  return Object.keys(rows[0]).filter((h) => h.trim() !== '' && !KNOWN_HEADERS.has(h));
};

/** The plain-words notice shown before the import runs, or '' when every
 *  column is used. */
export const ignoredColumnsNotice = (rows: CsvPreviewRow[]): string => {
  const ignored = findIgnoredColumns(rows);
  return ignored.length > 0 ? `Ignored columns: ${ignored.join(', ')}` : '';
};

export const parseNumber =(value: string): number | undefined => {
  if (!value) return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Parse a CSV "Scheduled at" cell — a merchant wall-clock time such as
 * "2026-07-20 14:30" or "2026-07-20T14:30" (an optional trailing ":SS" is
 * ignored) — into the UTC ISO instant the backend's scheduled-order
 * hold/release contract expects. The wall time is interpreted in the
 * merchant's configured timezone via the shared `wallTimeToUtcIso` helper —
 * the same conversion the manual Add Order wizard uses — so a bulk-imported
 * schedule lands at the same instant a typed one would.
 *
 * Returns undefined for an empty or unparseable cell. mapRowToPayload turns a
 * non-empty unparseable cell into a client-side rejection of that one row
 * (the other rows still go to the server) instead of dispatching it now.
 * Excel date cells in an .xlsx upload already arrive as "YYYY-MM-DD HH:MM".
 */
const parseScheduledAtCell = (raw: string): string | undefined => {
  if (!raw) return undefined;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}:\d{2})(?::\d{2})?$/.exec(raw.trim());
  if (!m) return undefined;
  return wallTimeToUtcIso(m[1], m[2], getMerchantTimezone()) || undefined;
};

/**
 * Parse a CSV document into preview rows keyed by their ORIGINAL header text
 * (so `pick()` can match aliases like "Customer Name"). Tokenizing goes through
 * the shared quote-aware `parseCsvLine` so a field containing a comma — e.g. an
 * address like "120 Main St, San Diego" — is never split into two columns.
 */
export const parseCsv = (text: string): CsvPreviewRow[] => {
  // Blank and delimiter-only (",,,,") lines are not records.
  const lines = csvDataLines(text);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map(line => {
    const values = parseCsvLine(line);
    const row: CsvPreviewRow = {};
    headers.forEach((h, i) => { row[h] = values[i] || ''; });
    return row;
  });
};

/**
 * Map a CSV row to the backend's `CreateOrderPayload` shape. Returns
 * either a usable payload or a client-side rejection reason so the
 * caller can submit the survivors as one batch + still tell the user
 * which rows we filtered out before the network call.
 *
 * Recognised headers (case-sensitive — they have to match what
 * `parseCsv` produced from the header row). Multiple aliases supported
 * so a Toast-style export, a Shopify-style export, and our own sample
 * CSV all import cleanly:
 * - Customer name: `Customer Name`, `customer_name`, `Name`
 * - Phone:        `Phone`, `customer_phone`, `Customer Phone`
 * - Email:        `Email`, `customer_email`, `Customer Email`
 * - Address:      `Customer Address`, `customer_address`, `Address`,
 *                 `Dropoff Address`, `dropoff_address`
 * - Payment:      `Payment Method`, `payment_method`
 * - Delivery type: `Delivery Type`, `delivery_type`, `Service`
 * - Notes:        `Notes`, `notes`
 * - Ref ID:       `Ref ID`, `Reference`, `ref_id`, `External ID`
 * - COD amount:   `COD Amount`, `cod_amount`
 * - Weight (kg):  `Weight`, `Weight (kg)`, `weight_kg`
 * - Scheduled at: `Scheduled at`, `Scheduled At`, `scheduled_at`
 *
 * Required for the backend: `customer_name`, `delivery_type`,
 * `payment_method`, and at least one item (we synthesize a single
 * placeholder line so an address-only CSV still validates — same shape
 * the manual Add Order flow falls back to when the merchant doesn't
 * itemise).
 */
export const mapRowToPayload = (
  row: CsvPreviewRow,
  defaults: { serviceType: string; orderType: string; vehicleType?: string; weightUnit?: string; dialCode?: string | null },
): { ok: true; payload: CreateOrderPayload } | { ok: false; reason: string } => {
  // Every problem of the row is collected (not just the first) and reported in
  // plain words, so the merchant fixes the line once.
  const problems: string[] = [];

  const customerName = pick(row, ...COLUMN_ALIASES.customerName);
  if (!customerName) problems.push('Customer name is missing');

  // E.164 for the API, rebuilt when a spreadsheet dropped the "+". A cell
  // Excel shortened to 8.80E+12 is rejected with the fix rather than
  // silently imported without a phone.
  const phone = normalizeImportedPhone(pick(row, ...COLUMN_ALIASES.phone), defaults.dialCode);
  if (phone.error) problems.push(phone.error);

  const address = pick(row, ...COLUMN_ALIASES.address);
  // The API refuses a delivery with nowhere to go; say so before sending.
  if (!address) problems.push('Delivery address is missing');

  // Default to the merchant-selected service type when the row doesn't
  // carry one; fall back to `standard` so the backend's per-type fee
  // resolver has something to hash against.
  const deliveryType = pick(row, ...COLUMN_ALIASES.deliveryType)
    || defaults.serviceType
    || 'standard';

  const paymentMethodRaw = pick(row, ...COLUMN_ALIASES.paymentMethod).toLowerCase();
  const paymentMethod = (['cash', 'card', 'online', 'other'].includes(paymentMethodRaw)
    ? paymentMethodRaw
    : 'cash') as CreateOrderPayload['payment_method'];

  const codAmount = parseNumber(pick(row, ...COLUMN_ALIASES.codAmount));
  // Parse the raw weight, then convert to kilograms when the merchant
  // selected pounds in the preview header (the backend's package-size
  // strategy is keyed on kg). `lb` rows without the unit toggle stay as-is.
  const weightRaw = parseNumber(pick(row, ...COLUMN_ALIASES.weight));
  const weightKg = weightRaw !== undefined && defaults.weightUnit === 'lb'
    ? Math.round(weightRaw * 0.453592 * 1000) / 1000
    : weightRaw;

  // A per-row "Scheduled at" cell schedules the order: the backend holds it at
  // creation and the `scheduled:release` cron dispatches it a short lead before
  // the slot — the same contract the Add Order wizard uses. The "On demand"
  // order-type toggle is an explicit kill switch that forces every row on-demand
  // regardless of the column; any other toggle state (Scheduled / unset) honours
  // the per-row cell. Undefined ⇒ dispatched immediately, as before.
  const scheduledCell = pick(row, ...COLUMN_ALIASES.scheduledAt);
  const scheduledAt = defaults.orderType === 'on_demand'
    ? undefined
    : parseScheduledAtCell(scheduledCell);
  // A filled-in cell that cannot be read must not quietly become "dispatch
  // now" — the merchant meant a later slot.
  if (defaults.orderType !== 'on_demand' && scheduledCell && !scheduledAt) {
    problems.push(`Scheduled at "${scheduledCell}" is not a date and time like 2026-07-20 14:30`);
  }

  if (problems.length > 0) {
    return { ok: false, reason: problems.join('; ') };
  }

  // Backend requires at least one item line. CSVs from third-party
  // sources rarely carry per-item rows, so synthesise a single
  // placeholder using the order's COD amount (or 0) as the price.
  // Merchants who actually want itemised data can use the manual
  // Add Order wizard or a richer CSV column we add later.
  const items: CreateOrderPayload['items'] = [
    {
      name: 'Imported order',
      quantity: 1,
      price: codAmount ?? 0,
    },
  ];

  const payload: CreateOrderPayload = {
    customer_name: customerName,
    customer_email: pick(row, ...COLUMN_ALIASES.email) || undefined,
    customer_phone: phone.phone,
    customer_address: address || undefined,
    payment_method: paymentMethod,
    delivery_type: deliveryType,
    notes: pick(row, ...COLUMN_ALIASES.notes) || undefined,
    items,
    ref_id: pick(row, ...COLUMN_ALIASES.refId) || undefined,
    cod_amount: codAmount,
    weight_kg: weightKg,
    // Vehicle picked in the preview header threads through as the dispatch
    // hint so auto-assignment can prefer a matching vehicle. Omitted when
    // the merchant left it on "Please select".
    vehicle_preference: defaults.vehicleType || undefined,
    order_origin: 'bulk_import',
    // UTC ISO scheduled instant, or undefined for an on-demand row. When set,
    // the backend holds the order and the scheduled:release cron dispatches it.
    scheduled_at: scheduledAt,
  };

  return { ok: true, payload };
};

/**
 * Download the sample import file shown by the header button. Built from the
 * same `BULK_ORDERS_TEMPLATE_CSV` the shared `CsvDropzone` "Download template"
 * button uses, so both hand the merchant an identical .xlsx — phone, schedule
 * and reference columns formatted as Text so Excel cannot reformat them.
 */
export const downloadSampleCsv = (): void => {
  downloadImportTemplate(BULK_ORDERS_TEMPLATE_CSV, 'routeit-bulk-import-sample.xlsx');
};

export const statusColor = (status: string): string => {
  switch (status) {
    case 'finished': return 'text-emerald-500';
    case 'processing': return 'text-blue-500';
    case 'draft': return 'text-amber-500';
    case 'failed': return 'text-red-500';
    default: return 'text-gray-500';
  }
};

export const statusLabel = (status: string): string => {
  switch (status) {
    case 'finished': return 'Finished';
    case 'processing': return 'Processing';
    case 'draft': return 'Draft';
    case 'failed': return 'Failed';
    default: return status;
  }
};
