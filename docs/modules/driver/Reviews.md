# Driver reviews

> Module: `driver` · Source: [views/tenant/driver/DriverReviewsView.tsx](../../../views/tenant/driver/DriverReviewsView.tsx) · Route `/driver/dashboard/reviews` · Documented from current code

## Route(s)
- `/driver/dashboard/reviews` — tenant subdomain (driver dashboard) ; wrapped by `<ActorGuard allowedActors={['tenant_driver']} loginPath="/driver/login" />` and nested under the `/driver/dashboard` `DriverDashboardLayout` (see [App.tsx](../../../App.tsx) lines 444–456). Unauthenticated/non-driver actors redirect to `/driver/login`.

## Purpose
A read-only view for a signed-in driver to see the customer reviews left on their completed deliveries. It replaces the old hardcoded "127 reviews" stat with the real per-delivery review rows plus an aggregate summary (average, total, distribution), so drivers can see what customers are actually saying and how their ratings break down.

Each row pairs the star rating with the customer's comment and tags, the delivery date, and the originating order ID. There are no write actions on this page — drivers cannot reply to or moderate reviews here.

## Layout & on-screen sections
Top to bottom (inside the standard `dashboard-page` wrapper):

1. **Header** — `h1` "Customer reviews" and a subtitle "See what customers are saying about your deliveries."
2. **Error banner** (conditional) — rose-bordered strip rendered only when the load failed, showing the error message.
3. **Stats cards row** — a 2-up (mobile) / 4-up (`md`) grid of four cards:
   - **Average rating** — `average.toFixed(1)` with a `md`-size `StarRow` rendered from `Math.round(average)`. A driver with no reviews yet shows a neutral "—" here and no stars, instead of a misleading "0.0" over empty stars.
   - **Total reviews** — `summary.total`.
   - **Five-star** — `summary.distribution['5']`.
   - **Negative reviews** — `distribution['1'] + distribution['2']`.
4. **Rating distribution histogram** — a white card titled "Rating distribution" listing rows 5→1, each with the star number, an amber progress bar whose width is `count/total * 100`, and the raw count. Shows an `InlineLoader` while the first load is in flight.
5. **Reviews table** — a shared `DataTable` of `DeliveryReviewRecord` rows (see columns below), or an `InlineLoader` / `EmptyState` depending on state.

The table columns are:

| Field | Header | Notes |
|---|---|---|
| `created_at` | Date | Default sort `desc`; rendered as `toLocaleDateString()`; numeric comparator on the timestamp. |
| `customer_name` | Customer | `Avatar` (first-initial circle) + name; flexes to fill. |
| `rating` | Rating | `StarRow` (1–5 amber/grey stars); numeric comparator. |
| `comment` | Comment | `CommentCell` — truncates >80 chars with a More/Less toggle, plus tag pills; `sortable: false`. |
| `order_number` | Order ID | `normalizeOrderNumber(order_number)` falling back to `#${order_id}`, monospace. |

## Components used
- [DataTable](../../../components/common/DataTable.tsx) (`components/common/DataTable.tsx`) — shared TanStack-backed table providing sort, pagination (page size 10, options `[10, 25, 50, 100]`), search ("Search reviews..."), and CSV export (`driver-reviews`).
- [EmptyState](../../../components/common/EmptyState.tsx) — rendered when there are zero reviews.
- [InlineLoader](../../../components/common/InlineLoader.tsx) — rendered in the histogram card and the table area while loading.
- Local presentational components defined inline in the page file: `StarRow` (rating stars), `Avatar` (customer initial), `CommentCell` (truncate/expand comment + tag pills).

## Data & API
Live API via [services/driverApp.ts](../../../services/driverApp.ts):

- `fetchDriverReviews(50)` → **GET `/driver/reviews?per_page=50`** (the view calls it with `perPage = 50`; default in the service is 20). Returns `DriverReviewsResponse` = `{ reviews: DeliveryReviewRecord[], pagination, summary: { total, average, distribution } }`. Server pagination metadata is returned but not used — all 50 rows are handed to the client-side `DataTable`, which does its own paging.

All requests go through the driver-app client base `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`) with `Authorization: Bearer <token>` and the `X-Tenant-Domain` header from the auth session.

`normalizeOrderNumber` is imported from [services/orders.ts](../../../services/orders.ts) to format the order reference; copy/labels come from `useTranslator()` ([services/i18n.ts](../../../services/i18n.ts)) for the loading/empty messages (`common.loading`, `common.empty`).

There is **no polling** — data is fetched once on mount via `useEffect(() => void load(), [load])`. There is no manual refresh control on the page.

## State & interactions
- `data: DriverReviewsResponse | null`, `isLoading: boolean`, `error: string | null`.
- Derived: `summary`, `reviews`, `total`, `average`, `fiveStarCount`, `negativeCount`, and the memoized `columns`.
- User interactions are limited to the `DataTable` itself (sort by header, search, change page / page size, export CSV) and the per-row **More/Less** toggle inside `CommentCell` (`stopPropagation` so it doesn't trigger any row handler). No row click, edit mode, bulk actions, view-mode toggle, or deep links.

## Dialogs & modals
None. This page launches no dialogs or modals.

## Empty, loading & error states
- **Loading** — while the first load runs (`isLoading && !data`), the histogram card shows `InlineLoader` with `t('common.loading')`; the table area shows `InlineLoader` while `isLoading && reviews.length === 0`.
- **Empty** — when the fetch succeeds with zero rows, the table area renders `EmptyState` with `t('common.empty')`. (`DataTable` also carries its own `noRowsMessage="No reviews to display"` for the in-table empty case, e.g. after a search filters everything out.) The Average rating card reads "—" (not "0.0") and hides its stars in this state; the other stat cards and the histogram still render with zeroed values.
- **Error** — on a thrown error, `error` is set (falling back to "Could not load reviews.") and shown in the rose banner above the stat cards; the rest of the page renders with whatever (possibly null) data is present.

## File map
This page is a single self-contained file — it has no dedicated sub-folder. All helpers (`StarRow`, `Avatar`, `CommentCell`) live inline in `DriverReviewsView.tsx`. It composes only shared `components/common/*` primitives and the `services/driverApp` client.

```
views/tenant/driver/
  DriverReviewsView.tsx   ← this page (header, stats, histogram, DataTable)
```

## Notes
- The four stat cards mirror the merchant Drivers-page header pattern (avg / total / five-star / negative), added in the audit noted in the file's top comment; the histogram is kept above the table so the distribution is still visible at a glance.
- "Negative reviews" is defined as 1-star + 2-star counts — there is no separate API field for it; it's computed client-side from `summary.distribution`.
- The list is hard-capped at 50 rows (`fetchDriverReviews(50)`); the response's `pagination`/server paging is ignored in favor of `DataTable`'s client-side pagination, so a driver with more than 50 reviews only sees the most recent page the API returns.
- No write path: this is a consumption-only surface. Reviews are created elsewhere (customer-side / public tracking flow); the driver cannot respond here.
