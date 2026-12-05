# Admin payouts

> Module: `admin` · Source: [views/admin/AdminPayoutsView.tsx](../../../views/admin/AdminPayoutsView.tsx) · Route `/admin/payouts` · Documented from current code

## Route(s)
- `/admin/payouts` — apex routeit.live admin panel (rendered inside [AdminLayout](../../../views/admin/AdminLayout.tsx) via `<Outlet/>`); guarded by `ActorGuard allowedActors={['platform_admin']}` in [App.tsx](../../../App.tsx) (login redirect `/admin/login`). `AdminLayout` re-checks `actorType === 'platform_admin'` as defence in depth.

## Purpose
Platform-admin queue for reviewing and processing **driver** payout requests across all merchants. A driver's "Request payout" CTA in the driver app creates a `Pending` request; the admin works the resulting queue here — approve (→ `Processing`), reject with a reason (→ `Rejected`), or confirm paid (→ `Paid`, which settles the ledger server-side).

Despite the `services/driverPayouts.ts` docblock referencing a merchant-side `/dashboard/driver-payouts` surface, this is the live admin-panel mount of that same API at `/admin/payouts`.

## Layout & on-screen sections
Top to bottom:
1. **Header** — `Payout requests` H2 + subtitle "Review and process driver payout requests across all merchants."
2. **Roster-unavailable banner** (conditional) — amber notice "Driver roster unavailable — names may appear as IDs." shown only when `fetchDrivers` fails.
3. **Stats cards** — 4-up grid (2 cols mobile / 4 cols `sm`): `Total paid` (formatted from `apiStats.paid_cents`), `Pending`, `Processing`, `Rejected`. The first three come from API `meta.stats`; `Rejected` is computed client-side by counting rows with `status === 'Rejected'`.
4. **Table / error block** — on error, a rose error card replaces the table; otherwise a `DataTable` of payout requests with toolbar (filter button, date-range picker), per-row actions, search, CSV export, and column toggle.
5. **RejectModal** — overlay launched by the row Reject action.
6. **Toast** — fixed bottom-right success/error flash (auto-clears after 4s).

### Table columns
`Request ID` (`PR-{id}`, monospace) · `Driver` (`ProfileAvatar` + name + `ID {driver_id}`) · `Amount` (`money(amount_cents, currency)`) · `Destination` (label + masked account, derived from `req.destination` / `req.method`) · `Requested` (formatted date, sortable by timestamp) · `Status` (`StatusBadge` + inline rejection reason + `By {decided_by_name}`; `filter: false`).

## Components used
- [DataTable](../../../components/common/DataTable.tsx) — TanStack-backed table (`rowIdField="id"`, comfortable density, pagination 10/25/50/100, CSV export, column toggle, row `actions`, `filterPanel`, `toolbarStart`, `toolbarCenter`).
- [ProfileAvatar](../../../components/common/ProfileAvatar.tsx) — driver avatar in the Driver column.
- [DateRangePicker](../../../views/dashboard/orders/components/DateRangePicker.tsx) — toolbar-center date range (`onApply` sets `dateFrom`/`dateTo`).
- [FilterDropdown](../../../components/common/FilterDropdown.tsx) — exports `FILTER_STYLES`, `FilterButton`, `MultiSelectDropdown`, `ClearAllButton` used by the local `AdvancedFilters` panel.
- [PayoutStatusBadge](../../../components/common/PayoutStatusBadge.tsx) — the shared payout status pill (imported here aliased as `StatusBadge`); the same component backs the merchant driver-payouts and driver earnings surfaces.
- `InlineLoader` is pulled in by `DataTable` internally (not directly by this page).
- **Local components** (defined in-file): `AdvancedFilters`, `RejectModal`.

## Data & API
Service: [services/driverPayouts.ts](../../../services/driverPayouts.ts) (live API; auth via `Bearer` token + `X-Tenant-Domain` header, `tenant_id` query/body param). Base URL `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`).

- `GET /platform/merchant/driver-payout-requests` — `fetchMerchantPayoutRequests` (params: `status`, `driver_id`, `date_from`, `date_to`, `per_page` [page calls 200], `page`, `tenant_id`). Returns `data` + `meta.stats`.
- `POST /platform/merchant/driver-payout-requests/{id}/approve` — `approveMerchantPayoutRequest`.
- `POST /platform/merchant/driver-payout-requests/{id}/reject` — `rejectMerchantPayoutRequest` (body `{ reason }`).
- `POST /platform/merchant/driver-payout-requests/{id}/confirm-paid` — `confirmMerchantPayoutPaid`.

