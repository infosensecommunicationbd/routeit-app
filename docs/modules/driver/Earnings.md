# Driver earnings

> Module: `driver` · Source: [views/tenant/driver/DriverEarningsView.tsx](../../../views/tenant/driver/DriverEarningsView.tsx) · Route `/driver/dashboard/earnings` · Documented from current code

## Route(s)
- `/driver/dashboard/earnings` — tenant subdomain (driver dashboard) ; gated by `ActorGuard allowedActors={['tenant_driver']}` (App.tsx, nested under `DriverDashboardLayout`). Login path `/driver/login`.

## Purpose
The driver-facing earnings hub. A signed-in delivery driver uses this page to see their spendable wallet balance, browse scheduled (auto-weekly) payouts and their own withdrawal requests, request a new payout, cancel pending requests, read an itemized earnings ledger that explains every credit (per-delivery takes plus referral bonuses), and review their delivery history.

It is the single surface that reconciles the wallet model: `available + requested + paid === lifetime earned`. The page is fully server-backed via `services/driverApp.ts`; the older local mock store ([earnings/data.ts](../../../views/tenant/driver/earnings/data.ts)) is retired and intentionally not imported.

## Layout & on-screen sections
Top to bottom:

1. **Section switch** — a segmented control with three pills: `Earnings`, `Ledger`, `Delivery history`. State `section: 'earnings' | 'ledger' | 'history'`. Selecting `ledger` renders [EarningsLedger](../../../views/tenant/driver/earnings/components/EarningsLedger.tsx); selecting `history` renders [DeliveryHistoryTab](../../../views/tenant/driver/settings/deliveryHistory/DeliveryHistoryTab.tsx) (moved here from the driver Settings tabs). Everything below is the `earnings` section.
2. **Stats cards** ([StatsCards](../../../views/tenant/driver/earnings/components/StatsCards.tsx)) — four cards: `Total balance` (= `summary.pending_payout`, the spendable/withdrawable balance), `Requested` (= `summary.requested_pending`, money requested awaiting payout), `Paid` (= `summary.paid_lifetime`), and `Rejected` (= `summary.rejected_requests`, the authoritative lifetime count of rejected requests from the summary endpoint — not derived from the filtered, first-page requests list, which dropped to 0 when the Requests tab was filtered by another status).
3. **Earnings breakdown** ([EarningsBreakdownCard](../../../views/tenant/driver/earnings/components/EarningsBreakdownCard.tsx)) — a "This month's earnings" card: the monthly total and average per delivery, then three rows splitting that total into **Delivery fees**, **Tips**, and **Bonuses** (each with its share of the month). These are the driver's real per-component earnings for the month — actual customer tips plus referral/manual bonuses — read from `summary.breakdown`, and they reconcile with the monthly total. The merchant's driver earnings tab now shows the same figures.
4. **Toolbar** ([EarningsToolbar](../../../views/tenant/driver/earnings/components/EarningsToolbar.tsx)) — a `Request payout` button plus a four-tab segmented control: `All payouts`, `Pending`, `Paid`, `Payout requests`, each with a live count badge.
5. **Bulk-actions bar** ([EarningsBulkActionsBar](../../../views/tenant/driver/earnings/components/EarningsBulkActionsBar.tsx)) — blue bar that appears above the table when rows are selected.
6. **Table** — `All payouts` / `Pending` / `Paid` tabs render [PayoutsTable](../../../views/tenant/driver/earnings/components/PayoutsTable.tsx); the `Payout requests` tab renders [RequestsTable](../../../views/tenant/driver/earnings/components/RequestsTable.tsx). Both are `DataTable` instances with a filter button, a date-range picker, CSV export, column toggle, pagination, and multi-row selection.
7. **Toast** ([EarningsToast](../../../views/tenant/driver/earnings/components/EarningsToast.tsx)) — bottom-right auto-dismissing pill surfacing success/error (incl. server 422 messages).

The Ledger section ([EarningsLedger](../../../views/tenant/driver/earnings/components/EarningsLedger.tsx)) is self-contained: a source filter (`All` / `Deliveries` / `Referrals`), an entry-count + total summary line, and a desktop table / mobile card list of credits (Date, Type, Reference, Status, Amount).

