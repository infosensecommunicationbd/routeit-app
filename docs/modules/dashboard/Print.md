# Print (labels & invoices)

> Module: `dashboard` · Source: [views/dashboard/scanner/ScannerView.tsx](../../../views/dashboard/scanner/ScannerView.tsx) · Route `/dashboard/print` (legacy `/dashboard/labels` redirects here) · Documented from current code

## Route(s)
- `/dashboard/print` — tenant dashboard (merchant subdomain), nested under the authenticated `/dashboard` layout in [App.tsx](../../../App.tsx). Rendered as `<ScannerView />`.
- `/dashboard/labels` — legacy path; renders `<Navigate to="/dashboard/print" replace />` (App.tsx). The sidebar nav item ([DashboardLayout.tsx](../../../views/dashboard/layout/DashboardLayout.tsx)) points at `/dashboard/print` with the label "Print", while the command-palette catalog in [views/dashboard/layout/constants.ts](../../../views/dashboard/layout/constants.ts) still lists the old `/dashboard/labels` "Labels" entry.

## Purpose
The Print workspace is where a merchant generates and reprints the two printable artifacts Routeit produces for a delivery: **shipping labels** (with QR + barcode) and **invoices**. Labels are created automatically as orders are placed and also on demand; invoices are always created on demand from an order or from a manual entry. The page also exposes a read-only **scan log** for diagnosing package scans.

`ScannerView` itself is a thin tab shell — it holds no list data. Each tab is a self-contained feature component that talks to its own service. The folder is still named `scanner/` (and the legacy route was `/dashboard/labels`); the current product surface is "Print".

## Layout & on-screen sections
Top-to-bottom:

1. **Tab bar** — a single white pill-group with five tabs: `Labels`, `Invoices`, `Create label`, `Create invoice`, `Scan log`. The active tab is filled `#2548AB`. Default tab is `labels`.
2. **Active tab content** (only one renders at a time):
   - `labels` → `<LabelGenerator />` — a `DataTable` of every label for the tenant.
   - `invoices` → `<InvoiceGenerator />` — a `DataTable` of every invoice.
   - `create` → `<CreateLabel />` — form + optional live label preview.
   - `create-invoice` → `<CreateInvoice />` — form + optional live invoice preview.
   - `log` → `<ScanLog />` — scan-history list.

There are no stats cards, no map, and no global page header beyond the tab bar.

### Labels / Invoices tabs (generators)
Each generator renders: an error banner, a transient action-message toast, the shared `PrintBulkActionsBar` (visible only when rows are selected), then a `DataTable`. The table toolbar carries a search box, a column toggle, a CSV export, a filter-toggle button (active view) or a "Back to active" button (trash view), and a kebab menu holding the Trash toggle. The Labels grid columns are Order, Customer, Status, Print, Total, Items, Delivery address, Type, Payment, Priority, and a hidden Pickup column ([buildLabelColumns.tsx](../../../views/dashboard/scanner/components/labelGenerator/components/buildLabelColumns.tsx)). Per-row actions are Print + Delete (active) or Restore + Delete forever (trash).

### Create label / Create invoice tabs
Two-pane responsive grid. Left pane is a form card with a header (eye chip toggles the preview), a `ModeToggle` between **From order** (`existing`) and **Manual entry** (`manual`), the mode-specific fields, and a Print button that creates + prints in one action. Right pane is the live preview, rendered only when the eye chip is on (`lg:grid-cols-2`).

## Components used
Page shell — [ScannerView.tsx](../../../views/dashboard/scanner/ScannerView.tsx).

Tab feature components (under `components/`):
- [LabelGenerator.tsx](../../../views/dashboard/scanner/components/LabelGenerator.tsx)
- [InvoiceGenerator.tsx](../../../views/dashboard/scanner/components/InvoiceGenerator.tsx)
- [CreateLabel.tsx](../../../views/dashboard/scanner/components/CreateLabel.tsx)
- [CreateInvoice.tsx](../../../views/dashboard/scanner/components/CreateInvoice.tsx)
- [ScanLog.tsx](../../../views/dashboard/scanner/components/ScanLog.tsx)