Roster enrichment: [services/drivers.ts](../../../services/drivers.ts) `fetchDrivers({ per_page: 200 })` → `GET /platform/merchant/drivers` (run once on mount) feeds the driver filter dropdown and avatar/name lookup; `resolveDriverAvatarUrl` resolves avatar URLs. On failure, the page falls back to `driver_name` from the payout payload (and shows the amber banner).

**No polling** — data refreshes only on mount, filter change, and after a mutating action (via a `dataVersion` bump that re-runs `load`).

## State & interactions
- `rows` / `apiStats` / `loading` / `error` — payout list, API stats, fetch state.
- `filters` (`{ status[], driver[], dateFrom, dateTo }`) — drives `load`. **Server vs client filtering**: the API receives a single `status`/`driver_id` only when exactly one value is selected; multi-select values are applied client-side in `filteredRows`. Date range is always sent to the server.
- `showFilters` — toggles the `AdvancedFilters` panel (Status + searchable Driver multi-selects + `ClearAllButton`); `FilterButton` shows the active-filter count.
- `busyId` — id of the request whose action is in flight (disables/labels the modal button).
- `rejectTarget` — selected request for the reject modal.
- `toast` — transient success/error flash, auto-cleared after 4000ms.
- `dataVersion` — incremented after a successful action to force a reload.
- `rosterError` — drives the amber banner + ID-only fallback.
- **Row actions** (conditional on status): `Approve` (success variant, `Pending` only) → `approveMerchantPayoutRequest`; `Reject` (danger, `Pending` only) → opens `RejectModal`; `Confirm paid` (success, `Processing` only) → `confirmMerchantPayoutPaid`.
- CSV export (`csvFileName="payout-requests"`), free-text search, and column visibility toggle are provided by `DataTable`.

## Dialogs & modals
- **RejectModal** (in-file) — opened by the row `Reject` action. Shows driver name + amount, an amount summary row, and a required `Rejection reason` textarea. Confirm button (`Reject & notify`) is disabled until a non-empty reason is entered and while busy; calls `rejectMerchantPayoutRequest(id, reason)`. The reason is surfaced to the driver on their Earnings page. Backdrop click and Cancel close without action.

## Empty, loading & error states
- **Loading** — `DataTable` `noRowsMessage` shows "Loading payout requests…" while `loading` is true.
- **Empty** — "No payout requests found." when not loading and no rows match.
- **List error** — rose-bordered card with the error message replaces the table entirely (`error` state from a failed `load`).
- **Roster error** — amber banner + driver names fall back to numeric IDs; the payout list still renders.
- **Action error** — error toast (bottom-right) via `flash('error', …)`; no row-level error UI.

## File map
`views/admin/` is flat — no per-page sub-folders. This page is a single self-contained file:
- [AdminPayoutsView.tsx](../../../views/admin/AdminPayoutsView.tsx) — page + in-file `AdvancedFilters`, `RejectModal`, and helpers (`money`, `formatDate`, `destinationLabel`, `makeDriverLookup`); the status pill comes from the shared [components/common/PayoutStatusBadge.tsx](../../../components/common/PayoutStatusBadge.tsx).
- Sibling admin views: `AdminDashboardView.tsx`, `AdminMerchantsView.tsx`, `AdminMapProvidersView.tsx`, `AdminLayout.tsx` (shell/nav).

## Notes
- Status enum is shared with the driver side: `MerchantPayoutStatus = DriverPayoutStatus | 'Cancelled'` (`Pending | Processing | Paid | Rejected | Cancelled`). `Cancelled` has a badge + filter option but no row action.
- Status values double as display labels and are single-word, so they are already sentence-case-safe; the shared `PayoutStatusBadge` renders the raw value. This page is one of the documented enum-vs-display hotspots in `docs/DEVELOPMENT_RULES.md` — keep edits on the display side, not the comparison values.
- The `Rejected` stat is derived client-side because the API `meta.stats` only returns `pending`, `processing`, `paid_count`, and `paid_cents`.
- No polling/auto-refresh — refresh is mount-, filter-, and action-driven only.
- The `driverPayouts.ts` docblock still references a `/dashboard/driver-payouts` merchant surface; the live route for this view is `/admin/payouts` under the admin panel.
