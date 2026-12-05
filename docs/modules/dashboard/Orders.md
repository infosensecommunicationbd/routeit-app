# Orders

> Module: `dashboard` · Source: [views/dashboard/orders/OrdersView.tsx](../../../views/dashboard/orders/OrdersView.tsx) · Routes: `/dashboard/orders`, `/dashboard/orders/trash` · Documented from current code

## Route(s)
- `/dashboard/orders` — merchant dashboard (apex `routeit.live` or tenant subdomain `<merchant>.routeit.live`); rendered inside the authenticated dashboard layout (`App.tsx` registers `<Route path="orders" element={<OrdersView />} />`).
- `/dashboard/orders/trash` — same `OrdersView` component; trash view is URL-driven (`location.pathname.endsWith('/trash')` → `trashView = 'only'`). The sidebar keeps the "Orders" item active via prefix-match.
- Adjacent routes this page links out to (not rendered here): `/dashboard/orders/create-advanced` (Add order → `AdvancedCreateOrderView`), `/dashboard/orders/:id` (detail page → `OrderDetailPage`), `/dashboard/orders/:id/edit` (edit → `AdvancedCreateOrderView`).

## Purpose
The Orders page is the merchant operator's primary worklist for everything in the delivery pipeline. It lists the tenant's orders fetched live from the backend, scoped to the active branch, and lets the operator filter, search, switch table/card view, assign or reassign drivers, advance status, print labels/invoices, track an order on a live map, and archive/restore orders (orders are never permanently deleted). It also hosts a CSV import surface ("Import orders") for bulk order intake.

Row clicks and the View/Edit actions navigate away to the full-page order detail (`/dashboard/orders/:id`) and the create/edit wizard (`/dashboard/orders/:id/edit`); `OrdersView` itself no longer renders an inline order-detail modal.

## Layout & on-screen sections
Top to bottom (`OrdersView` render, lines 159–253):

1. **Error banners** (`OrdersErrorBanners`) — a red orders-load error banner and/or an amber "Driver list unavailable" banner with a Retry button.
2. **Toolbar** (`OrdersToolbar`) — "Add order" primary button (navigates to `/dashboard/orders/create-advanced`), a tab pill group ("All orders" with a count badge, "Import orders"), and a right-aligned table/card view-mode toggle (hidden on the batch tab).
3. **Body, depending on `activeTab`:**
   - `batch` → **`BatchImportTab`**: the shared [CsvDropzone](../../../components/common/CsvDropzone.tsx) drag-and-drop / browse uploader (CSV or Excel .xlsx) + "Download template" (an Excel workbook with the phone column formatted as Text) (the same component the Customers import modal uses), an optional `BatchValidationPreview` panel, and a `DataTable` of past batch imports. Parsing runs through the shared quote-aware parser [utils/csv](../../../utils/csv.ts) `parseCsvLine` — a field containing a comma (e.g. an address like `"123 Main St, Apt 4"`) no longer shifts every subsequent column, which the previous naive `split(',')` did.
   - `all` → **`OrdersTable`**: a `BulkActionsBar` (only when rows are selected), then a shared `DataTable` with toolbar controls — Filter toggle button (active-count badge), a `DateRangePicker`, a Clear-all button (when the filter panel is open), a kebab menu with an "Archived" item carrying the archived-order count badge, search box, column toggle, CSV export, and row actions. When `viewMode === 'cards'`, the table body is swapped for `OrderCardGrid` via the DataTable `bodyReplacement` prop. In the archived view the toolbar shows an "Archived" label + "Back to active" button instead of the Filter button.
4. **Modals** (`OrdersModals`) — track / reassign / cancel / failed-delivery dialogs, mounted but only visible when their backing state is set.
5. **Toast** (`OrdersToast`) — bottom-right transient confirmation, auto-dismisses after 3s.

