# Driver home

> Module: `driver` · Source: [views/tenant/driver/DriverDashboardHome.tsx](../../../views/tenant/driver/DriverDashboardHome.tsx) · Route `/driver/dashboard` (index) · Documented from current code

## Route(s)
- `/driver/dashboard` — tenant subdomain (`*.routeit.live`); rendered as the **index** route inside `DriverDashboardLayout`, gated by `ActorGuard allowedActors={['tenant_driver']}` (login redirect `/driver/login`). See the driver routes block in [App.tsx](../../../App.tsx) (index route at ~line 449).

## Purpose
The landing screen a signed-in driver lands on after login. It is a read-only, glanceable summary of the driver's day: a greeting, today's order counts, key performance metrics (earnings, on-time / acceptance rate, rating), the current in-progress delivery, pending payout, an at-a-glance driver score, upcoming assignments, recent activity, achievements, a referral promo, and quick links into the rest of the driver app.

No data is mutated here — every interactive element is a navigation link or opens the refer-and-earn modal. Actual delivery work (status transitions, proof of delivery) happens on `/driver/dashboard/deliveries`.

## Layout & on-screen sections
Top to bottom, all inside a single `dashboard-page space-y-4` column:

1. **`GreetingHero`** — "Good morning/afternoon/evening, {firstName} 👋" (greeting chosen by local hour) plus "Ready for today's deliveries?", a presence pill (Online / Busy / Idle / Offline — the same auto-derived status the merchant sees for this driver; display-only), and the merchant-assigned zone chips on the right.
2. **Getting started checklist** — the shared onboarding card (the same one on the merchant dashboard). An expandable "Getting started" panel with a progress bar and seven steps: complete profile, add your vehicle, verify documents, set availability, add a payout method, complete your first delivery, and set notifications. Each step deep-links into the matching settings tab (or the deliveries list); profile / vehicle / documents / first-delivery tick automatically from the driver profile, the rest are manual checkboxes. Dismissible, remembers dismissal + manual ticks per browser, and auto-hides once every step is complete (so it only shows for a driver still setting up).
3. **`HeaderStats`** — 4-up stat strip: Total today, Active, Completed, Failed (derived from today's + active orders).
4. **`StatCardsRow`** — 5 metric cards: Today's earnings (with week-to-date hint), Deliveries (lifetime delivered count — the same figure the merchant's driver detail shows), On-time rate, Acceptance rate, Rating. Each card shows a skeleton until its source request settles; until the driver has completed at least one delivery, the deliveries / on-time / acceptance / rating cards show "—" (with a "No deliveries yet" / "No ratings yet" hint) rather than the server-default 100% / 100% / 5.0.
5. **Two-column grid (`lg:grid-cols-3`)**: `CurrentDeliveryTracker` (spans 2) + `PendingPayoutCard`.
6. **Two-column grid**: `UpcomingDeliveriesCard` (spans 2) + `DriverScoreCard` (radial gauge + metric bars).
7. **Two-column grid**: `EarningsOverviewCard` (spans 2, range toggle) + `RecentActivityCard`.
8. **Half/half grid (`lg:grid-cols-2`)**: `TodaysGoalCard` + `AchievementsCard`.
9. **Half/half grid**: `ReferEarnCard` + `QuickActionsCard`.

The page renders inside the driver app shell: a persistent sidebar (Home, Deliveries, Earnings, Referrals, Support, Settings) and a top header with search, a notifications bell, and the profile menu. Live new-offer prompts and new-assignment toasts can appear over any driver page, including this one.

## Components used
All children live in [views/tenant/driver/dashboardHome/components](../../../views/tenant/driver/dashboardHome/components) unless noted:

- [GreetingHero](../../../views/tenant/driver/dashboardHome/components/GreetingHero.tsx) — in-body welcome line (page title/avatar belong to the layout header).
- [StatCardsRow](../../../views/tenant/driver/dashboardHome/components/StatCardsRow.tsx) — earnings/rates/rating cards; per-card loading skeletons.
- [CurrentDeliveryTracker](../../../views/tenant/driver/dashboardHome/components/CurrentDeliveryTracker.tsx) — active-order card; reuses [StatusProgress](../../../views/tenant/driver/deliveries/detailPanel/components/StatusProgress.tsx) and `STATUS_ORDER` from the deliveries detail panel.
- [PendingPayoutCard](../../../views/tenant/driver/dashboardHome/components/PendingPayoutCard.tsx) — brand-gradient payout summary, links to earnings.
- [UpcomingDeliveriesCard](../../../views/tenant/driver/dashboardHome/components/UpcomingDeliveriesCard.tsx) — first 6 active orders as a list.
- [DriverScoreCard](../../../views/tenant/driver/dashboardHome/components/DriverScoreCard.tsx) — SVG gauge (0–100) + 3 metric bars (acceptance, on-time, customer satisfaction).
- [EarningsOverviewCard](../../../views/tenant/driver/dashboardHome/components/EarningsOverviewCard.tsx) — big total + Today/Week/Month/All toggle (no chart — the headline total responds to the toggle).
- [RecentActivityCard](../../../views/tenant/driver/dashboardHome/components/RecentActivityCard.tsx) — up to 6 derived activity rows.
- [TodaysGoalCard](../../../views/tenant/driver/dashboardHome/components/TodaysGoalCard.tsx) — today's completed-deliveries count.
- [AchievementsCard](../../../views/tenant/driver/dashboardHome/components/AchievementsCard.tsx) — 3 badges with locked/unlocked state.
- [ReferEarnCard](../../../views/tenant/driver/dashboardHome/components/ReferEarnCard.tsx) — referral promo; opens `ReferEarnModal`.
- [QuickActionsCard](../../../views/tenant/driver/dashboardHome/components/QuickActionsCard.tsx) — 4 nav buttons (View route, Earnings, Support, Report issue).
- [HeaderStats](../../../views/tenant/driver/deliveries/pane/components/HeaderStats.tsx) — shared from the deliveries pane (not in `dashboardHome`).

