# Admin dashboard

> Module: `admin` · Source: [views/admin/AdminDashboardView.tsx](../../../views/admin/AdminDashboardView.tsx) · Route `/admin` (index) — apex, `platform_admin` only · Documented from current code

## Route(s)
- `/admin` (index route) — apex domain (routeit.live), not a tenant subdomain; gated by `<ActorGuard allowedActors={['platform_admin']} loginPath="/admin/login" />` and rendered inside `AdminLayout` via `<Outlet />`. `AdminLayout` keeps a redundant defence-in-depth check that bounces to `/admin/login` when `routeit_auth_actor_type !== 'platform_admin'`. The API additionally requires `platform.dashboard.view`.

## Purpose
The estate-wide picture: order volume, value, merchant count, drivers online, and everything currently waiting on an admin.

This page was a static placeholder until phase two — three cards reading "Platform access enabled" and "Use sidebar menus", with no data call of any kind. It now aggregates across every merchant.

Two facts about those numbers shape the whole page:

- **Merchants bill in their own currency**, so value is never summed into one figure. The headline tile shows the largest currency and names it; a table below lists every currency separately.
- **Numbers are assembled by visiting each merchant's database in turn.** One that is unreachable is skipped so the rest of the page still works — and the page says so, because a total quietly missing three merchants looks exactly like a correct total.

## Layout & on-screen sections
1. **Page header** — shared [AdminPageHeader](../../../views/admin/components/AdminPageHeader.tsx) naming the active merchant count, the trailing window, and the clock the figures use; a relative "Updated *n*m ago" stamp and a `Refresh` button that bypasses the server cache.
2. **Degraded notice** (conditional) — [DegradedNotice](../../../views/admin/components/DegradedNotice.tsx), listing merchants that could not be reached.
3. **KPI row** — four stat tiles: orders, gross merchandise value, merchants (with a signup sparkline), drivers online.
4. **Waiting on you** — one tile per admin queue (open tickets, pending payouts), each linking to the page that clears it. Filtered to the queues this admin can act on.
5. **Value by currency** — every currency with its current period, previous period, and change.
6. **Secondary row** — customers, new merchants in 7 days, previous-period orders.

### Reading the tiles
- **Delta**: direction is carried by an arrow and a sign as well as colour, so it survives colour-blind vision and greyscale. A delta of `null` renders as "No comparison" rather than +100% — when the previous period was zero there is no percentage to state.
- **Sparkline**: 30 daily merchant signups, zero-filled. Without zero-fill a quiet week compresses into a shorter line and reads as growth. Only the trailing point is marked.
- **Queue counts**: `—` when a count could not be read. A queue tile showing `0` claims nothing is waiting, and an unreadable table is not evidence for that.
- **Clock**: day boundaries are UTC. A cross-merchant "today" has no single answer, so the header names the clock rather than leaving it implicit.

## Components used
- [AdminPageHeader](../../../views/admin/components/AdminPageHeader.tsx)
- [AdminStatCard](../../../views/admin/components/AdminStatCard.tsx) — the tile, its delta chip, and the `Sparkline`; also exports `compactNumber`.
- [DegradedNotice](../../../views/admin/components/DegradedNotice.tsx)
- [InlineLoader](../../../components/common/InlineLoader.tsx)
- `formatCentsAsCurrency` from [utils/money](../../../utils/money.ts) — never `formatUsd`, since the currency varies per row.

## Data & API
Service: [services/platformMetrics.ts](../../../services/platformMetrics.ts).

- `GET /platform/admin/metrics/overview` — `fetchPlatformOverview`. Cached five minutes server-side; `?fresh=1` recomputes, which is what `Refresh` sends.

Server-side the work is done by `PlatformMetricsService`, which fans out across merchants rather than issuing one `GROUP BY tenant_id`. That is slower and it is the version that stays correct once each merchant has its own database. Each merchant is isolated in its own try/catch and counted in `degraded`.

**No polling** — the page loads once and refreshes on demand. The underlying figures move on a five-minute cache, so a poll would mostly re-render identical numbers.

## State & interactions
- `data` / `loading` / `refreshing` / `error` — `refreshing` is tracked apart from `loading` so a manual refresh updates in place instead of collapsing the page back to a spinner.
- `queues` — built from the payload and filtered by `adminCan`, so an admin only sees the queues they can act on.
- `headlineGmv` / `otherCurrencies` — the largest currency and the count of the rest.

## Empty, loading & error states
- **Loading** — a full-card `InlineLoader` reading "Gathering numbers from every merchant…", shown only on first load.
- **Error** — rose banner with `Retry`; any previously loaded figures stay on screen.
- **Degraded** — amber notice naming the merchants excluded from the totals, pointing at system health for the reason.