## Components used
Page-local (under [views/tenant/driver/earnings/](../../../views/tenant/driver/earnings/)):
- [StatsCards](../../../views/tenant/driver/earnings/components/StatsCards.tsx) — the four summary cards.
- [EarningsBreakdownCard](../../../views/tenant/driver/earnings/components/EarningsBreakdownCard.tsx) — this-month delivery-fees / tips / bonuses split (from `summary.breakdown`).
- [EarningsToolbar](../../../views/tenant/driver/earnings/components/EarningsToolbar.tsx) — request button + tab control.
- [PayoutsTable](../../../views/tenant/driver/earnings/components/PayoutsTable.tsx) / [RequestsTable](../../../views/tenant/driver/earnings/components/RequestsTable.tsx) — the two `DataTable` grids; columns built by [payoutColumns](../../../views/tenant/driver/earnings/components/payoutColumns.tsx) / [requestColumns](../../../views/tenant/driver/earnings/components/requestColumns.tsx).
- [EarningsBulkActionsBar](../../../views/tenant/driver/earnings/components/EarningsBulkActionsBar.tsx) — export / cancel selected.
- [StatusBadge](../../../views/tenant/driver/earnings/components/StatusBadge.tsx) — colored status pill (styles from [constants.ts](../../../views/tenant/driver/earnings/constants.ts) `PAYOUT_STATUS_STYLES`).
- [EarningsLedger](../../../views/tenant/driver/earnings/components/EarningsLedger.tsx) — itemized credit ledger.
- [EarningsToast](../../../views/tenant/driver/earnings/components/EarningsToast.tsx).
- Filter panels [PayoutAdvancedFilters](../../../views/tenant/driver/earnings/components/PayoutAdvancedFilters.tsx) / [RequestAdvancedFilters](../../../views/tenant/driver/earnings/components/RequestAdvancedFilters.tsx).

Shared:
- [DataTable](../../../components/common/DataTable.tsx) — both tables (pagination, selection, CSV export, column toggle).
- [FilterButton](../../../components/common/FilterDropdown.tsx) and [DateRangePicker](../../../views/dashboard/orders/components/DateRangePicker.tsx) — table toolbar.
- [EmptyState](../../../components/common/EmptyState.tsx) and [InlineLoader](../../../components/common/InlineLoader.tsx).
- [DeliveryHistoryTab](../../../views/tenant/driver/settings/deliveryHistory/DeliveryHistoryTab.tsx) — rendered for the `Delivery history` section.
- `downloadCsv` from [utils/exportCsv](../../../utils/exportCsv.ts) — bulk export.

## Data & API
All data comes from [services/driverApp.ts](../../../services/driverApp.ts) (live API, no mock). The page fires all three reads in parallel on mount and re-runs whenever filter query params or `dataVersion` change:

