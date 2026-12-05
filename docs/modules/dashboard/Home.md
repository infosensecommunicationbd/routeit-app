# Dashboard home

> Module: `dashboard` · Source: [views/dashboard/home/DashboardHome.tsx](../../../views/dashboard/home/DashboardHome.tsx) · Route: `/dashboard` (index) · Documented from current code

## Route(s)
- `/dashboard` (index route) — tenant subdomain ; wrapped in `ActiveBranchProvider` + `DashboardLayout`, gated by `ActorGuard` for `tenant_merchant` / `merchant_owner` (a logged-in customer or driver hitting `/dashboard/*` is bounced to their own portal). See the `/dashboard` route group in [App.tsx](../../../App.tsx).

## Purpose
The landing screen a merchant (owner / dispatcher) sees after signing in to the operations dashboard. It is an at-a-glance operational overview: today's deliveries, revenue, fleet status, support load, and a derived alerts/insights panel — all stitched together from live tenant data. Every card and list deep-links into the matching full-page view (`/dashboard/orders`, `/dashboard/deliveries`, `/dashboard/drivers`, `/dashboard/support`, `/dashboard/payments`, `/dashboard/analytics`).

It also surfaces a first-run onboarding checklist that walks a new tenant through account setup, dismissible and persisted in `localStorage`.

## Layout & on-screen sections
Top to bottom (all inside `<div className="dashboard-page min-h-screen">`):

1. **Quick actions bar** (`QuickActions`) — four small pill buttons: "Add order", "Add driver", "Add customer", "Add support ticket".
2. **Onboarding checklist** (`OnboardingChecklist`) — only when not dismissed. Collapsible card with a 0/7 progress bar and 7 setup steps, each a checkbox + deep-link.
3. **Metric cards** (`MetricCards`) — 4-up responsive grid: Active deliveries, Completed today, Pending deliveries, Today's revenue. Each is a clickable gradient card with an up/down delta and a decorative sparkline.
4. **Performance metrics** (`PerformanceMetrics`) — 4-up grid of conic-gradient progress rings: Avg delivery time, Customer satisfaction, Driver efficiency, Order growth.
5. **Three-column panel row** (`lg:grid-cols-3`): `RecentActivity` (recent orders), `ActiveDrivers` (on-duty fleet), `RecentTickets` (open support tickets).
6. **System alerts row** (`SystemAlerts`) — full-width, two side-by-side cards: "System alerts" (derived warnings/criticals) and "Operational insights" (info/success signals + "Open analytics" link).

Three modals render at the bottom of the tree, mounted on demand: `AddDriverModal`, `AddCustomerModal`, and `CreateTicketModal`.

## Components used
Home-folder children:
- [QuickActions](../../../views/dashboard/home/components/QuickActions.tsx) — action pill row.
- [OnboardingChecklist](../../../components/common/OnboardingChecklist.tsx) — shared "Getting started" card (also used by customer & driver); merchant setup steps come from `onboardingSteps` in [constants.ts](../../../views/dashboard/home/constants.ts), state from [useOnboardingChecklist](../../../components/common/useOnboardingChecklist.ts).
- [MetricCards](../../../views/dashboard/home/components/MetricCards.tsx) — clickable stat cards (`navigate(metric.link, { state })`).
- [PerformanceMetrics](../../../views/dashboard/home/components/PerformanceMetrics.tsx) — progress-ring KPIs.
- [RecentActivity](../../../views/dashboard/home/components/RecentActivity.tsx) — last 5 orders.
- [ActiveDrivers](../../../views/dashboard/home/components/ActiveDrivers.tsx) — up to 5 online/available/busy drivers.
- [RecentTickets](../../../views/dashboard/home/components/RecentTickets.tsx) — up to 5 open tickets.
- [SystemAlerts](../../../views/dashboard/home/components/SystemAlerts.tsx) — derives alerts + insights via `buildAlerts(...)`, and also consumes the account-security snapshot (`security` / `securityError` props) so a failed security fetch reads as "couldn't load" rather than a falsely-reassuring "No active alerts".

Shared components:
- [ProfileAvatar](../../../components/common/ProfileAvatar.tsx) — driver avatars in `ActiveDrivers`.