## Components used
Page-local composition components (under `main/components/`):
- [OrdersToolbar](../../../views/dashboard/orders/main/components/OrdersToolbar.tsx) — tabs + view-mode toggle + Add order.
- [OrdersTable](../../../views/dashboard/orders/main/components/OrdersTable.tsx) — wraps the shared `DataTable`, wires columns, bulk bar, filters, card grid.
- [BatchImportTab](../../../views/dashboard/orders/main/components/BatchImportTab.tsx) — CSV import surface.
- [OrdersErrorBanners](../../../views/dashboard/orders/main/components/OrdersErrorBanners.tsx), [OrdersModals](../../../views/dashboard/orders/main/components/OrdersModals.tsx), [OrdersToast](../../../views/dashboard/orders/main/components/OrdersToast.tsx).

Order-list child components (under `components/` and `filters/`):
- [OrderColumns](../../../views/dashboard/orders/components/OrderColumns.tsx) — `getOrderColumns` (table) + `getBatchColumns` (batch table), including the per-row Track button + hover tooltip.
- [OrderCardGrid](../../../views/dashboard/orders/components/OrderCardGrid.tsx) — card view with per-card multi-select and kebab actions.
- [StatusBadge](../../../views/dashboard/orders/components/StatusBadge.tsx) (StatusBadge + PriorityBadge), [SourceBadge](../../../views/dashboard/orders/components/SourceBadge.tsx), [TagChips](../../../views/dashboard/orders/components/TagChips.tsx), [DateRangePicker](../../../views/dashboard/orders/components/DateRangePicker.tsx).
- [AdvancedFilters](../../../views/dashboard/orders/filters/AdvancedFilters.tsx), [BulkActionsBar](../../../views/dashboard/orders/filters/BulkActionsBar.tsx), [BatchValidationPreview](../../../views/dashboard/orders/filters/BatchValidationPreview.tsx).

Shared/common components:
- `DataTable` ([components/common/DataTable](../../../components/common/DataTable.tsx)) — list rendering, selection, pagination (page size 10, options 10/25/50/100), search, column toggle, CSV export.
- `DeliveryMap` + `TrackingHeader` ([components/common/DeliveryMap](../../../components/common/DeliveryMap.tsx), [components/common/TrackingHeader](../../../components/common/TrackingHeader.tsx)) — inside the Track modal.
- `ReassignDriverModal` ([components/common/ReassignDriverModal](../../../components/common/ReassignDriverModal.tsx)) — driver assign/reassign.
- `FilterButton` / `ClearAllButton` / `MultiSelectDropdown` ([components/common/FilterDropdown](../../../components/common/FilterDropdown.tsx)), `KebabMenu`, `ProfileAvatar`, `ActiveBranchProvider` ([components/common/ActiveBranchProvider](../../../components/common/ActiveBranchProvider.tsx)).

## Data & API
Service modules consumed: [services/orders.ts](../../../services/orders.ts), [services/drivers.ts](../../../services/drivers.ts), [services/labels.ts](../../../services/labels.ts), [services/merchantBrand.ts](../../../services/merchantBrand.ts). All order endpoints are live (real backend), envelope-wrapped, and tenant-scoped (`tenant_id` query param + `X-Tenant-Domain` header).

API base: `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`).

Endpoints hit from this page and its hooks/actions:
- `GET /platform/merchant/orders` — `fetchOrders` (list; params `per_page=100`, `sort_by=created_at`, `sort_dir=desc`, `trash=active|only`, `location_id`). A second `per_page=1, trash=only` call fetches the trashed count for the kebab badge.
- `PATCH /platform/merchant/orders/{id}/status` — `updateOrderStatus` (status change, driver assignment, cancel/fail with reason+notes).
- `DELETE /platform/merchant/orders/{id}` — `deleteOrder` (single soft-delete — the Archive action; orders are never permanently deleted).
- `POST /platform/merchant/orders/{id}/restore` — `restoreOrder`.
- `POST /platform/merchant/orders/bulk-delete` — `bulkDeleteOrders`.
- `POST /platform/merchant/orders/bulk-restore` — `bulkRestoreOrders`.
- `GET /platform/merchant/orders/{id}/map-data` — `fetchOrderMapData` (Track modal live coords).
- `GET /drivers` (via `fetchDrivers`, `per_page=100`) — driver roster for assignment.
- `POST` create-label-for-order + `markLabelPrinted` (via `createLabelForOrder` / `markLabelPrinted` in `services/labels.ts`) — Print label action.

