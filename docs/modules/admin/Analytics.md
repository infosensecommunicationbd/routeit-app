# Merchant analytics

> Module: `admin` · Source: [views/admin/AdminAnalyticsView.tsx](../../../views/admin/AdminAnalyticsView.tsx) · Route `/admin/analytics` · Documented from current code

## Route(s)
- `/admin/analytics` — apex admin panel inside [AdminLayout](../../../views/admin/AdminLayout.tsx); `ActorGuard allowedActors={['platform_admin']}`. The API requires `platform.analytics.view`, which finance and super admin hold.

## Purpose
Per-merchant order volume, delivery success, and value across the estate — the leaderboard view of who is growing, who has gone quiet, and who is struggling to deliver.

This is the cross-merchant counterpart to the merchant dashboard's own analytics. That one answers "how is my operation doing"; this one answers "how is the platform doing, and which merchants make up the answer".

## Layout & on-screen sections
1. **Page header** with a 7 / 30 / 90-day range toggle.
2. **Degraded notice** (conditional) when merchants could not be reached.
3. **Summary row** — total orders, how many merchants had any orders, and value broken out per currency (top three).
4. **Merchant leaderboard** — a sortable table, one row per merchant.

### Table columns
`Merchant` (name, inactive badge, code) · `Orders` (count plus an inline magnitude bar) · `Change` (period over period) · `Success` (delivered ÷ orders) · `Value` · `Drivers` · `Last order`.

The magnitude bar sits inside the orders cell rather than beside the table as a separate bar chart. The table already carries the labels and the exact figures, so a chart alongside would repeat both; the bar adds only the thing the number alone does not give — relative size at a glance down the column.

### Honest gaps
- **Success rate is null, not 0%, for a merchant with no orders.** A rate computed from zero deliveries is not a fact, so the cell shows `-` with a tooltip, and null sorts last rather than as zero — which would read as "every delivery failed".
- **Change is `-` when the previous period had no orders.** There is no percentage from a base of nothing.
- **Value is never totalled across currencies.** The summary lists one line per currency for the same reason the dashboard does.

## Components used
- [AdminPageHeader](../../../views/admin/components/AdminPageHeader.tsx), [DegradedNotice](../../../views/admin/components/DegradedNotice.tsx)
- `compactNumber` from [AdminStatCard](../../../views/admin/components/AdminStatCard.tsx)
- [EmptyState](../../../components/common/EmptyState.tsx), [InlineLoader](../../../components/common/InlineLoader.tsx)
- **Local**: `MagnitudeBar`.

## Data & API
Service: [services/platformMetrics.ts](../../../services/platformMetrics.ts).

- `GET /platform/admin/metrics/tenants?days=N` — `fetchTenantBreakdown`. Cached five minutes per window size. Each merchant is queried in its own context and skipped on failure, exactly as the dashboard's overview is.

## State & interactions
- `days` — the range toggle; changing it refetches, because each window is computed and cached server-side rather than sliced client-side.
- `sortKey` — orders, value, success rate, or name. Sorting is client-side over the already-fetched rows.
- `showInactive` — inactive merchants are hidden by default, since a deactivated merchant with zero orders is not a finding.
- `maxOrders` / `totals` — memoised from the visible rows, so both follow the filter rather than the raw payload.

## Empty, loading & error states
- **Loading** — `InlineLoader` inside the table card.
- **Empty** — `EmptyState`, with a hint to include inactive merchants when that filter is what emptied the list.
- **Error** — rose banner with `Retry`.