Shared primitives from [dashboardHome/shared](../../../views/tenant/driver/dashboardHome/shared): `Card`/`CardHeader`, `Chip`, `IconTile`, `icons.tsx`, and `format.ts` (`currency`, `pct`, `greetingFor`, `firstNameOf`).

This page does **not** use generic `DataTable` / `MapContainer` / `EmptyState` / `InlineLoader`; it composes bespoke cards and inline empty/skeleton states.

## Data & API
The page fetches everything once on mount (single `useEffect`, no polling) via two service modules:

[services/driverApp.ts](../../../services/driverApp.ts):
- `fetchDriverEarningsSummary()` → `GET /driver/earnings/summary` — totals (today/week/month/lifetime), `pending_payout`, `paid_lifetime`, `deliveries_today`.
- `fetchDriverOrders('active')` → `GET /driver/orders?filter=active` — filtered client-side to statuses `assigned | picked_up | in_transit`.
- `fetchDriverOrders('today')` → `GET /driver/orders?filter=today` — drives the header counts.
- `fetchDriverProfile()` → `GET /driver/me` — `rating`, `acceptance_rate`, `on_time_rate`, `completed_deliveries`.

[services/referrals.ts](../../../services/referrals.ts):
- `fetchDriverReferralInfo()` → `GET /driver/referrals/info` — `code`, `link`, `reward_per_driver`, `invited`.

All requests go through `fetchWithDiagnostics` + `parseApiEnvelope` (Bearer token + `X-Tenant-Domain` header) against `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`). Money from the earnings summary is in major units (dollars). **No polling / no refetch** — the dashboard is a one-shot snapshot on mount.

Driver name for the greeting comes from `getAuthSession()?.user?.name` first, then falls back to `profile.name`.

