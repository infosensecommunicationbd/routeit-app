# Driver notifications

> Module: `driver` · Source: [views/tenant/driver/DriverNotificationsView.tsx](../../../views/tenant/driver/DriverNotificationsView.tsx) · Route `/driver/dashboard/notifications` · Documented from current code

## Route(s)
- `/driver/dashboard/notifications` — tenant driver surface, nested under `/driver/dashboard` (`DriverDashboardLayout`). Gated by `<ActorGuard allowedActors={['tenant_driver']} loginPath="/driver/login" />` in [App.tsx](../../../App.tsx) (route line 454). Non-driver actors are redirected to the driver login.

## Purpose
The in-app notification center for a signed-in driver. It lists every notification the backend has written for the current user (order assignments, delivery updates, payment/payout events, document review outcomes, etc.), lets the driver filter by type, mark items read, and click through to the relevant deep link.

Everything merchant staff do to the driver's own record arrives here too: a vehicle or document decision, a branch decision, account verification, and — since the reviewer's "drivers barely get any notification" report — a plain edit of their details (naming only the fields whose value actually changed: name, email, phone, vehicle, zones, branch, home location; merchant-internal fields such as dispatcher notes and tags never notify), a dispatch status forced from the merchant side, a staff password reset, a payout-method verification decision, and a suspension or reinstatement. Each links to the page where the driver can see the result.

`DriverNotificationsView` is a one-line wrapper — it renders the shared [components/notifications/NotificationsPage](../../../components/notifications/NotificationsPage.tsx) with no driver-specific props. The same `NotificationsPage` backs the merchant (`/dashboard/notifications`) and customer notification pages, because the underlying API is recipient-scoped (`$request->user()`), so all three actors share one component and one client.

## Layout & on-screen sections
Top to bottom (rendered by `NotificationsPage`, centered `max-w-4xl` column):

1. **Action row** — an `N unread` pill (brand `#2548AB`) and a `Mark all as read` button, both shown only when `unreadCount > 0`.
2. **Error banner** — rose-bordered box shown only when a load fails.
3. **Filter tabs** — a pill group rendered only when there is more than one chip. Chips are derived from the actual notification rows present (`all` plus one per distinct `type`), each non-`all` chip showing a per-type count. Old hard-coded "Orders / Deliveries / Payments / Drivers" lists were dropped in favor of this data-driven set.
4. **Notifications list** — a bordered card containing a divided list of rows. Each row shows a type-colored icon, title (bold when unread), optional body, relative timestamp, a friendly-type pill, and an unread dot. Unread rows get a `bg-blue-50/40` tint.
5. **Summary footer** — `Showing X of Y notifications`.

## Components used
This page composes no child components; it is entirely self-contained inside `NotificationsPage`. Notable elements:
- [components/notifications/NotificationsPage](../../../components/notifications/NotificationsPage.tsx) — the shared full-page notification center (the only thing the wrapper renders).
- Inline `getNotifIcon(type)` helper in `NotificationsPage` maps each notification `type` to a colored SVG badge (`order`, `delivery`, `payment`, `driver`, `document_review_required`, `document_verified`, `document_rejected`, plus a generic bell fallback).
- No shared `DataTable` / `MapContainer` / `EmptyState` / `InlineLoader` — the list, empty state, and loading state are all hand-rolled markup.

## Data & API
Backed by the live API client [services/notifications.ts](../../../services/notifications.ts) (base URL from `VITE_ROUTEIT_API_BASE_URL`, default `http://routeit-api.test/api`). All calls are bearer-authorized and add `X-Tenant-Domain` plus a `tenant_id` query/body param when the session carries a tenant.

- `GET /notifications?limit=100&tenant_id=<id>` via `fetchNotifications(100)` — fetches the rows on mount.
- `POST /notifications/{id}/mark-read` via `markNotificationRead(id)` — marks a single row read on click.
- `POST /notifications/mark-all-read` via `markAllNotificationsRead()` — marks everything read.

Responses are unwrapped through `parseApiEnvelope` (`{ success, data, message }` envelope). **No polling** — the page loads once via `useEffect(load)`; there is no interval or websocket refresh, so new notifications appear only on next mount/navigation. Data is fully live, not mock. Timestamps are rendered relative via [utils/relativeTime.ts](../../../utils/relativeTime.ts) (`just now` / `5m ago` / `2h ago` / `3d ago` / `2w ago`, then a short date past ~30 days).

## State & interactions
- `notifications` (`NotificationView[]` = `ApiNotification & { displayTime }`), `isLoading`, `loadError`, `activeFilter` (defaults `'all'`).
- `filters` and `filteredNotifications` are memoized; `unreadCount` is derived.
- **Filter tabs** set `activeFilter`; the list re-filters client-side by `type`.
- **Mark all as read** — optimistically flips every row to read, calls `markAllNotificationsRead()`, and re-`load()`s on failure to resync.
- **Row click** (`handleClick`) — optimistically marks that row read (`markAsRead` → `markNotificationRead`), then `navigate(n.link)` if the notification carries a `link` (deep-link into the relevant dashboard section). A failed mark re-`load()`s.
- No view-mode toggle, no bulk-select, no amber edit-mode on this page.

## Dialogs & modals
None. This page launches no dialogs or modals — interaction is limited to filtering, mark-read, and click-through navigation.

## Empty, loading & error states
- **Loading** — first load shows the empty-state card with a bell badge and `Loading…` (subtext blank) until rows arrive (`isLoading` true, list still empty).
- **Empty** — when no rows match the active filter, the card shows the bell badge, `No notifications`, and `You're all caught up!`.
- **Error** — a load failure renders the rose error banner with the error message (`Could not load notifications.` fallback) above the tabs; the list area falls back to its empty card.

## File map
- [views/tenant/driver/DriverNotificationsView.tsx](../../../views/tenant/driver/DriverNotificationsView.tsx) — thin wrapper, renders `<NotificationsPage />`.
- [components/notifications/NotificationsPage.tsx](../../../components/notifications/NotificationsPage.tsx) — the entire shared UI and logic (the only file under `components/notifications/`).
- [services/notifications.ts](../../../services/notifications.ts) — API client (`fetchNotifications`, `markNotificationRead`, `markAllNotificationsRead`, `ApiNotification` types).
- [utils/relativeTime.ts](../../../utils/relativeTime.ts) — relative timestamp formatter.

## Notes
- The driver, merchant ([views/dashboard/NotificationsView.tsx](../../../views/dashboard/NotificationsView.tsx)), and customer ([views/tenant/customer/CustomerNotificationsView.tsx](../../../views/tenant/customer/CustomerNotificationsView.tsx)) notification pages are all identical thin wrappers over the same `NotificationsPage`; there is no driver-only behavior here. The bell-dropdown variants ([NotificationsDropdown.tsx](../../../views/dashboard/layout/components/NotificationsDropdown.tsx), [DriverHeaderBar.tsx](../../../views/tenant/driver/layout/components/DriverHeaderBar.tsx)) reuse the same `services/notifications.ts` client.
- TODO(api) gap: there is no live refresh — consider polling or a socket if real-time unread accuracy matters, since the page only reloads on mount/navigation.
- Filter chips and their counts are computed from whatever types are currently in the inbox, so the available tabs vary per driver rather than being a fixed set.