Cross-module dialogs (imported, not from the home folder):
- [AddDriverModal](../../../views/dashboard/drivers/dialogs/AddDriverModal.tsx)
- [AddCustomerModal](../../../views/dashboard/customers/dialogs/AddCustomerModal.tsx)
- [CreateTicketModal](../../../views/dashboard/support/dialogs/CreateTicketModal.tsx)

This page does **not** use `DataTable`, `MapContainer`, `EmptyState`, or `InlineLoader` — lists render their own skeletons / empty text inline.

## Data & API
All metrics are derived from **live** tenant API calls fired once on mount (`useEffect`, no polling). Helpers live in [services/orders.ts](../../../services/orders.ts), [services/drivers.ts](../../../services/drivers.ts), [services/support.ts](../../../services/support.ts), [services/customers.ts](../../../services/customers.ts), [services/securityAlerts.ts](../../../services/securityAlerts.ts).

| Call | Method + path | Used for |
|------|---------------|----------|
| `fetchOrders({ per_page: 5, sort_by: created_at, sort_dir: desc })` | `GET /platform/merchant/orders` | Recent orders list |
| `fetchOrders({ status: 'pending', per_page: 1 })` | `GET /platform/merchant/orders` | Pending deliveries count (`pagination.total`); also part of the Active-deliveries sum |
| `fetchOrders({ status: 'delivered', per_page: 100, page })` — paged through the today+yesterday window | `GET /platform/merchant/orders` | Today's/yesterday's revenue, completed counts, avg delivery time |
| `fetchOrders({ status: 'assigned' \| 'picked_up' \| 'in_transit', per_page: 1 })` | `GET /platform/merchant/orders` | Active deliveries count = `pending + assigned + picked_up + in_transit` (matches the Deliveries "Active" filter) |
| `fetchOrders({ per_page: 100, page })` — paged through the last 14 days | `GET /platform/merchant/orders` | Order-growth 7-day windows + `SystemAlerts` order signals |
| `fetchDrivers({ per_page: 50, sort_by: status, sort_dir: asc })` | `GET /platform/merchant/drivers` | Active driver list |
| `fetchDriverStats()` | `GET /platform/merchant/drivers/stats` | Online count, fleet on-time %, fallback avg rating |
| `fetchMerchantTickets({ per_page: 20, sort_by: updated_at, sort_dir: desc })` | `GET /platform/merchant/support-tickets` | Recent tickets + ticket alerts |
| `fetchCustomerStats()` | `GET /platform/merchant/customers/stats` | Customer satisfaction (`avg_rating`) |
| `fetchSecuritySummary()` | `GET /auth/security-summary` | Account-security snapshot for the `SystemAlerts` panel (2FA status, recovery codes, last login, failed attempts) |

The seven order calls (recent + the per-status counts + the paged delivered today+yesterday window + the paged 14-day growth window) are batched in `refreshDashboardOrders()` via `Promise.all`. The delivered and growth fetches page through created_at-desc results until the needed window is fully covered (stopping at the last page or the first row older than the cutoff), so the "vs yesterday" and order-growth deltas aren't computed from a truncated first page. Driver list + driver stats are batched together; each call catches its own error and degrades to `[]` / `null`. Derived KPIs (revenue deltas, avg delivery duration from `created_at`→`updated_at`, order-growth %, satisfaction, efficiency) are computed client-side from these payloads — see `computeDelta` / `formatCurrency` in [constants.ts](../../../views/dashboard/home/constants.ts). No refetch interval; data is a point-in-time snapshot until the page remounts.