### Derived (not from a dedicated API)
- **Driver score** = `round((acceptance_rate + on_time_rate + rating*20) / 3)`; status label thresholds Excellent ≥90 / Good ≥75 / Fair ≥60 / else "Needs work". `customerSatisfaction` is `rating*20`. The card's three bars are the same three real metrics the score averages — acceptance, on-time, and customer satisfaction.
- **Achievements** — 3 entries derived from real profile counts: First 100 deliveries (`lifetime ≥ 100`), 100 on-time (`lifetime ≥ 100 && on_time_rate ≥ 90`), Top rated (`lifetime > 0 && rating ≥ 4.5` — gated on real delivery history so the server-default 5.0 rating can't unlock it for a zero-delivery driver).
- **Recent activity** — built by merging active + today's orders (deduped), sorted newest-first by the timestamp of the status each row describes (`delivered_at` / `in_transit_at` / `picked_up_at`, falling back to `created_at`), sliced to 6, mapped through local `STATUS_MSG`/`STATUS_TYPE` tables with a `relativeTime()` formatter.

## State & interactions
Component state in `DriverDashboardHome`:
- `range` (`EarningsRange` — drives `EarningsOverviewCard`'s headline total and the Today/Week/Month/All toggle).
- `summary` + `summaryReady`, `profile` + `profileReady`, `activeOrders`, `todayOrders`, `referralInfo`.

Interactions are navigation-only:
- Range toggle (Today/Week/Month/All) in `EarningsOverviewCard` re-selects which summary total is shown.
- `CurrentDeliveryTracker`: "Call customer" (`tel:` link, disabled with no phone) and "Open route" → `/driver/dashboard/deliveries`. Empty state shows "Open deliveries".
- `QuickActionsCard` buttons → `/driver/dashboard/deliveries`, `/earnings`, `/support`, `/support?new=1`.
- `PendingPayoutCard`, `UpcomingDeliveriesCard`, `ReferEarnCard` "View all" all deep-link into their respective sub-routes.
- `ReferEarnCard` "Refer now" opens the referral modal (the only modal on the page).

No edit-mode / amber state, no bulk actions, no view-mode toggle, no filters.

## Dialogs & modals
- **[ReferEarnModal](../../../views/tenant/driver/dashboardHome/components/ReferEarnModal.tsx)** — launched by `ReferEarnCard`'s "Refer now" button. Shows the driver's referral code + invite link (both copy-to-clipboard via `CopyButton`) and a "Share invite" button using the Web Share API with a clipboard fallback. The code/link are authoritative **from the API only** — there is intentionally no client-side code generator; until `code` arrives the modal renders skeletons and disables copy/share. Closes on backdrop click, the X button, the Close button, or `Escape`.

## Empty, loading & error states
- **Loading**: `StatCardsRow` renders per-card skeletons gated on `earningsLoading` (`!summaryReady`) and `metricsLoading` (`!profileReady`); each clears as soon as its own request settles (success *or* failure) so values fall back to `0` rather than hanging. `PendingPayoutCard` shows `-` while `loading`. `EarningsOverviewCard` shows `-` until `hasTotal`. `DriverScoreCard` shows `0` until `profileReady`.
- **New driver (no history)**: once loaded, a driver with zero completed deliveries shows "—" on the on-time / acceptance / rating cards and a "New driver" score gauge (its metric bars read "—") instead of the flattering server-default metrics.
- **Empty**: `CurrentDeliveryTracker` → "No active delivery / You're all caught up" with an Open-deliveries CTA. `UpcomingDeliveriesCard` → "No upcoming deliveries". `RecentActivityCard` → "No recent activity yet.".
- **Error**: if the earnings summary or profile fails to load (the two sources that drive the headline numbers and the score), a dismissible banner appears at the top of the page with a **Retry** button that re-runs the load — so a failed load can't masquerade as a real zero day. The orders and referral fetches degrade quietly to their honest empty states. `summaryReady` / `profileReady` are set in `.finally()` so a failed request still clears the skeleton (values fall back to 0 until a successful retry). The banner and its Retry / Dismiss controls are themed for both light and dark mode, so the "couldn't load your latest dashboard data" message stays legible on a dark background.

## File map
```
views/tenant/driver/
  DriverDashboardHome.tsx          ← this page (orchestrator)
  dashboardHome/
    components/
      GreetingHero.tsx
      StatCardsRow.tsx
      CurrentDeliveryTracker.tsx
      PendingPayoutCard.tsx
      UpcomingDeliveriesCard.tsx
      DriverScoreCard.tsx
      EarningsOverviewCard.tsx
      RecentActivityCard.tsx
      TodaysGoalCard.tsx
      AchievementsCard.tsx
      ReferEarnCard.tsx
      ReferEarnModal.tsx
    data/
      driverDashboardMock.ts       ← types only (EarningsRange, Achievement, ActivityItem, ActivityType)
    shared/
      Card.tsx · Chip.tsx · IconTile.tsx · icons.tsx · format.ts
  deliveries/pane/components/HeaderStats.tsx   ← reused stat strip
```

## Notes
- **Current design is real-data first.** Earlier iterations leaned on `driverDashboardMock.ts`; today every rendered widget (earnings, payout, rates, rating, active/today orders, achievements, activity, referral) reads live API data. `driverDashboardMock.ts` now supplies *types only* (`EarningsRange`, `Achievement`, `ActivityItem`, `ActivityType`) — the placeholder data store and the never-rendered "parked" widgets (best-earning-hours, customer-feedback, weather, zone-performance) were removed.
- **Shared route source**: `CurrentDeliveryTracker` derives Distance + ETA from the shared [`useOrderRouteEta`](../../../utils/useOrderRouteEta.ts) hook (road-snapped via `services/routing`, falling back to the shared haversine estimate) — the same source the merchant Orders table, dispatcher deliveries board, and driver deliveries pane use, so the same order reads identically on every surface. No live GPS is threaded here, so it resolves the planned pickup → dropoff route. Both show `-` until the route resolves (never a fabricated number). The previous inline `~28 km/h` haversine was a private computation that disagreed with every other surface. `EarningsOverviewCard` shows the headline total for the selected range — there is no chart.
- **No polling.** Data is fetched once on mount; navigating away and back is what refreshes it (or the in-page Retry banner after a failed load).
- TODO(api): a real per-period earnings chart and a true completion-rate metric (distinct from on-time) would extend the cards above.
- **Presence heartbeat (layout-wide).** `DriverDashboardLayout` mounts [`useDriverPresenceHeartbeat`](../../../views/tenant/driver/hooks/useDriverPresenceHeartbeat.ts), which calls `sendDriverHeartbeat()` on mount, every 60 s, and again when the tab becomes visible or the connection returns. The server decays a driver with no device contact for 10 minutes to offline; browser GPS only reports on movement, so an on-duty driver sitting still used to drop off with the panel open. Beats stop with the connection or the tab, so a driver who loses internet still decays to offline. Each beat's verdict is broadcast on `DRIVER_PRESENCE_EVENT`, so the duty pill shows the server's word (a beat in flight across a toggle is discarded). Separately, `driverLocationTracker` drops browser fixes coarser than 1 km (`MAX_ACCURACY_M`) — Wi-Fi / IP lookups could place a desktop driver in the wrong neighbourhood.
