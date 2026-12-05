# Driver payouts

> Module: `dashboard` · Source: [views/dashboard/driver-payouts/DriverPayoutsView.tsx](../../../views/dashboard/driver-payouts/DriverPayoutsView.tsx) · Route `/dashboard/driver-payouts` · Documented from current code

## Route(s)
- `/dashboard/driver-payouts` — the active payout-request queue (and the Referrals tab).
- `/dashboard/driver-payouts/trash` — the **archived** (soft-deleted) payouts view; same component, trash mode detected from the path.

Both are tenant merchant dashboard routes (tenant subdomain), nested under `/dashboard`, which is wrapped by `ActorGuard` with `allowedActors={['tenant_merchant', 'merchant_owner']}` (`loginPath="/login"`); a logged-in customer or driver is bounced to their own portal. Rendered inside `ActiveBranchProvider` + `DashboardLayout` (see [App.tsx](../../../App.tsx)). Sidebar entry "Driver payouts" is registered in [views/dashboard/layout/DashboardLayout.tsx](../../../views/dashboard/layout/DashboardLayout.tsx).

## Purpose
Merchant-side console for settling driver payout requests and managing the driver referral program. A driver's "Request payout" CTA in the driver app creates a `PayoutRequest` (status `Pending`); the merchant works that queue here — approve (→ `Processing`), reject with a reason (→ `Rejected`), or mark paid (→ `Paid`, which settles the ledger server-side). Settled requests (Paid / Rejected / Cancelled) can be **archived** into a trash view to keep the live queue clean, then restored or permanently deleted; an in-flight Pending / Processing request can never be archived or deleted.

Both tabs run on the shared dashboard table, so the page now carries the same toolkit as Orders / Customers / Drivers: checkbox selection (with shift-range), sortable columns, a Customize column-visibility control, a search box, CSV export, bulk actions, and a compact row density.

The page has two top-level tabs. **Payouts** is the payout-request queue; **Referrals** ([ReferralsTab](../../../views/dashboard/driver-payouts/components/ReferralsTab.tsx)) manages the per-driver referral bonus program (program settings, invite/reward stats, and per-referral / bulk "Reward" actions).

## Layout & on-screen sections
Top-to-bottom (single page, `dashboard-page min-h-screen` wrapper):

1. **Header** — "Driver payouts" plus a one-line subtitle explaining the review/settle flow.
2. **Top-level tab switch** — a pill toggle: `Payouts | Referrals` (default `Payouts`).

When **Payouts** is active (and not in the trash view):
3. **Stat cards** — a 2-up / 4-up grid: Pending, Processing, Paid (count), Paid total (currency). Values come from the list `meta` stats.
4. **Bulk-actions bar** — appears above the table once at least one row is selected: "N selected" plus Approve / Reject / Mark paid / Archive (each enabled only when every selected row is in a legal status for that action), and Clear selection.
5. **Payouts table** — the shared table with a toolbar (search, status quick-chips, a date-range picker, a Filter button opening the advanced panel, Customize, CSV export, and a ⋮ menu carrying the **Trash** toggle with an archived count). Columns: Driver, Amount, Destination, Requested, Status, plus Method / Decided by / Decided at / Reason hidden by default (toggle on via Customize), and a row-actions column. Rejected rows show the reason; status, driver, and date filters narrow the list. A muted "showing the 100 most recent — narrow with the date range" note appears when the queue is larger than the loaded page.
6. **Confirm dialogs + reject modal + toast** — see Dialogs.

In the **trash view** (`/dashboard/driver-payouts/trash`): the stat cards and status chips are replaced by a "Back to active" control, the table lists archived rows (each Status cell carries an "Archived on …" subtitle), and the row + bulk actions become **Restore** and **Delete forever**.

When **Referrals** is active, the payouts body is replaced by `<ReferralsTab />` — its own stats, settings panel, status/date filters, and a shared-table list with a per-row and bulk **Reward** action.

## Components used
- [DataTable](../../../components/common/DataTable.tsx) — shared table engine (selection, sort, Customize, search, CSV, pagination) used by both tabs.
- [PayoutsTable](../../../views/dashboard/driver-payouts/components/PayoutsTable.tsx) — the `DataTable` wrapper: wires columns, the filter panel, the status chips + date-range picker, the Trash toggle, and status/trash-conditioned row actions.
- [PayoutColumns](../../../views/dashboard/driver-payouts/components/PayoutColumns.tsx) — `getPayoutColumns({ trashView })` column factory.
- [PayoutFilters](../../../views/dashboard/driver-payouts/components/PayoutFilters.tsx) — advanced filter panel (status multi-select + searchable driver multi-select) and the active-filter count helper.
- [PayoutBulkActionsBar](../../../views/dashboard/driver-payouts/components/PayoutBulkActionsBar.tsx) — the blue bulk bar (approve/reject/mark-paid/archive · restore/delete-forever).
- [helpers](../../../views/dashboard/driver-payouts/components/helpers.tsx) — shared `money` / `dateLabel` / `timeLabel` / `destinationLabel`, the `STATUS_STYLES` map + `StatusBadge`, and the settled-status set.
- [ReferralsTab](../../../views/dashboard/driver-payouts/components/ReferralsTab.tsx) — Referrals sub-page (now on `DataTable`), with its own `StatCard` and `SettingsPanel`.
- Shared dialog: [ConfirmDialog](../../../components/common/ConfirmDialog.tsx) for archive + delete-forever; reusable filter primitives from [FilterDropdown](../../../components/common/FilterDropdown.tsx). There is no map on this page.

