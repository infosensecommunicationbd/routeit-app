import type { ImportRecord } from './types';

// No bulk-import history API exists yet, so the list starts empty rather than
// shipping fabricated `.record` rows. Records the user creates during the
// session (draft → finished) populate this via local state in BulkImportView.
export const initialRecords: ImportRecord[] = [];

/**
 * Canonical bulk-order import template — the single source of truth for both
 * the shared `CsvDropzone` "Download template" button AND the header
 * "Download sample file" button (`downloadSampleCsv` re-uses this string). The
 * header names match every alias `mapRowToPayload` recognises.
 *
 * The "Scheduled at" column is optional: leave it blank for an on-demand order,
 * or set a merchant-local wall-clock time ("YYYY-MM-DD HH:MM") to hold the
 * order for the `scheduled:release` cron to dispatch near the slot. The address
 * cells are quoted because they contain a comma.
 */
export const BULK_ORDERS_TEMPLATE_CSV =
  'Customer Name,Customer Phone,Customer Email,Customer Address,Payment Method,Delivery Type,Scheduled at,COD Amount,Weight,Notes,Ref ID\n' +
  'Maria Garcia,+15550142000,maria@example.com,"120 Main St, San Diego",cash,standard,,24.50,1.2,Leave at front desk,EXT-1001\n' +
  'Marcus Thorne,+15550188000,marcus@example.com,"88 Little Italy Ave, New York",card,express,2026-07-20 14:30,0,0.6,Ring the bell,EXT-1002\n';
