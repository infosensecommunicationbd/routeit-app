# Analytics

> Module: `dashboard` · Source: [views/dashboard/AnalyticsView.tsx](../../../views/dashboard/AnalyticsView.tsx) · Route `/dashboard/analytics` · Documented from current code

## Route(s)
- `/dashboard/analytics` — merchant tenant dashboard (rendered inside `DashboardLayout` under `ActiveBranchProvider`). Guarded by `ActorGuard` with `allowedActors={['tenant_merchant', 'merchant_owner']}` (see [App.tsx](../../../App.tsx) line 426); non-merchant actors are bounced to their own portal.

## Purpose
The merchant-facing analytics workspace. It surfaces operational KPIs across five tabs — overview, orders, drivers, dispatch metrics, and customer metrics — for a chosen date range. It mixes a client-side snapshot build (orders/drivers/stats aggregated in the browser) with five range-aware backend endpoints (overview deltas, SLA, driver performance, dispatch, refunds). Every metric is shown exactly once: the former standalone "Driver metrics" tab was folded into the Drivers tab, and duplicated cards (a status donut repeated on Orders, dispatch figures repeated three times, avg-order-value on two tabs) were consolidated.

Data is honest about gaps: where a backend metric is null (no location pings, no `late` order status, etc.) the UI renders `-` rather than a fabricated `0`, and per-endpoint errors are isolated so one failed fetch does not blank the whole page.

## Layout & on-screen sections
Top to bottom:

1. **Top bar** ([FilterBar](../../../views/dashboard/analytics/components/FilterBar.tsx)) — five section tabs (Overview, Orders, Drivers, Dispatch metrics, Customer metrics), a shared `DateRangePicker`, and a `KebabMenu` with Export as CSV. (The non-functional zone/fleet/store filters and the extra export formats were removed — this is a read-only analytics surface, so only controls that change the data remain.)
2. **Inline loading line** — a small spinner with "Loading analytics…" shown only during the initial raw fetch (`isLoadingAnalytics && !rawData`).
3. **KPI row** ([KpiRow](../../../views/dashboard/analytics/components/KpiRow.tsx)) — five cards (Revenue, Completed orders, Cancelled orders, Avg delivery time, Avg rating), each clickable to jump to a related section. Empty metrics render `-`, never a fabricated `0`. Rendered for the **overview tab only**.
4. **Active section** — exactly one of the five section components renders based on `activeSection`:
   - **Overview** ([OverviewSection](../../../views/dashboard/analytics/components/OverviewSection.tsx)) — three SLA stat cards (On-time SLA, Avg response SLA, Breached orders), all sourced from the SLA endpoint, then charts: Orders by day (bar, click → drill-down), Revenue by day (line, click → drill-down), Order status (donut, click → orders tab), Orders by hour (bar with peak highlight).
   - **Orders** ([OrdersSection](../../../views/dashboard/analytics/components/OrdersSection.tsx)) — four stat cards (Total orders, Success rate, Avg order value, Avg delivery time), a stacked Order-performance-by-day bar (Completed/Failed only — no per-day `late` split exists in the schema), a Delivery-quality panel (Delivered / Late / Failed), a Top-drivers panel (compact/table toggle), and a Popular-items table (sort by orders/revenue).
   - **Drivers** ([DriversSection](../../../views/dashboard/analytics/components/DriversSection.tsx)) — eight fleet KPI cards (roster + efficiency: total, utilization, orders/driver, idle, avg rating, on-time, acceptance, needs-attention), three distribution charts (On-time-rate, Rating, Fleet composition), and a sortable, expandable Driver efficiency reports table with per-driver extended metrics on expand.
   - **Dispatch metrics** ([DispatchMetricsSection](../../../views/dashboard/analytics/components/DispatchMetricsSection.tsx)) — four KPI cards (assign-time / auto-rate / first-attempt / reassignments) and a single Auto-vs-manual donut. Each figure appears once (the former SLA-compliance and Dispatch-totals grids duplicated these numbers).
   - **Customer metrics** ([CustomerMetricsSection](../../../views/dashboard/analytics/components/CustomerMetricsSection.tsx)) — four KPI cards (repeat-rate / revenue-per-customer / failed-rate / refunds), optional Top refund reasons bars, Customer satisfaction + Customer segments (counts only), and a Daily order breakdown `DataTable`.
5. **Modals** — `DriverDetailModal` and `DrillDownModal` are always mounted at the bottom and render only when their state is set.

