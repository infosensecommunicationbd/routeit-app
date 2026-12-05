# Customer home

> Module: `customer` · Source: [views/tenant/customer/CustomerDashboardHome.tsx](../../../views/tenant/customer/CustomerDashboardHome.tsx) · Documented from current code

## Route(s)
- `/customer/dashboard` (index) — tenant subdomain (`<merchant>.routeit.live`) ; gated by `ActorGuard allowedActors={['tenant_customer']}` (login redirect `/customer/login`), rendered inside `CustomerDashboardLayout`.

## Purpose
The landing page a signed-in customer (a tenant's end customer) sees after logging into the merchant storefront dashboard. It greets them by first name, surfaces their order activity at a glance (active orders, lifetime delivered/spend, saved-address count), and gives one-tap entry points into placing a new order, tracking deliveries in flight, and reviewing recent updates.

It is a read-mostly overview surface — all create/manage actions deep-link out to other customer routes (`/customer/dashboard/orders`, `/addresses`, `/support`, `/profile`). There is no in-page editing.

## Layout & on-screen sections
Top to bottom, the page renders a single column (`dashboard-page min-h-screen space-y-6`):

1. **Promo banner** — [`<PromoBanner />`](../../../views/tenant/customer/dashboardHome/components/PromoBanner.tsx). Full-bleed gradient hero strip with a merchant-published banner image, optional `NEW`/`PARCEL`/`SUPPORT` pill, two-line headline (second line accent-tinted), body copy, and a CTA. Auto-rotates through slides (default 7s, pauses on hover/focus) with prev/next chevrons and dot indicators. The whole banner is a click target when the active slide has a CTA.
2. **Greeting hero** — [`<GreetingHero />`](../../../views/tenant/customer/dashboardHome/components/GreetingHero.tsx). White card with a time-of-day greeting (`Good morning/afternoon/evening`), `"{firstName}, welcome back"` heading, a one-line subtitle that reflects the active-order count, and an `Add order` button that navigates to `/customer/dashboard/orders?action=create`.
3. **Getting started checklist** — the shared onboarding card (the same one on the merchant dashboard). An expandable "Getting started" panel with a progress bar and seven steps: complete profile, save a delivery address, add a payment method, top up wallet, place your first order, explore rewards (only when the store's loyalty program is on), and set notifications. Each step deep-links into its setup page; profile / address / first-order tick automatically from real data, the rest are manual checkboxes. Dismissible, remembers dismissal + manual ticks per browser, and auto-hides once every step is complete (so it only shows for a customer still setting up).
4. **Quick stats grid** — [`<QuickStatsGrid />`](../../../views/tenant/customer/dashboardHome/components/QuickStatsGrid.tsx). Four metric cards (`Active orders`, `Delivered`, `Saved addresses`, `Total spent`), each a `<Link>` that deep-links into a filtered orders / addresses view. Responsive `1 / 2 / 4` columns.
5. **Active orders + Recent activity row** — a `grid lg:grid-cols-5`:
   - [`<ActiveOrdersPanel />`](../../../views/tenant/customer/dashboardHome/components/ActiveOrdersPanel.tsx) (`lg:col-span-3`) — up to 4 in-progress orders as colored, status-badged rows linking to the order's track view.
   - [`<RecentActivityPanel />`](../../../views/tenant/customer/dashboardHome/components/RecentActivityPanel.tsx) (`lg:col-span-2`) — the 6 most recent order events with type icons.

## Components used
All child components are local to the page's `dashboardHome/components/` folder; no shared `DataTable` / `MapContainer` / `EmptyState` / `InlineLoader` are used here (each panel renders its own inline empty/skeleton states).

- [`PromoBanner`](../../../views/tenant/customer/dashboardHome/components/PromoBanner.tsx) — rotating tenant promo hero (self-fetches slides; see Data & API).
- [`GreetingHero`](../../../views/tenant/customer/dashboardHome/components/GreetingHero.tsx) — greeting card + `Add order` CTA (`useNavigate`).
- [`QuickStatsGrid`](../../../views/tenant/customer/dashboardHome/components/QuickStatsGrid.tsx) — metric cards built from a `QuickStat[]` prop assembled in the page.
- [`ActiveOrdersPanel`](../../../views/tenant/customer/dashboardHome/components/ActiveOrdersPanel.tsx) — active-order list; uses status maps from [`constants.ts`](../../../views/tenant/customer/dashboardHome/constants.ts).
- [`RecentActivityPanel`](../../../views/tenant/customer/dashboardHome/components/RecentActivityPanel.tsx) — activity feed; consumes `ActivityItem[]` from `buildActivity`.

Present in the folder but **not** imported by the current page: [`SavedAddressesPanel`](../../../views/tenant/customer/dashboardHome/components/SavedAddressesPanel.tsx) and [`HelpPromoCard`](../../../views/tenant/customer/dashboardHome/components/HelpPromoCard.tsx). The page does still fetch addresses for the `Saved addresses` stat tile, but the dedicated address/help panels are not rendered in the current layout.

## Data & API
The page is **live** against the customer tenant API (with a dev-only mock fallback for the orders feed). All requests carry the customer's Sanctum bearer token plus `X-Tenant-Domain`.

- [`services/orders.ts`](../../../services/orders.ts) → `fetchMyCustomerOrders({ per_page: 100 })`
  - `GET /customer/orders?per_page=100`
  - One-shot on mount (no polling). On failure **in development**, falls back to seed `mockCustomerOrders` from [`orderData.ts`](../../../views/tenant/customer/orderData.ts) so the dashboard isn't blank; **in production** a failed load replaces the stats grid + active/activity panels with an error + **Try again** card instead of fabricated figures. Rows are mapped to the 4 UI status buckets by `apiOrderToLocal` in [`helpers.ts`](../../../views/tenant/customer/dashboardHome/helpers.ts).
- [`services/addresses.ts`](../../../services/addresses.ts) → `fetchAddresses()`
  - `GET /auth/addresses`
  - One-shot on mount, drives the `Saved addresses` stat count. On failure the stat just stops at `-` (no fallback data).
- [`services/promotions.ts`](../../../services/promotions.ts) — called inside `PromoBanner`, not the page:
  - `GET /customer/promotions` — slide list + tenant master switch (`enabled`). On any error returns `{ enabled: true, slides: [] }` so the compile-time `DEFAULT_IMAGE_SLIDES` stay.
  - `POST /customer/promotions/{id}/impression` — fire-and-forget, once per slide first shown.
  - `POST /customer/promotions/{id}/click` — fire-and-forget on CTA tap before navigation.

No polling anywhere on this page. The promo banner uses a `window.setTimeout` slide-rotation timer (default `rotateMs = 7000`), which is presentation only — not a data refetch.

## State & interactions
Page-level state in `CustomerDashboardHome`:
- `savedAddresses` / `addressesLoaded` — address fetch result + load flag (stat shows `-` until loaded).
- `orders` — customer order list (API or mock).
- `customerName` — first token of the session user's name (`getAuthSession`), memoized.
- Derived (memoized): `metrics` (`active` / `delivered` / `totalSpent`), `activeOrders` (filtered + date-sorted), `activity` (via `buildActivity`), and the `quickStats` array.

Interactions / deep-links:
- `Add order` (hero button and empty-state CTA) → `/customer/dashboard/orders?action=create`.
- Stat cards → `/customer/dashboard/orders?filter=active`, `?filter=delivered`, and `/customer/dashboard/addresses`.
- Active-order row → `/customer/dashboard/orders/{orderNumber}?track=1` (order number URL-encoded).
- Activity item → `/customer/dashboard/orders/{orderNumber}?track=1` (`View` link).
- `All orders` / `View all` panel headers → `/customer/dashboard/orders` (filtered or unfiltered).
- Promo banner: hover/focus pauses rotation; prev/next/dots stop propagation; banner click fires `recordPromotionClick` then navigates (`ctaTo`) or opens a new tab (`ctaHref`).

No filters, view-mode toggles, bulk actions, or amber edit-mode on this page.

## Dialogs & modals
None. This page launches no dialogs or modals — every action is a route navigation. (Order creation, tracking, etc. live on the destination routes.)

## Empty, loading & error states
- **Orders fetch fails** → in development, falls back to `mockCustomerOrders`; in production the stats grid + active/activity panels are replaced by "Couldn't load your orders" + a **Try again** button (never fabricated orders).
- **Addresses fetch fails / pending** → the `Saved addresses` stat shows `-` (treated as unknown, not a false `0`) until `addressesLoaded`; on success it shows the count.
- **No active orders** → `ActiveOrdersPanel` shows an empty state ("No active orders right now" + an `Add order` CTA).
- **No activity** → `RecentActivityPanel` shows "No activity yet.".
- **Promo banner**: tenant master switch off (`enabled === false`) or no slide → the component returns `null` and the section collapses cleanly; backend returning empty-but-enabled keeps the compile-time default slides.
- No spinner/skeleton on the page body itself — panels render their own empty states and the address-stat falls back to `-`. (The unused `SavedAddressesPanel` does carry a pulse skeleton, but it is not mounted here.)

## File map
```
views/tenant/customer/
  CustomerDashboardHome.tsx        # the page (this doc)
  orderData.ts                     # CustomerOrder type + mockCustomerOrders seed
  dashboardHome/
    helpers.ts                     # apiOrderToLocal, buildActivity, formatCurrency/Relative, greetingFor
    types.ts                       # ActivityItem, QuickStat
    constants.ts                   # STATUS_LABELS / STATUS_BADGES / STATUS_BORDER maps
    components/
      PromoBanner.tsx              # rotating tenant promo hero (rendered)
      GreetingHero.tsx             # greeting + Add order CTA (rendered)
      QuickStatsGrid.tsx           # 4 metric link-cards (rendered)
      ActiveOrdersPanel.tsx        # in-progress order list (rendered)
      RecentActivityPanel.tsx      # recent order events feed (rendered)
      SavedAddressesPanel.tsx      # saved-address list panel (NOT mounted by current page)
      HelpPromoCard.tsx            # support/profile promo card (NOT mounted by current page)
```

## Notes
- Current design is a 4-section single column: PromoBanner → GreetingHero → QuickStatsGrid → (ActiveOrders | RecentActivity). The `SavedAddressesPanel` and `HelpPromoCard` files still exist but are not wired into the layout — older docs that describe a saved-addresses or help card on the home page are stale.
- `Total spent` and `Delivered` are derived purely client-side from the fetched order list (sum of `delivered` order totals); there is no dedicated metrics endpoint.
- `fetchMyCustomerOrders` is called with `per_page: 100`, so metrics reflect at most the first 100 orders. There is no pagination on this page. When the response pagination reports more lifetime orders than the fetched page (`ordersCapped`), the `Delivered` and `Total spent` tiles append a `recent 100` qualifier (`Showing recent 100` / `(recent 100)`) instead of silently presenting the truncated figure as an all-time total.
- The orders feed has a dev-only mock fallback (`mockCustomerOrders`); addresses and promotions do not (they degrade to `-` / collapsed banner respectively).
