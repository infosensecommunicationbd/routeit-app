# Bulk import

> Module: `dashboard` · Source: [views/dashboard/deliveries/BulkImportView.tsx](../../../views/dashboard/deliveries/BulkImportView.tsx) · Route: `/dashboard/deliveries/bulk-import` · Documented from current code

## Route(s)
- `/dashboard/deliveries/bulk-import` — merchant dashboard (apex `routeit.live` or tenant subdomain). Registered in [App.tsx](../../../App.tsx) inside the `ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']}` block, wrapped in a `RouteErrorBoundary`. Unlike the other `/dashboard/*` routes it sits **outside** `DashboardLayout` — the view renders as a full-screen `fixed inset-0` overlay with its own back button, not inside the dashboard chrome. It is reached from the "+ Add" dropdown on [AdvancedDeliveryView.tsx](../../../views/dashboard/deliveries/AdvancedDeliveryView.tsx) (`navigate('/dashboard/deliveries/bulk-import')`).

## Purpose
Lets a merchant bulk-create orders by uploading a single CSV or Excel (.xlsx) file. The user drags/drops or picks a file, sees a one-row preview, picks service/order/vehicle defaults, and confirms. Each parsed row is mapped to the same `CreateOrderPayload` the manual Add Order wizard uses and POSTed in one batch to the backend's all-or-nothing bulk endpoint.

The import is **strictly all-or-nothing**: the backend creates every row inside a single transaction, so one bad row rolls the whole batch back. On success the user returns to the orders list; on failure they stay on the page and a per-row result table explains what to fix.

## Layout & on-screen sections
Full-screen (`fixed inset-0 z-50 bg-gray-50`), two-pane below a header:

1. **`HeaderBar`** (top) — back chevron (`navigate(-1)`), title "Bulk import", and a "Download sample file" button that downloads the Excel template (the same file as "Download template" below).
2. **Left pane — `ImportHistoryList`** (fixed `400px`) — a "New" button plus a scrollable list of import records. Each row shows a file icon, filename, date, and a colored status label (Finished / Processing / Draft / Failed). The currently-selected draft row is highlighted in brand blue; finished selections get a light-blue background.
3. **Right pane** — switches on whether a file is staged:
   - **No file:** the shared `CsvDropzone` — dashed drag-and-drop area, "Drop your CSV or Excel file here, or browse", "CSV or Excel (.xlsx) files", an "Import file" button that opens the file picker, and a "Download template" button. The template is an Excel workbook whose phone, schedule and reference columns are pre-formatted as Text, so Excel keeps phone numbers exactly as typed (a CSV template cannot do this — Excel turns long numbers into values like 8.80E+12 and drops the leading +). Fill it in and upload the .xlsx directly; no "Save as CSV" step is needed.
   - **File staged:** preview panel (`p-6`) containing `PreviewOptionsBar` (heading + Remove / Confirm import buttons), `ServiceOrderOptions` (the dropdowns), then either the `ImportingOverlay` (while submitting) or the `DataPreviewTable` (first CSV row as a key/value table), and — after a failed/partial import — the `RowResultsTable`.
4. **`ToastBanner`** (bottom-right, `z-[60]`) — transient message, auto-dismisses after 4s.

## Components used
All children live in [views/dashboard/deliveries/bulkImport/components/](../../../views/dashboard/deliveries/bulkImport/components):
- [HeaderBar.tsx](../../../views/dashboard/deliveries/bulkImport/components/HeaderBar.tsx) — top bar, back + sample-CSV.
- [ImportHistoryList.tsx](../../../views/dashboard/deliveries/bulkImport/components/ImportHistoryList.tsx) — left record list + New button.
- The shared [CsvDropzone.tsx](../../../components/common/CsvDropzone.tsx) — drag/drop + file picker + "Download template" (shown when no file staged; replaced the old local `DropZone`).
- [PreviewOptionsBar.tsx](../../../views/dashboard/deliveries/bulkImport/components/PreviewOptionsBar.tsx) — Remove / Confirm import actions; the Confirm button shows a spinner + "Importing…" while submitting.
- [ServiceOrderOptions.tsx](../../../views/dashboard/deliveries/bulkImport/components/ServiceOrderOptions.tsx) — service type, order type, weight unit, round-trip, vehicle-type selects.
- [DataPreviewTable.tsx](../../../views/dashboard/deliveries/bulkImport/components/DataPreviewTable.tsx) — renders the first parsed row as a header/value table.
- [RowResultsTable.tsx](../../../views/dashboard/deliveries/bulkImport/components/RowResultsTable.tsx) — per-row Created/Rejected outcome table with a Dismiss button.
- [ImportingOverlay.tsx](../../../views/dashboard/deliveries/bulkImport/components/ImportingOverlay.tsx) — wraps the shared `InlineLoader` with an "Importing N rows…" message.
- [ToastBanner.tsx](../../../views/dashboard/deliveries/bulkImport/components/ToastBanner.tsx) — bottom-right toast.