Shared/cross-cutting:
- [PrintBulkActionsBar.tsx](../../../views/dashboard/scanner/components/PrintBulkActionsBar.tsx) — blue selection strip shared by both generators (`artifact: 'label' | 'invoice'`).
- [DataTable](../../../components/common/DataTable.tsx) — both generator grids (search, column toggle, CSV export, multi-select, client pagination 10/25/50).
- [FilterDropdown](../../../components/common/FilterDropdown.tsx) — `MultiSelectDropdown` + `ClearAllButton` used in the filter panels.
- [ConfirmDialog](../../../components/common/ConfirmDialog.tsx) — single-row delete confirm in `LabelGenerator`.
- [ShippingLabel.tsx](../../../views/dashboard/scanner/components/ShippingLabel.tsx) — barrel re-exporting `printShippingLabels`, `apiLabelToLabelData`, and the preview/modal surfaces from `shippingLabel/`.
- [Invoice.tsx](../../../views/dashboard/scanner/components/Invoice.tsx) — barrel re-exporting `printInvoices`, `apiInvoiceToInvoiceData`, the `<Invoice />` A4 preview, and formatter helpers from `invoice/`.
- `useMerchantBrand` ([services/merchantBrand.ts](../../../services/merchantBrand.ts)) — supplies merchant name/tagline/address/logo/currency used for both the printed artifacts and the Total column formatter.

## Data & API
This page is **live** (real API), not mock. Both generators fetch on mount and after mutations; there is **no polling** — refetches are user/action-driven.

Labels — [services/labels.ts](../../../services/labels.ts), base `/platform/merchant/labels`:
- `GET /platform/merchant/labels` (`fetchLabels`) — list + `counts {total, printed, not_printed}`; `LabelGenerator` requests `per_page=100, sort_by=created_at, sort_dir=desc, trash=active|only`, plus a second `per_page=1, trash=only` call to get the trash badge count.
- `GET /platform/merchant/labels/{id}` (`fetchLabel`) — re-fetch for canonical `qr_payload` after create.
- `POST /platform/merchant/labels/for-order/{orderId}` (`createLabelForOrder`).
- `POST /platform/merchant/labels/manual` (`createManualLabel`).
- `POST /platform/merchant/labels/{id}/mark-printed` (`markLabelPrinted`); `POST .../{id}/reset` (`resetLabelPrintStatus`).
- Bulk: `POST .../bulk-mark-printed`, `.../bulk-reset`, `.../bulk-delete`, `.../bulk-restore`, `.../bulk-force-delete`.
- Soft-delete: `DELETE .../{id}` (`deleteLabel`), `POST .../{id}/restore` (`restoreLabel`), `DELETE .../{id}/force` (`forceDeleteLabel`).

Invoices — [services/invoices.ts](../../../services/invoices.ts), base `/platform/merchant/invoices` (same shape as labels):
- `GET /platform/merchant/invoices` (`fetchInvoices`), `GET .../{id}` (`fetchInvoice`).
- `POST .../for-order/{orderId}` (`createInvoiceForOrder`, accepts optional ship-to override), `POST .../manual` (`createManualInvoice`).
- `POST .../{id}/mark-printed` (`markInvoicePrinted`), `POST .../{id}/reset`.
- Bulk: `.../bulk-mark-printed`, `.../bulk-reset`, `.../bulk-delete`, `.../bulk-restore`, `.../bulk-force-delete`.
- Soft-delete: `DELETE .../{id}`, `POST .../{id}/restore`, `DELETE .../{id}/force`.

Both create-tabs also call **orders** — [services/orders.ts](../../../services/orders.ts): `GET fetchOrders({per_page:100, sort_by:created_at, sort_dir:desc})` to populate the "From order" select, and `GET fetchOrder(id)` to pull the full record (fresh customer/items) when an order is chosen.

Every request goes through the shared `authorizedRequest` helper (Bearer token + `X-Tenant-Domain` header + `tenant_id` query/body), so the page is implicitly auth-guarded by the session.

