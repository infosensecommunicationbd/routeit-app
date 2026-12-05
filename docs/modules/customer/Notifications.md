# Customer notifications

> Module: `customer` · Source: [views/tenant/customer/CustomerNotificationsView.tsx](../../../views/tenant/customer/CustomerNotificationsView.tsx) · Route `/customer/dashboard/notifications` · Documented from current code

## Route(s)
- `/customer/dashboard/notifications` — tenant subdomain (customer dashboard) ; nested under `CustomerDashboardLayout` inside an `ActorGuard allowedActors={['tenant_customer']}` (login path `/customer/login`). See [App.tsx](../../../App.tsx) lines 459–478.

## Purpose
The notification center for a signed-in tenant **customer**. It lists in-app notifications addressed to the current user (order updates, delivery progress, payment events, etc.), lets them filter by type, mark items read, and click through to the linked surface.

`CustomerNotificationsView` is a one-line wrapper — it renders the shared [`NotificationsPage`](../../../components/notifications/NotificationsPage.tsx) with no props. The exact same component backs the merchant `/dashboard/notifications` and driver `/dashboard/notifications` surfaces, because the underlying API resolves the recipient from `$request->user()`, so a single client/page serves all three actors.

## Layout & on-screen sections
Top-to-bottom (all rendered by `NotificationsPage`, centered in a `max-w-4xl` column):

1. **Action bar** — an unread count pill (`{n} unread`, brand blue `#2548AB`) and a `Mark all as read` button. Both only appear when `unreadCount > 0`.
2. **Error banner** — a rose banner with the load-error message, shown only when `loadError` is set.
3. **Filter tabs** — a segmented chip row (`All`, then one chip per notification type actually present). Each non-`all` chip shows a per-type count. Only renders when more than one filter exists (i.e. there is at least one typed row).
4. **Notifications list** — a bordered card. Each row shows a type-colored icon, the title (bold when unread), an optional body line, a relative timestamp, a capitalized friendly-type pill, and a blue unread dot. Unread rows get a faint blue tint (`bg-blue-50/40`). Clicking a row marks it read and navigates to its `link` (if any).
5. **Summary footer** — `Showing {filtered} of {total} notifications`.

## Components used
- [`NotificationsPage`](../../../components/notifications/NotificationsPage.tsx) — the entire page body. Self-contained; it does not pull in shared `DataTable` / `MapContainer` / `EmptyState` / `InlineLoader`. Icons are inline SVGs (`getNotifIcon` switch on `type`), and the empty/loading state is a bespoke inline block rather than the shared `EmptyState`.

## Data & API
Consumes [services/notifications.ts](../../../services/notifications.ts). All calls are authorized (Bearer token from `getAuthSession()`), send `X-Tenant-Domain` when a tenant domain is present, and pass `tenant_id` when available.

- `fetchNotifications(100)` → **GET** `/notifications?limit=100&tenant_id=<id>` — loaded once on mount via `useEffect`. Returns `{ notifications, unread_count }`.
- `markNotificationRead(id)` → **POST** `/notifications/{id}/mark-read` (body `{ tenant_id }`) — fired on row click.
- `markAllNotificationsRead()` → **POST** `/notifications/mark-all-read` (body `{ tenant_id }`) — fired by the `Mark all as read` button.

Base URL: `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`).

**Live, not mock.** There is **no polling** — the list is fetched once on mount; mark-read mutations update local state optimistically and only re-fetch (`load()`) if the API call throws. Timestamps are rendered with [`formatRelativeTime`](../../../utils/relativeTime.ts) (`just now / Ns / Nm / Nh / Nd / Nw ago`, then a `Mon D` date past ~30 days).

## State & interactions
- `notifications: NotificationView[]` — rows from the API, each augmented with a precomputed `displayTime`.
- `isLoading`, `loadError` — fetch lifecycle flags.
- `activeFilter: string` — current chip, default `'all'`.
- **Derived:** `filters` (built from the distinct `type`s present, not a static list, so chips never go stale as new event types ship), `filteredNotifications`, `unreadCount`.

User actions:
- **Click a row** → optimistic `markAsRead(id)` + `navigate(n.link)` when `link` is set (deep-link into the dashboard).
- **Mark all as read** → optimistic flip of every row to read, then the API call.
- **Filter chip** → sets `activeFilter`; `'all'` shows everything, otherwise filters by exact `type`.

`friendlyType()` maps raw type keys (`document_review_required`, `order`, `delivery`, `payment`, `driver`, etc.) to friendly labels, falling back to the underscore-replaced raw string for unknown types.

## Dialogs & modals
None. The page is list-only; click-through is a route navigation, not a modal.

## Empty, loading & error states
- **Loading:** the list card shows a bell icon with `Loading…` (the empty block is reused, with the caught-up subtext suppressed while `isLoading`).
- **Empty:** same block renders `No notifications` / `You're all caught up!`.
- **Error:** a rose banner above the tabs shows `loadError` (the message thrown, or `Could not load notifications.`). The list still renders whatever rows it has.

## File map
This page has no folder of its own — it is a single wrapper file plus the shared component:

```
views/tenant/customer/
  CustomerNotificationsView.tsx   # thin wrapper: <NotificationsPage />

components/notifications/
  NotificationsPage.tsx           # shared full-page center (merchant + driver + customer)

services/
  notifications.ts                # API client (fetch / mark-read / mark-all-read)

utils/
  relativeTime.ts                 # formatRelativeTime
```

## Notes
- Thin-wrapper page by design: there is no customer-specific notification UI — `CustomerNotificationsView` defers entirely to `NotificationsPage`. Any change to layout/behavior happens in the shared component and affects all three actor surfaces.
- The old hard-coded `Orders / Deliveries / Payments / Drivers` filter list was replaced by data-derived chips (see the inline comment at `NotificationsPage.tsx` ~line 108).
- No real-time / polling refresh on this full inbox page today — it only reflects new events on a page (re)mount. A background refresh interval would be a future enhancement, not a current behavior.
- Separate from this page, the customer topbar notification **bell** (in [`CustomerDashboardLayout`](../../../views/tenant/customer/layout/CustomerDashboardLayout.tsx)) does fetch real notifications — via `fetchNotifications(50)` on mount, every 60s, and again when the bell is opened (mirroring the merchant layout) — and each popover row deep-links on click. Earlier builds left that bell permanently empty.
- The legacy `/customer/dashboard/tracking` route now redirects to `/customer/dashboard/orders`; notifications are unaffected but share the same dashboard shell.