API mapping: raw `Order` rows → `DummyOrder` via [apiOrderToDummy](../../../views/dashboard/orders/apiOrderToDummy.ts); raw drivers → `AvailableDriver` via [apiDriverToAvailable](../../../views/dashboard/orders/apiDriverToAvailable.ts).

Polling cadence (`useOrdersData`):
- **Orders: every 20s** silent refresh (`loadOrders({ silent: true })`) — picks up backend auto-assignment.
- **Drivers: every 30s** + on window `focus` / `visibilitychange`; initial load uses 4 attempts with backoff (0/400/1200/2500 ms), preserving the last good roster on failure.
- **Track modal: every 3s** (`POLL_MS` in `TrackOrderModal`), stopping once the order reaches `delivered`/`failed`/`cancelled`.

Real-time distance + ETA come from `useOrderRouteEta` ([utils/useOrderRouteEta](../../../utils/useOrderRouteEta.ts)), computed client-side against the same routing source the maps use. The **same hook also feeds the order detail page** ([dialogs/OrderDetailModal.tsx](../../../views/dashboard/orders/dialogs/OrderDetailModal.tsx), rendered by the `/dashboard/orders/:id` route), so the list-cell figure and the detail-page figure for a given order are identical — one shared calculation, no per-surface drift. Pre-transit rows route the full pickup → dropoff(s) plan (matching the wizard Review figure); in-transit rows route the driver → remaining stop(s). Multi-stop in-transit rows route through every stop, since the stop list carries no per-stop completion flag yet. For **active** (non-ended) orders the figure now stays visible even when the pickup coordinate is missing or the driver is far past the road-route cap: it falls back to driver → dropoff(s), then the dropoff-only leg, then a trimmed-approach haversine, rather than blanking the cell to '–'.

**Mock / local-only surfaces (honest gaps):**
- The **batch import list** (`batchImports`) is seeded from `mockBatchImports` ([data/mockDashboardData](../../../data/mockDashboardData.ts)) and mutated client-side; the file-drop handler fabricates a row with a random `orderCount`.
- **CSV confirm** (`handleCsvConfirm`) maps validated preview rows to `CreateOrderPayload`s and POSTs them as one batch via `bulkImportOrders` → `/platform/merchant/orders/bulk`, then reloads the list so the server-issued rows (real ids, order numbers, tracking tokens) persist across reloads. Per-row `422` rejections and `429` rate-limits surface via the toast, and the batch-import history row is marked completed/failed on every path (no longer left stuck in "processing").
- **Merchant field edits** (priority/notes/delivery type/customer) have no backend PATCH; `useOrdersData` stashes them in a `localOrderEditsRef` map and re-applies after each poll so they survive refreshes.

The driver filter options in `AdvancedFilters` come from the **live** `availableDrivers` roster (passed `drivers={availableDrivers}` in `OrdersTable`), not a static list.