## Data & API
All live API calls; no mock data. Base URL: `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`). Auth via Bearer token + optional `X-Tenant-Domain` header; `tenant_id` is appended from the auth session.

Payouts queue — [services/driverPayouts.ts](../../../services/driverPayouts.ts):
- `GET /platform/merchant/driver-payout-requests` — `fetchMerchantPayoutRequests({ trash, per_page: 100 })`; `trash` = `active` (default) / `only` (the trash view) / `with`. Returns `data[]` + `meta.stats` + `meta.total`. Status / driver / date filtering is applied client-side over the loaded page.
- `POST .../{id}/approve` · `POST .../{id}/reject` (reason) · `POST .../{id}/confirm-paid` — the per-row status transitions (also driven in bulk via `Promise.allSettled`).
- `DELETE .../{id}` (archive) · `POST .../{id}/restore` · `DELETE .../{id}/force` — single soft-delete / restore / permanent delete.
- `POST .../bulk-delete` · `POST .../bulk-restore` · `POST .../bulk-force-delete` — `{ ids }` batch variants.

Referrals tab — [services/referrals.ts](../../../services/referrals.ts): `GET /platform/merchant/referrals` (list), `.../stats`, `.../settings` (GET + PATCH), `POST .../{id}/reward`.

Server-side guards: archive (single + bulk) only affects settled rows; permanent delete only affects already-archived rows; every query is tenant-scoped + owner-only.

## State & interactions
`DriverPayoutsView` lifts: `activeTab`, rows + stats + total, loading/error, the selection (resolved back to rows), the filter state (status[] / driver[] / dateFrom / dateTo) + `showFilters`, `busy`, the reject target, the archive / delete-forever confirm targets, and the toast. Trash mode is derived from the path (`useLocation`).

- A single fetch runs per trash scope (no per-status refetch); status / driver / date filtering and the status-chip counts are computed client-side from the loaded page.
- Bulk approve / reject / mark-paid fan out the per-id endpoints with `Promise.allSettled` (filtered to the legal subset); bulk archive / restore / delete-forever call the batch endpoints. Selection clears after an action and on tab/scope change so an action can't hit hidden rows.
- Reject is two-step (row or bulk) and shares one reason modal; archive and delete-forever go through `ConfirmDialog`. `flash(tone, message)` shows the auto-dismissing toast.

Referrals tab keeps its `statusFilter` + date range, `Promise.all` load of list/stats/settings, the `SettingsPanel` (reward-per-driver + enabled toggle, blank/NaN/negative blocked), and per-row + bulk Reward.

## Dialogs & modals
- **RejectModal** — backdrop overlay opened by the Reject row/bulk action. Shows the driver(s) + amount, a required "Reason" textarea (the driver sees this on their Earnings page), and Cancel / "Reject request"; dismissible by backdrop click or Escape; confirm disabled while busy or when the reason is empty.
- **ConfirmDialog** — shared confirm for **Archive** (settled rows) and **Delete forever** (archived rows), with a busy state on the confirm button.
- **SettingsPanel** (Referrals) — inline panel (not a modal): reward-per-driver input, program-enabled toggle, Save.

Toasts are non-modal fixed banners.

## Empty, loading & error states
- **Loading** — the table shows its loader only while there are no rows yet (a background refetch doesn't flash the table).
- **Error** — a rose banner with the thrown message.
- **Empty** — "No payout requests" in the active queue ("No archived payout requests" in trash), with guidance to wait for a driver request. Referrals: "No referrals found" with its own sub-line.
- **No columns** — "No columns selected" if every data column is toggled off via Customize.

Action failures surface as error toasts (the page stays put).

## File map
```
views/dashboard/driver-payouts/
├── DriverPayoutsView.tsx          # orchestrator: tabs, fetch, trash mode, selection, filters, dialogs, toast
└── components/
    ├── helpers.tsx                # money/date/destination + StatusBadge + settled-status set
    ├── PayoutColumns.tsx          # getPayoutColumns({ trashView })
    ├── PayoutsTable.tsx           # DataTable wrapper (toolbar, chips, filter panel, trash toggle, row actions)
    ├── PayoutFilters.tsx          # advanced filter panel + active-count helper
    ├── PayoutBulkActionsBar.tsx   # bulk bar (approve/reject/mark-paid/archive · restore/delete-forever)
    └── ReferralsTab.tsx           # Referrals tab on DataTable: stats, SettingsPanel, Reward
```
Consumed services: [services/driverPayouts.ts](../../../services/driverPayouts.ts), [services/referrals.ts](../../../services/referrals.ts) (shared HTTP/auth helpers from [services/http.ts](../../../services/http.ts) and [services/auth.ts](../../../services/auth.ts); payout types reuse `DriverPayoutStatus` / `PayoutDestination` from [services/driverApp.ts](../../../services/driverApp.ts)).

## Notes
- The shared `DataTable` replaced the hand-rolled table/cards on both tabs; column visibility persists per-page in `localStorage`.
- Archive is limited to settled statuses and permanent delete to already-archived rows — both enforced server-side, so the UI guards are defence-in-depth.
- `per_page` is 100 (payouts) / 50 (referrals); filtering is client-side over that page, and the "showing the 100 most recent" note appears when `meta.total` exceeds the loaded count rather than silently truncating.
- `MerchantPayoutStatus` includes `Cancelled`; cancelled requests are settled, so they're archivable and appear under the status filter.
- No live polling; the queue refreshes on mount, scope change, or after a mutating action.