**Printing is client-side.** `printShippingLabels` ([shippingLabel/printing.ts](../../../views/dashboard/scanner/components/shippingLabel/printing.ts)) and `printInvoices` ([invoice/printing.ts](../../../views/dashboard/scanner/components/invoice/printing.ts)) open a `window.open(...)` print window, write a self-contained HTML string (inline CSS, QR as a `qrcode` data URL, barcode as inline SVG), wait ~250ms for images to decode, then call `window.print()`. The print window is opened synchronously inside the click so pop-up blockers don't kill it; a blocked window throws "Print window was blocked…". The `mark-printed` API call runs only after the print window opens successfully.

## State & interactions
`ScannerView` state: just `activeTab` and `scanLogs` (read once from `localStorage`). No deep-linking to a tab — the tab always starts on `labels`.

**Generators (`LabelGenerator` / `InvoiceGenerator`)** hold list state, `selectedRows`, `filters`, `showFilters`, `trashView` (`'active' | 'only'`), `trashCount`, `apiCounts`, `actionMessage`, and `hasLoadedOnce`. Notable behaviors:
- **Filters are client-side** over the already-fetched page. Label filters: Print status, Status, Delivery type, Payment, Priority, and a Total min/max numeric range ([labelGenerator/types.ts](../../../views/dashboard/scanner/components/labelGenerator/types.ts) / [FilterPanel.tsx](../../../views/dashboard/scanner/components/labelGenerator/components/FilterPanel.tsx)). Invoice filters: Payment, Print status, Source, Total min/max ([invoiceGenerator/types.ts](../../../views/dashboard/scanner/components/invoiceGenerator/types.ts)).
- **Default "Not printed" filter** is auto-cleared once, on first load, if the tenant has zero printed artifacts — so a brand-new tenant doesn't see an empty list that looks filtered.
- **Trash toggle** lives in the table kebab (no dedicated `/trash` route). Switching to `only` refetches with `trash=only` and swaps row + bulk actions to Restore / Delete forever.
- **Action-message toast** auto-clears after 2s (labels) / 3s (invoices).
- **Optimistic updates** on single delete/restore/force-delete in `InvoiceGenerator` (rolls back on error).
- **Single print** prints one row then calls `mark-printed` and merges the returned row back into state (turns the Print pill green).

**Create tabs (`CreateLabel` / `CreateInvoice`)** hold `mode`, `selectedOrderId`, draft objects, `errors`, `isSubmitting`, `submitError`, and `showPreview`. Validation runs live (`useMemo`) to gate the Print button; the button both **creates and prints** in one action. Selecting an order auto-fills the draft from the order's customer/address (and re-fetches the full order for freshness). `CreateInvoice` adds a manual line-item editor (add/remove/update rows), a `shipToSameAsBill` toggle that reveals an override ship-to block, and a one-line total-in-words preview. Per the project's customer add-order invariant, the merchant-facing manual label/invoice forms intentionally **do** expose an editable `order_reference` field (external reference) — this is the merchant surface, not the customer wizard.

## Dialogs & modals
- **Bulk delete / delete-forever confirm** — rendered inside [PrintBulkActionsBar.tsx](../../../views/dashboard/scanner/components/PrintBulkActionsBar.tsx) as a fixed full-screen overlay (`confirmOpen: 'delete' | 'force'`). Confirms the destructive bulk action for the current selection.
- **Single-row delete confirm** — `LabelGenerator` uses the shared [ConfirmDialog](../../../components/common/ConfirmDialog.tsx) (`Delete label?` / `Permanently delete label?`). `InvoiceGenerator` uses a native `window.confirm` for single force-delete instead.
- **Change print status dropdown** — small popover inside the bulk bar with "Mark as printed" / "Mark as not printed".
- **Print window** — not a React modal: a separate browser print window opened by the print pipelines (see Data & API).

There is no separate label/invoice detail modal on this page; the on-screen previews live inside the Create tabs, and the printable artifact opens in the print window.