## State & interactions
Key state lives in `OrdersView` (data state delegated to `useOrdersData`, derived slices to `useFilteredOrders`, write actions to `useOrderActions`):
- `activeTab: 'all' | 'batch'`, `viewMode: 'table' | 'cards'`, `showFilters`, `cardSearch`.
- `filters: FilterState` — persisted to `localStorage` under `routeit_orders_filters_v1` (debounced ~500ms; read on mount via `readSavedOrderFilters`). Filterable dimensions: status, date range, delivery type, payment method, priority, driver, source, tag, SLA (on-track/breached). `activeFilterCount` drives the Filter button badge.
- `selectedOrders` + lifted `gridApi` (`DataTableApi`) — multi-select shared by the table and the card grid; feeds `BulkActionsBar`.
- Modal triggers: `trackingOrder`, `assignOrder`, `cancelOrder`, `failOrder`. `detailOrder` exists in action wiring but detail now lives on its own route.
- `printingLabelOrderId` — disables the Print label action while a job is in flight.
- `toast` — auto-clears after 3s.

User actions:
- **Row click / View** → navigate `/dashboard/orders/:id`. **Edit** → `/dashboard/orders/:id/edit` (full wizard; hidden for delivered/cancelled). **Add order** → `/dashboard/orders/create-advanced`.
- **Status changes** via `handleStatusUpdate` (optimistic update + timeline stamp + lifecycle timestamps, rollback-by-refetch on error). Transitions are gated by `VALID_TRANSITIONS`/`canTransition` (constants.ts).
- **Bulk actions** (`BulkActionsBar`): mark assigned/in-transit/delivered fire in parallel for every selected row (`Promise.allSettled`); a bulk transition where no selected order can legally reach the target status surfaces a toast instead of a silent no-op. Assign driver, **Mark failed**, and Cancel are single-selection actions (disabled unless exactly one row is selected) that open their respective dialog — Mark failed routes through `FailedDeliveryDialog` so a reason is always captured. Archive and Restore operate on the whole selection.
- **Reattempt** (failed → pending), **Print label**, **Print invoice**, **Track** (opens map modal), **Cancel**, **Archive**.
- **Archived toggle** via kebab → navigates between `/dashboard/orders` and `/dashboard/orders/trash` (the URL keeps the legacy `trash` segment).
- **Deep-links**: `?focus=<id>` is forwarded to `/dashboard/orders/:id/edit`; arriving with `location.state.createdOrderId` shows the "Order created and routed to dispatch." toast once (history state cleared).
- **Active branch**: `useActiveBranch().activeLocationId` scopes the list to a single branch (null = all branches).

No explicit amber "edit-mode" surface remains on this page (editing moved to the wizard route); the only amber UI is the driver-error banner.

## Dialogs & modals
Launched from this page (all in `OrdersModals`):
- **TrackOrderModal** ([dialogs/TrackOrderModal.tsx](../../../views/dashboard/orders/dialogs/TrackOrderModal.tsx)) — full-screen live map for one order via `DeliveryMap` + `TrackingHeader`, polling `/orders/{id}/map-data` every 3s; offers "Reassign driver" on the failed overlay (re-opens the assign modal).
- **ReassignDriverModal** (shared `components/common/ReassignDriverModal`) — assign or reassign a driver; the roster is refreshed on open. Confirm calls `handleAssignDriver` → `PATCH .../status` with `driver_id`/`driver_name`.
- **CancelDialog** ([dialogs/CancelDialog.tsx](../../../views/dashboard/orders/dialogs/CancelDialog.tsx)) — reason picker (Customer requested / Out of stock / Driver unavailable / Duplicate order / Incorrect address / Other) → `handleConfirmCancel` (status → cancelled + cancelReason).
- **FailedDeliveryDialog** ([dialogs/FailedDeliveryDialog.tsx](../../../views/dashboard/orders/dialogs/FailedDeliveryDialog.tsx)) — failure-reason picker + notes → `handleFailOrder` (status → failed, increments attemptCount). Opened from the bulk bar's single-select "Mark failed". The chosen reason + notes are saved with the order and surface on the failed order's detail banner.
- **BatchValidationPreview** ([filters/BatchValidationPreview.tsx](../../../views/dashboard/orders/filters/BatchValidationPreview.tsx)) — inline (non-overlay) preview of parsed CSV rows with per-row validation errors and Confirm/Cancel.
- `deleteOrdersForever` uses a native `window.confirm` rather than a custom modal.