## Components used
- [FilterBar](../../../views/dashboard/analytics/components/FilterBar.tsx) — composes shared [DateRangePicker](../../../views/dashboard/orders/components/DateRangePicker.tsx), [MultiSelectDropdown](../../../components/common/FilterDropdown.tsx) (`FilterDropdown.tsx`), and [KebabMenu](../../../components/common/KebabMenu.tsx).
- [KpiRow](../../../views/dashboard/analytics/components/KpiRow.tsx) + [useKpis](../../../views/dashboard/analytics/useKpis.tsx) (builds the `Kpi[]` config).
- Section components: [OverviewSection](../../../views/dashboard/analytics/components/OverviewSection.tsx), [OrdersSection](../../../views/dashboard/analytics/components/OrdersSection.tsx), [DriversSection](../../../views/dashboard/analytics/components/DriversSection.tsx), [DispatchMetricsSection](../../../views/dashboard/analytics/components/DispatchMetricsSection.tsx), [CustomerMetricsSection](../../../views/dashboard/analytics/components/CustomerMetricsSection.tsx).
- Shared analytics primitives: [ChartCard](../../../views/dashboard/analytics/components/ChartCard.tsx), [StatCard](../../../views/dashboard/analytics/components/StatCard.tsx), [EmptyState](../../../views/dashboard/analytics/components/EmptyState.tsx), [ExportButton](../../../views/dashboard/analytics/components/ExportButton.tsx), [Icons](../../../views/dashboard/analytics/components/Icons.tsx) (`IconStar`).
- Shared app component: [DataTable](../../../components/common/DataTable.tsx) (used by the Customer metrics daily-breakdown table).
- Charts are drawn with **recharts** (`BarChart`, `LineChart`, `PieChart` + `LabelList`, `Legend`, `ResponsiveContainer`). Styling constants live in [constants.ts](../../../views/dashboard/analytics/constants.ts).
- No map is rendered on this page.

## Data & API
All endpoints are reached through [services/analytics.ts](../../../services/analytics.ts) (base `${VITE_ROUTEIT_API_BASE_URL || http://routeit-api.test/api}`, `auth:sanctum` + merchant role, `tenant_id` query param + `X-Tenant-Domain` header injected by `analyticsGet`).

Two distinct fetch paths, both driven by the date range. **There is no polling** — both effects refetch only when their dependencies change.

**1. Raw snapshot** — `useAnalyticsRaw` → `fetchAnalyticsRaw()` (runs once on mount; date filtering is then applied client-side against the same snapshot, so changing the date range never refetches). It paginates (up to 10 pages × 100 rows) and tolerates each source failing independently:
- `GET /platform/merchant/orders` via [fetchOrders](../../../services/orders.ts) — `?page&per_page=100&sort_by=created_at&sort_dir=desc`.
- `GET` drivers list via [fetchDrivers](../../../services/drivers.ts) — `?page&per_page=100`.
- `fetchDriverStats()` and `fetchCustomerStats()` ([services/drivers.ts](../../../services/drivers.ts), [services/customers.ts](../../../services/customers.ts)).
`buildAnalytics()` / `buildDerived()` then assemble the `Analytics` shape (overview, ordersByHour, ordersByDay, ordersByStatus, topDrivers, revenueByDay, popularItems) in-browser from the filtered orders.

**2. Range-aware backend metrics** — `useAnalyticsEndpoints` refetches all five on every `dateFrom`/`dateTo` change. The range is mapped by `resolveAnalyticsRange()` to `range=7d|30d|90d` (when the window ends today and spans exactly 7/30/90 days) or `range=custom&from=…&to=…`:
- `GET /platform/merchant/analytics/overview` — `fetchAnalyticsOverviewWithDeltas` → overview KPIs + period-over-period `delta` block (powers the KPI-row change arrows via `formatDelta`).
- `GET /platform/merchant/analytics/sla` — `fetchSlaMetrics` → `on_time_rate`, `avg_first_response_minutes`, `breached_orders`.
- `GET /platform/merchant/analytics/drivers` — `fetchDriverPerformance` → per-driver `deliveries_completed`, `late_deliveries`, `online/active/idle_minutes`, `deliveries_per_hour`, `rating` (response coerced to `[]` if the endpoint returns an object envelope, to avoid "not iterable" crashes).
- `GET /platform/merchant/analytics/dispatch` — `fetchDispatchMetrics` → auto/manual counts, avg assign seconds, reassignment + first-attempt rates.
- `GET /platform/merchant/analytics/refunds` — `fetchRefundMetrics` → refund count, total cents, rate, top reasons.

Live vs derived: the five backend endpoints are **live API**. The base `Analytics` object (revenue-by-day, orders-by-hour, popular items, status donut, top drivers) is **derived client-side** from the live raw orders/drivers snapshot — `lateDeliveries`/`avgDeliveryTime` per day are not yet backed by the API (hard-coded `0` in `buildTimeBuckets`, flagged `TODO`). Zone/fleet/store filters are **UI-only** with no backend support and do not affect results.

## State & interactions
Local state in `AnalyticsView`:
- `dateFrom` / `dateTo` (default = last 7 days), `activeSection` (`'overview'`), `driverSortKey` / `driverSortDir`.
- Modal state: `drillDown` (Orders-by-day / Revenue-by-day click), `selectedDriver` (driver detail).
- Section-local toggles: `expandedDrivers` (top-drivers compact↔table), `expandedDriverIds` (per-row expand set), `driverFilter` (all / top / attention / inactive), `itemSortBy` (orders/revenue).