## Empty, loading & error states
- **Loading** — while fetching or before the first response, the `DataTable` shows `Loading labels...` / `Loading invoices...` via `noRowsMessage`.
- **Empty (no data yet)** — labels: `No labels yet. They appear here automatically as you create orders.`; invoices: `No invoices yet. Create one from the "Create invoice" tab.` (shown only when `apiCounts.total === 0` in the active view).
- **Empty (filtered out)** — `No labels match your current filters.` / `No invoices match your current filters.`
- **Load error** — an `ErrorBanner` at the top of the generator (message from the failed request); the list falls back to empty and `apiCounts` resets to zero.
- **Scan log empty** — `ScanLog` shows a centered "No scans yet / Scan a package to see activity here" placeholder when `logs.length === 0`.
- **Create-form errors** — inline field errors gate the Print button; a `submitError` banner appears if the create/print request throws.

## File map
```
views/dashboard/scanner/
  ScannerView.tsx           — tab shell (5 tabs), entry component
  types.ts                  — scan-log types, QR payload protocol (encode/parse), status maps
  components/
    LabelGenerator.tsx      — Labels tab (DataTable + filters + trash + bulk)
    InvoiceGenerator.tsx    — Invoices tab
    CreateLabel.tsx         — Create label tab (form + preview)
    CreateInvoice.tsx       — Create invoice tab (form + line items + ship-to + preview)
    ScanLog.tsx             — Scan log tab (read-only history list)
    PrintBulkActionsBar.tsx — shared selection bar + bulk-delete confirm overlay
    ShippingLabel.tsx       — barrel → shippingLabel/*
    Invoice.tsx             — barrel → invoice/*
    BarcodeUtils.tsx, inputSanitisers.ts, DeliveryConfirmation.tsx,
      PackageStatusPanel.tsx, PostDeliverySuccess.tsx, ScanArea.tsx  — legacy/scan-flow helpers
    labelGenerator/         — constants, types, helpers, useBulkLabelActions,
                              useRowLabelActions, components/ (FilterPanel, FilterToggleButton,
                              TrashToolbar, ErrorBanner, ActionMessage, buildLabelColumns, rowActions)
    invoiceGenerator/       — constants, types, helpers, useBulkInvoiceActions,
                              components/ (FilterPanel, FilterToggleButton, TrashToolbar,
                              ErrorBanner, ActionMessage, buildInvoiceColumns, rowActions, TrashToolbar)
    createLabel/            — constants, helpers, types, components/ (FormHeader, ModeToggle,
                              FromOrderForm, ManualLabelForm, PrintLabelButton, LabelPreviewPanel)
    createInvoice/          — constants, helpers, types, components/ (FormHeader, ModeToggle,
                              ExistingOrderSection, ManualEntrySection, ManualItemsEditor,
                              ShipToSection, PrintButton, PreviewPane)
    shippingLabel/          — barcode.ts, printing.ts, converters.ts, constants.ts, styles.ts,
                              types.ts, components/ (LabelPreview, ShippingLabelModal)
    invoice/                — printing.ts, converters.ts, formatters.ts, constants.ts, types.ts,
                              components/ (InvoiceHeader, InvoiceParties, InvoiceItemsTable,
                              InvoiceTotals, InvoiceTerms, InvoiceFooter)
```

## Notes
- **Naming drift**: source folder/route history calls this "scanner"/"labels"; the live product is "Print". `App.tsx` route is `print`, sidebar label is "Print", but `views/dashboard/layout/constants.ts` still has a stale `/dashboard/labels` "Labels" command-palette entry pointing at the redirect path. The `docs/WHATS_BUILT.md` mention of a `/dashboard/scanner` "Scanner button" is stale — there is no `/dashboard/scanner` route.
- **Scan log is read-only and local.** `ScanLog` only renders what was already persisted in `localStorage` under `routeit_scan_logs` (capped at 100, hydrated once on mount). There is no live scanning, camera, or API write on this page — the QR/scan-flow helpers (`ScanArea`, `PackageStatusPanel`, `DeliveryConfirmation`, etc.) and the QR protocol in `types.ts` exist in the folder but are not wired into the current tab shell. The driver/scanner capture flow lives elsewhere.
- **Printed artifacts are theme opt-outs.** The `<Invoice />` preview and the printed templates carry `data-no-sentence-case="true"`; per project conventions their text is intentionally not sentence-cased.
- **Snapshots vs live data.** Invoices store merchant + customer snapshots at creation, so reprinting an old invoice keeps its original details even if the order/brand later changes; labels re-fetch after creation to capture the canonical server-built `qr_payload`.