Note: `OrderDetailModal` and the `dialogs/orderDetail/` tree still exist in the folder but are now rendered by the standalone `OrderDetailPage` route, not by `OrdersView`.

## Empty, loading & error states
- **Loading**: `ordersLoading` is passed to `DataTable` (`loading` prop) so the table shows its own loading state during a non-silent fetch; the 20s silent polls do not toggle the spinner.
- **No data**: `noRowsMessage` is "No orders found. Try adjusting your filters." when a filter/search is active, otherwise "No orders yet." The batch table shows "No batch imports yet".
- **Errors**: order-load failure renders the red `OrdersErrorBanners` banner (and clears the list); driver-load failure renders the amber banner ("Driver list unavailable: …. Driver assignment is disabled until this is resolved.") with a Retry button. Action failures (status/assign/delete) surface as a toast and trigger a silent reload to reconcile.

## File map
```
views/dashboard/orders/
  OrdersView.tsx                # this page (composition root)
  OrderDetailPage.tsx           # /dashboard/orders/:id (separate route)
  AdvancedCreateOrderView.tsx   # create-advanced + :id/edit (separate route)
  apiOrderToDummy.ts            # Order -> DummyOrder mapper
  apiDriverToAvailable.ts       # Driver -> AvailableDriver mapper
  constants.ts                  # status/priority config, transitions, fees, formatters
  fulfillment.ts                # store-pickup helpers
  types.ts                      # DummyOrder, FilterState, OrderStatus, etc.

  main/                         # page-level orchestration for OrdersView
    helpers.ts                  # filter persistence key/read, csvOrderPrefix, batch styles
    useOrdersData.ts            # load + poll orders/drivers, trash count, local-edit overrides
    useFilteredOrders.ts        # memoized filtered/card/status/driver-count slices
    useOrderActions.ts          # status/assign/fail/cancel/trash/print/CSV handlers
    components/
      OrdersToolbar.tsx  OrdersTable.tsx  BatchImportTab.tsx
      OrdersModals.tsx  OrdersErrorBanners.tsx  OrdersToast.tsx

  components/                   # list/cell building blocks
    OrderColumns.tsx  OrderCardGrid.tsx  StatusBadge.tsx  SourceBadge.tsx
    TagChips.tsx  DateRangePicker.tsx  StorePickupBadge.tsx
    FulfillmentModeChooser.tsx  CatalogPickerModal.tsx
    DeliveryInfo.tsx
    LifecyclePanel.tsx  RefundManagementPanel.tsx

  filters/
    AdvancedFilters.tsx  BulkActionsBar.tsx  BatchValidationPreview.tsx

  dialogs/                      # CancelDialog, FailedDeliveryDialog, TrackOrderModal
    OrderDetailModal.tsx        # (used by OrderDetailPage, not OrdersView)
    orderDetail/                # detail-page sub-components + helpers

  advancedCreate/               # create/edit wizard internals (separate route)
```

## Notes
- Trash is URL-driven (`/dashboard/orders/trash`), not a tab; the backend applies the `?trash=` scope server-side so `useFilteredOrders` does no client-side trash filtering.
- Order auto-assignment is now authoritative on the backend (`AutoDispatchService` inside `OrderService::createOrder`); the old client-side mock simulation was removed and the 20s poll surfaces the assignment instead.
- TODO(api) gaps to keep in mind: the batch import *history list* is still mock (`mockBatchImports`), and merchant field edits have no PATCH route (held in `localOrderEditsRef`). CSV import now persists via `bulkImportOrders`, and the AdvancedFilters driver list uses the live roster (`availableDrivers`).
- Order numbers are normalised for display via `normalizeOrderNumber` (`#pfx-NNNN`, prefix lowercased) before rendering.
- The single "Assign / reassign driver" row action intentionally occupies one action slot for both assigned and unassigned orders to keep the action column aligned across rows.