- `fetchDriverEarningsSummary()` → **GET `/driver/earnings/summary`** — feeds the stats cards (`pending_payout`, `requested_pending`, `paid_lifetime`, etc.) and the earnings-breakdown card via `breakdown` (`delivery_fees` / `tips` / `bonuses` for the current month, summed from the driver's real earning rows; `delivery_fees + tips + bonuses === earned_month`).
- `fetchDriverPayouts(query)` → **GET `/driver/payouts`** — scheduled (auto-weekly) payout rows. Query params: `status`, `source`, `date_from`, `date_to`, `per_page` (page requests 100).
- `fetchDriverPayoutRequests(query)` → **GET `/driver/payout-requests`** — driver-initiated withdrawal requests. Query params: `status`, `date_from`, `date_to`, `per_page` (100).

Mutations:
- `submitDriverPayoutRequest({ amount_cents, method, bank_account_id })` → **POST `/driver/payout-requests`** (from the Request payout modal).
- `cancelDriverPayoutRequest(id)` → **POST `/driver/payout-requests/{id}/cancel`** (single + bulk cancel).
- `fetchDriverBankAccounts()` → **GET `/driver/bank-accounts`** (Request payout modal loads payout destinations).

Ledger section ([EarningsLedger](../../../views/tenant/driver/earnings/components/EarningsLedger.tsx)) self-fetches:
- `fetchDriverEarningsLedger({ source, per_page: 100, page })` → **GET `/driver/earnings/ledger`** — per-delivery takes, referral bonuses (`order_id` null), and adjustments. The ledger pages through **all** results (not just the first 100) so its "Showing N · $total" line reconciles with the summary stat cards for drivers with more than 100 credits.

There is **no polling** — refetch is driven by mount, filter changes, and `bumpDataVersion()` after a mutation. Amounts on payout/request/ledger rows are stored as cents (`amount_cents`) and divided by 100 (`centsToMajor`) before formatting; the summary endpoint already returns major units (dollars). `MIN_PAYOUT_AMOUNT` (50) is a client-side guardrail in [constants.ts](../../../views/tenant/driver/earnings/constants.ts); the backend holds the canonical floor and 422s on mismatch.

## State & interactions
- **Section / tab** — `section` (earnings/ledger/history) and `activeTab` (`all` | `pending` | `paid` | `requests`). Tab counts derive purely from server rows; `pending` counts `Pending`+`Processing`.
- **Filters** — `payoutFilters` (status[], source[], dateFrom, dateTo) and `requestFilters` (status[], dateFrom, dateTo). The backend narrows by a single status/source only; multi-select values are AND-filtered client-side in `filteredPayouts` / `filteredRequests`. A per-table date-range picker writes `dateFrom`/`dateTo`.
- **Bulk selection** — `selectedPayoutIds` / `selectedRequestIds` (`Set<number>`). `DataTable` owns the checkbox column; grid API refs (`payoutTableApiRef` / `requestTableApiRef`) call `deselectAll()` on clear. Selection is intersected with the *currently visible* filtered rows so filtered-out rows can't be acted on, and is cleared whenever the tab or section changes.
- **Bulk actions** — `Export selected` writes CSV via `downloadCsv` (payouts and requests each have their own header set). `Cancel selected` (requests tab only) acts only on `Pending` rows via `Promise.allSettled`, then reports a per-batch success/partial/fail summary in a toast. The cancel button is disabled with a tooltip when no selected rows are cancellable.
- **Request payout** — opens [RequestPayoutInline](../../../views/tenant/driver/earnings/components/RequestPayoutInline.tsx); on success switches to the `requests` tab, bumps `dataVersion`, and toasts.
- **Single-row actions** — payout rows expose `View details`; request rows expose `Cancel` (hidden unless `status === 'Pending'`).
- **Toast** — `toast` state auto-dismisses after 4500ms; surfaces server 422 messages (e.g. "Only pending requests can be cancelled").
- **Initial-load gate** — `isInitialLoading` shows the loader only on first mount; later refetches swap data atomically.

## Dialogs & modals
All modals are inlined into the page (the older standalone modal files target the retired mock store and are not imported):
- **Request payout** — [RequestPayoutInline](../../../views/tenant/driver/earnings/components/RequestPayoutInline.tsx). Shows available balance + minimum, an amount input with `Use max`, and a payout-destination `<select>` loaded from `fetchDriverBankAccounts()`. Validates client-side (valid amount, ≥ `MIN_PAYOUT_AMOUNT`, ≤ available balance). When no destinations exist it shows an amber prompt linking to `/driver/dashboard/settings?tab=bank-accounts`. Submits via `submitDriverPayoutRequest`. No backdrop-click close (X / Cancel only).
- **Payout details** — [PayoutDetailsInline](../../../views/tenant/driver/earnings/components/PayoutDetailsInline.tsx). Read-only definition list: Payout ID (`PO-{id}`), period, source, deliveries, amount, status badge, created date.
- **Cancel payout request** — [CancelPayoutInline](../../../views/tenant/driver/earnings/components/CancelPayoutInline.tsx). Confirmation showing `PR-{id}` and amount; confirms via `cancelDriverPayoutRequest`.
- **Bulk cancel confirm** — an inline confirmation rendered by [EarningsBulkActionsBar](../../../views/tenant/driver/earnings/components/EarningsBulkActionsBar.tsx) before a bulk cancel runs.

## Empty, loading & error states
- **Loading** — first mount shows `InlineLoader` ("Loading payouts...") inside a card. The Ledger section shows its own `InlineLoader` ("Loading earnings ledger...").
- **Empty (payouts)** — `EmptyState` "No payouts yet." / "Completed deliveries will appear here as scheduled payouts." (only when no filters/date range are active).
- **Empty (requests)** — `EmptyState` "No payout requests yet." / "Request a payout to withdraw your available balance."
- **Empty (filtered)** — when filters/date range are active but match nothing, the `DataTable` falls through to its own `noRowsMessage` ("No payouts found. Try adjusting your filters." / "No payout requests yet.").
- **Empty (ledger)** — `EmptyState` "No earnings yet." / "Completed deliveries and referral rewards appear here as they're earned."
- **Error** — load failures set an error toast with the server message; the Ledger renders an inline rose error banner.

## File map
[views/tenant/driver/earnings/](../../../views/tenant/driver/earnings/):
- `components/`
  - `StatsCards.tsx` — four summary cards.
  - `EarningsBreakdownCard.tsx` — this-month delivery-fees / tips / bonuses split.
  - `EarningsToolbar.tsx` — request button + tab control.
  - `PayoutsTable.tsx` + `payoutColumns.tsx` — scheduled-payout grid.
  - `RequestsTable.tsx` + `requestColumns.tsx` — payout-request grid.
  - `PayoutAdvancedFilters.tsx` / `RequestAdvancedFilters.tsx` — filter panels.
  - `EarningsBulkActionsBar.tsx` — bulk export/cancel + confirm.
  - `RequestPayoutInline.tsx` / `PayoutDetailsInline.tsx` / `CancelPayoutInline.tsx` — modals.
  - `StatusBadge.tsx` — status pill.
  - `EarningsToast.tsx` — toast.
  - `EarningsLedger.tsx` — itemized ledger section (self-fetching).
- `types.ts` — `Tab`, `PayoutFilterState`, `RequestFilterState`, `ToastShape`.
- `constants.ts` — `PAYOUT_STATUS_STYLES`, `EMPTY_*_FILTERS`, `PAYOUT_SOURCE_OPTIONS`, `MIN_PAYOUT_AMOUNT`.
- `helpers.ts` — `currency`, `centsToMajor`, `formatDate`/`formatPeriod`/`formatSource`, `maskBankAccount`.
- `data.ts` — **retired** local mock store (not imported by the live view).

## Notes
- The page is the source of truth for the current, fully server-backed design — `data.ts` is dead code kept only for reference and is not wired in.
- Stat-card wording is deliberate: `Total balance` is the *spendable* balance (`pending_payout`, already nets out in-flight requests), and the second card is labeled `Requested` (not "Pending") to avoid colliding with the Pending payouts tab.
- Status strings (`Pending`, `Processing`, `Paid`, `Rejected`, `Cancelled`) are used both as equality keys and display labels and are single-word, so they render as-is per the repo's enum-vs-display convention.
- No polling; freshness relies on mount + filter changes + `bumpDataVersion()` after mutations.
- **Every merchant decision on a payout request notifies the driver** — approved, declined (with the reason), and marked paid each write a `payment` notification linking back to this page. Previously only merchant ops were told, so the driver's notification list showed nothing but delivery offers and they had to keep re-opening this page to learn whether they had been paid.
- **Today/week/month windows bucket in the tenant timezone**, not server UTC, so a delivery completed late-evening local counts in the correct local day/week/month (the boundary is computed in the tenant tz then converted to UTC for the query).
- **"Avg / delivery" divides only per-delivery earnings** (delivery fees + tips) by the delivery count — referral bonuses and manual adjustments are excluded so they don't inflate the average. The merchant driver-detail Earnings tab uses the same formula.
- **Tips and bonuses are real, not estimated.** The breakdown card sums each earning row's stored components (`tip`, and referral/manual credits as `bonuses`) for the month rather than applying a fixed percentage split. The merchant's driver earnings tab reads the same `summary.breakdown`, so the driver and the merchant always see identical tip/bonus figures for the same driver. A delivery row's "delivery fees" is whatever of the driver's take isn't a tip or bonus, which keeps the three buckets reconciling with the monthly total.