Shared component: [InlineLoader](../../../components/common/InlineLoader.tsx) (via `ImportingOverlay`). The page does **not** use `DataTable`, `MapContainer`, or `EmptyState` — both tables are bespoke `<table className="routeit-table">` markup.

## Data & API
Service consumed: [services/orders.ts](../../../services/orders.ts).
- **`POST /platform/merchant/orders/bulk`** — via `bulkImportOrders(rows: CreateOrderPayload[])`. Body is `{ rows, tenant_id }` with `Authorization: Bearer <token>` + `X-Tenant-Domain` headers. Unlike the other order helpers, this one parses the envelope manually (not `authorizedPost`) so it can keep the structured `rejected[]` payload on a `!success` response. Returns `BulkImportResponse` (`{ success, message, data: { created, rejected, summary }, retry_after? }`).
  - **201** → `success: true`, all rows landed.
  - **422 (validation)** → `success: false`, nothing persisted, `data.rejected[]` carries `{ index, reason, errors }` per row.
  - **422 (transaction)** → a single `index: -1` rejection meaning a downstream failure rolled the whole batch back.
  - **402** → the batch would exceed the plan's monthly order cap (block enforcement only); nothing persisted.
  - **409** → another import is already running for this tenant (per-tenant lock).
  - **429** → `success: false`, `retry_after` in seconds (max 5 successful imports / minute / tenant — failed batches don't count).
  - The request uses a 5-minute client timeout (`timeoutMs: 300_000`); the server raises its time limit to match, because each row runs the full create pipeline.
- On a successful import the view does `navigate('/dashboard/orders')` after a 400ms delay (no API call from this page to refetch).

No polling. Parsing is fully client-side: `readImportFile` ([utils/importFile.ts](../../../utils/importFile.ts)) reads CSV as text or `.xlsx` via the dependency-free reader in [utils/xlsx.ts](../../../utils/xlsx.ts), then `parseCsv` (blank and comma-only lines skipped). Phones go through `normalizeImportedPhone` ([utils/importPhone.ts](../../../utils/importPhone.ts)) with the merchant's dial code. The page is **live against the real backend** for submission, but the left-pane import history (`records`) is seeded from **mock data** — see Notes.

## State & interactions
Local `useState` in `BulkImportView`:
- `records` (`ImportRecord[]`) — seeded from `mockRecords`; a new `draft-<ts>` record is prepended on file load and flipped to `finished` (with `.csv` → `.record` filename) on a successful import.
- `selectedRecord`, `uploadedFile` (`{ name, data: CsvPreviewRow[] }`), `isDragging`.
- Preview defaults: `serviceType` (default `e_commerce`), `orderType`, `vehicleType`, `weightUnit` (default `kg`). Only `serviceType` and `orderType` actually feed the payload mapping; `vehicleType`, `weightUnit`, and the "Round trip" button are UI-only at present.
- `isSubmitting`, `rowResults` (`RowResult[] | null`), `toast` (auto-cleared after 4s via `useEffect`).

Key interactions:
- **File select / drop** → `processFile` rejects anything but `.csv` / `.xlsx` (toast "Upload a CSV or Excel (.xlsx) file."), else `readImportFile` + `parseCsv` + stage as a draft record.
- **Remove** → clears the staged file and its draft record.
- **New** → clears selection + staged file to return to the drop zone.
- **Confirm import** (`handleUpload`) — two stages:
  1. **Client-side validation:** each row → `mapRowToPayload`. Rows missing `customer_name`, or whose phone cannot be read (e.g. Excel's 8.80E+12), become immediate `rejected` `RowResult`s; survivors are collected with a `sourceIndex` + display `label`. If no survivors, it stops and shows the rejection table.
  2. **Network:** POST survivors. On `success` → toast "N orders imported." + navigate. On 429 → toast with `retry_after`. On 422 → build a combined `RowResult[]` (client rejections + server rejections + survivors marked "Not imported - batch rolled back due to other failures"), sorted by source-row index, and render `RowResultsTable`.

There is no edit-mode (amber) flow, view-mode toggle, or deep-link param on this page.

## Dialogs & modals
None. This page launches no dialogs or modals. The only overlay-like surfaces are the in-panel `ImportingOverlay` (spinner card while submitting), the inline `RowResultsTable` (results card), and the `ToastBanner` (transient). It is itself a full-screen overlay (`fixed inset-0`) rather than a modal.

## Empty, loading & error states
- **No file staged:** the right pane shows the shared `CsvDropzone` empty/idle state.
- **Empty / malformed CSV:** `parseCsv` returns `[]` for files with fewer than 2 lines; `DataPreviewTable` then shows "No preview data available. The CSV file may be empty."
- **Submitting:** `DataPreviewTable` is hidden and `ImportingOverlay` (InlineLoader, "Importing N rows…") renders; Remove + Confirm buttons disable.
- **No valid rows:** toast "No valid rows to import. Check the result table for details." + the rejection table.
- **Validation / transaction failure (422):** the `RowResultsTable` lists each row as Created (green check) or Rejected (red X) with the backend `reason`; header summarises "N rejected · N created"; batch-level rollback shows as a single "Entire batch" row with index "-".
- **Phone number damaged by Excel:** that row is rejected with "Phone "8.80E+12" was shortened by Excel. Format the phone column as text, re-enter the number, and import again." Phones missing their leading + (or a leading 0) are repaired automatically using the business's country code.
- **Import already running:** "An import is already running for this business. Wait for it to finish, then refresh the orders list."
- **Rate limited:** toast "Too many bulk imports. Try again in Ns." Only imports that succeeded count toward the limit.
- **Other errors:** the caught `Error.message` (or "Bulk import failed") is shown as a toast.

## File map
```
views/dashboard/deliveries/
  BulkImportView.tsx          # page (full-screen, orchestrates everything)
  bulkImport/
    types.ts                  # ImportRecord, CsvPreviewRow, RowResult, UploadedFile
    constants.ts              # mockRecords (seed import history)
    helpers.ts                # pick, parseNumber, parseCsv, mapRowToPayload, statusColor, statusLabel
    components/
      HeaderBar.tsx
      ImportHistoryList.tsx
      # (drop zone: the shared components/common/CsvDropzone.tsx)
      PreviewOptionsBar.tsx
      ServiceOrderOptions.tsx
      DataPreviewTable.tsx
      RowResultsTable.tsx
      ImportingOverlay.tsx
      ToastBanner.tsx
```

## Notes
- **Mock import history.** The left-pane `records` list is seeded from `mockRecords` in [constants.ts](../../../views/dashboard/deliveries/bulkImport/constants.ts) (12 hard-coded `orders-*.record` rows). There is no fetch of real past imports — only the in-session draft → finished transition is real. TODO(api): back this list with a real "import jobs" endpoint.
- **CSV header aliases.** `mapRowToPayload` ([helpers.ts](../../../views/dashboard/deliveries/bulkImport/helpers.ts)) accepts multiple header spellings per field (Toast-style, Shopify-style, and Routeit's own sample) via `pick(...)` — e.g. customer name from `Customer Name` / `customer_name` / `Name`. Only `customer_name` is strictly required client-side. The backend additionally requires `delivery_type`, `payment_method`, and at least one item, so the mapper always synthesizes a single "Imported order" placeholder line (priced at the COD amount, or 0) and stamps `order_origin: 'bulk_import'`.
- **UI-only controls.** `vehicleType`, `weightUnit`, and the "Round trip" button are rendered but not yet sent in the payload.
- **Diverges from ProgressReportView copy.** [ProgressReportView.tsx](../../../views/landing/ProgressReportView.tsx) describes this as "fully wired" — accurate for the submit path and per-row results, but the import-history panel remains mock-backed.