Interactions: clicking a KPI card switches section; clicking an Orders/Revenue bar/point opens the drill-down modal; clicking the status donut jumps to the orders tab; clicking a driver opens the driver detail modal. The Drivers table headers sort (toggling asc/desc), and rows expand to show extended per-driver metrics. The Drivers, Dispatch metrics, and Customer metrics sections carry an inline `ExportButton`; the top-bar kebab exports the active section as CSV. There is no amber edit-mode and no bulk actions on this page.

## Dialogs & modals
- **[DriverDetailModal](../../../views/dashboard/analytics/components/DriverDetailModal.tsx)** — opened via `selectedDriver`. Shows the driver's deliveries, on-time %, avg time, rating, accept rate, and status; "View full profile" closes the modal and switches to the drivers tab. (Note: it sets `activeSection`, it does not navigate to `/dashboard/drivers/:id`.)
- **[DrillDownModal](../../../views/dashboard/analytics/components/DrillDownModal.tsx)** — opened via `drillDown` from the Overview Orders-by-day / Revenue-by-day charts. Shows an honest day summary (completed/failed counts, or revenue total) and points the user to the orders/payments tab for per-order detail — it deliberately does NOT fabricate a per-order list. (No per-day `late` split is shown because the order schema has no such field.)

## Empty, loading & error states
- **Initial load**: inline "Loading analytics…" spinner while `rawData` is null; sections render against an `emptyAnalytics` zero-shape until data arrives.
- **Per-chart empty**: `ChartCard`/`EmptyState` show "No data available for this period" (or a custom message) when a dataset is all-zero/empty (e.g. no orders, no drivers, no items).
- **Backend endpoint loading**: SLA / dispatch / driver-perf / refunds stat cards render pulse skeletons while loading.
- **Backend endpoint errors**: isolated per endpoint — SLA cards show "Couldn't load SLA metrics", dispatch shows "Couldn't load dispatch metrics", refunds shows "Couldn't load refund metrics", and the expanded driver row shows "Couldn't load driver metrics". One failure never blanks the page.
- **Honest nulls**: metrics the backend reports as `null` (idle/online/active minutes, late deliveries, first-attempt/reassignment rate, etc.) render `-`, never a coerced `0`.

## File map
```
views/dashboard/
  AnalyticsView.tsx                 # page shell: state + tab routing + modal mounts
  analytics/
    constants.ts                    # chart colors, axis/tooltip/label styles
    helpers.ts                      # apiDriverToLocal, compactNum, formatDelta, formatMinutes, date helpers
    types.ts                        # AnalyticsSection, DriverSortKey, DrillDown, DriverExtendedMetrics, …
    useAnalyticsData.ts             # useAnalyticsRaw (snapshot) + useAnalyticsEndpoints (5 backend fetches)
    useDerivedMetrics.ts            # drivers, changes, slaDisplay, driver/dispatch/customer metrics shaping
    useKpis.tsx                     # builds the 5-card KPI row config
    useAnalyticsExport.ts           # per-section CSV row builder → downloadCsv
    components/
      FilterBar.tsx                 # tabs + date picker + CSV export kebab
      KpiRow.tsx                    # overview KPI cards
      OverviewSection.tsx           # SLA cards + orders/revenue/status/hourly charts
      OrdersSection.tsx             # order KPIs, performance chart, delivery quality, top drivers, popular items
      DriversSection.tsx            # fleet + efficiency cards, on-time/rating/composition charts, efficiency table
      DispatchMetricsSection.tsx    # dispatch KPIs + auto/manual donut
      CustomerMetricsSection.tsx    # repeat/refund KPIs, CSAT, segments, daily DataTable
      DriverDetailModal.tsx         # driver detail popover
      DrillDownModal.tsx            # day-level orders/revenue drill-down
      ChartCard.tsx                 # uniform chart wrapper (title/badge/toolbar/empty)
      StatCard.tsx                  # accent-coloured KPI/stat card
      EmptyState.tsx                # shared "no data" placeholder
      ExportButton.tsx              # per-section CSV export dropdown
      Icons.tsx                     # IconStar et al.
```

## Notes
- Five backend analytics endpoints were wired on 2026-05-18 (overview deltas, SLA, driver performance, dispatch, refunds); before that these metrics were placeholders. Comments in the source mark these `done 2026-05-18`.
- The page is **not real-time**: there is no polling or websocket. The raw snapshot is fetched once on mount and re-derived client-side on date change. (The former fabricated "Live / Monitoring" service-level card was removed — every stat now traces to fetched data or an honest `-`.)
- Every metric is shown exactly once — no cross-tab duplication. The standalone "Driver metrics" tab was merged into Drivers, the status donut is Overview-only, and the Dispatch SLA-compliance / totals grids (which repeated the KPI numbers) were removed.
- Known `TODO(api)` gaps still open in current code: per-day `avgDeliveryTime` and `lateDeliveries` are hard-coded `0` in `buildTimeBuckets` (no per-day `late` order status in the schema — range-level late counts come from the driver-performance endpoint), and customer-satisfaction rating-bucket distribution is unavailable (only `avg_rating`).
- Export (`useAnalyticsExport`) builds rows per section and calls `downloadCsv(...)`; only CSV is offered, so the on-disk format is always an honest `.csv`.