## State & interactions
- **Onboarding** — `completedSteps` is a union of `manualSteps` (string[] from `localStorage` key `routeit_onboarding_steps`, toggled by the user) and `autoCompletedSteps` (derived via `useMemo` from live API data already loaded on mount). Three steps auto-detect without user action: `profile` (merchant settings has a non-empty `business_name` + `address`), `driver` (fetched driver list has at least one record), `order` (week orders or pending orders count > 0). The remaining four steps (locations, payment, team, notifications) remain manual toggles. `showOnboarding` reads `routeit_onboarding_dismissed` from localStorage. When all 7 steps are completed the checklist auto-dismisses after 800ms and sets the dismissed flag. `onboardingExpanded` controls collapse. Dismiss (X) hides it and persists the flag.
- **Loading flags** — `isLoadingOrders`, `isLoadingDrivers`, `isLoadingTickets` drive the per-panel skeletons.
- **Deep links** — metric cards navigate with router `state`: Active deliveries → `/dashboard/deliveries` `{ filter: 'active' }`; Completed today → `{ filter: 'delivered' }`; Pending deliveries → `{ filter: 'pending' }`; Today's revenue → `/dashboard/payments`. Panel rows deep-link to the clicked item: `RecentActivity` → `/dashboard/orders/:id`, `ActiveDrivers` → `/dashboard/drivers/:id`, `RecentTickets` → `/dashboard/support` with `{ openTicketId }` state (support has no `:id` route; `SupportView` reads the state and pre-selects that ticket). Rows are keyboard-operable (`role="button"`, Enter/Space). "View all" links go to `/dashboard/orders|drivers|support`.
- **Quick actions** — "Add order" → `navigate('/dashboard/orders/create-advanced')`; "Add driver" / "Add customer" / "Add support ticket" open the in-page modals (`AddDriverModal`, `AddCustomerModal`, `CreateTicketModal`).
- No filters, view-mode toggles, bulk actions, or amber edit-mode on this page.

## Dialogs & modals
- **AddDriverModal** — opened by `showAddDriver`. On successful add, closes and navigates to `/dashboard/drivers`. (Shared from the drivers module.)
- **AddCustomerModal** — controlled by `showAddCustomer` via `showAddModal` / `setShowAddModal` props. (Shared from the customers module.)
- **CreateTicketModal** — opened by `showCreateTicket`. On successful submit, posts the ticket, resets the draft, closes, and refreshes the Support tickets card in place via `loadTickets()`. (Shared from the support module.)

Only the "Add order" quick action routes to a dedicated page (`create-advanced` order wizard); "Add driver", "Add customer", and "Add support ticket" all open the in-page modals above.

## Empty, loading & error states
- **Loading**: `RecentActivity` renders 3 pulsing skeleton rows; `ActiveDrivers` and `RecentTickets` show "Loading drivers…" / "Loading tickets…" text.
- **Empty**: `RecentActivity` → "No orders yet"; `ActiveDrivers` → "No drivers currently active."; `RecentTickets` → "No open tickets. All clear!"; `SystemAlerts` → "No active alerts" / "No insights right now" when no thresholds trip.
- **KPI fallbacks**: performance rings show "-" with no unit when the underlying value is 0/unavailable; deltas fall back to neutral "-" / "New" (see `computeDelta`).
- **Errors**: each fetch has its own `.catch` that `console.error`s and degrades gracefully — drivers/stats resolve to `[]`/`null`, ticket and customer-stat failures simply leave those sections empty. There is no full-page error UI.

## File map
`views/dashboard/home/`
- `DashboardHome.tsx` — the page (this doc).
- `constants.ts` — `onboardingSteps`, `formatCurrency`, `computeDelta`, `formatTime`, `getStatusColor`, and the vehicle icons (`BikeIcon`/`CarIcon`/`VanIcon`/`TruckIcon`).
- `components/`
  - `QuickActions.tsx`, `OnboardingChecklist.tsx`, `MetricCards.tsx`, `PerformanceMetrics.tsx`, `RecentActivity.tsx`, `ActiveDrivers.tsx`, `RecentTickets.tsx`, `SystemAlerts.tsx` — all rendered by the page.

The folder no longer carries any orphaned files: the page imports its three modals (`AddDriverModal`, `AddCustomerModal`, `CreateTicketModal`) from the `drivers/`, `customers/`, and `support/` modules, so there is no `home/dialogs/` folder and no unimported `home/components/` files.

## Notes
- Everything on the page is now live API data — there is no mock/static data path. Older "sample dashboard" content has been replaced by the derived metrics described above.
- No polling: the dashboard is a one-shot snapshot on mount. If near-real-time freshness is wanted, that's a TODO(api) — currently a navigation away and back is needed to refresh.
- `SystemAlerts.buildAlerts` is threshold-gated (e.g. pending backlog ≥ 5, on-time rate < 80%, urgent tickets > 0), so both alert columns can be legitimately empty when operations are healthy.
