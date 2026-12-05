# Notifications

> Module: `dashboard` · Source: [views/dashboard/NotificationsView.tsx](../../../views/dashboard/NotificationsView.tsx) · Route `/dashboard/notifications` · Documented from current code

## Route(s)
- `/dashboard/notifications` — tenant merchant subdomain ; gated by `ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']}` (login redirect `/login`), rendered inside `DashboardLayout` (see [App.tsx](../../../App.tsx) line 429).

## Purpose
The notification center for merchant dashboard users. It lists every in-app notification addressed to the signed-in user (orders, deliveries, payments, driver events, document review/verify/reject events, a vehicle ready for review, a new product added to the catalog) and lets them filter by type, mark items read, and click through to the related page.

`NotificationsView` is a thin wrapper — it renders the shared [`NotificationsPage`](../../../components/notifications/NotificationsPage.tsx). The same component backs the driver and customer notification routes ([DriverNotificationsView](../../../views/tenant/driver/DriverNotificationsView.tsx), [CustomerNotificationsView](../../../views/tenant/customer/CustomerNotificationsView.tsx)) because the underlying API is recipient-scoped (`$request->user()`), so one page serves all three actor surfaces.

## Layout & on-screen sections
Top to bottom inside a centered `max-w-4xl` container:

1. **Action bar** — an `N unread` pill (brand blue `#2548AB`) and a `Mark all as read` button, both shown only when `unreadCount > 0`.
2. **Error banner** — a rose-tinted box rendered when `loadError` is set.
3. **Filter tabs** — a pill row (`All` + one chip per notification type actually present), shown only when more than one chip exists. Each non-`All` chip shows a count.
4. **Notifications list** — a bordered card. Each row has a type icon, title, optional body, relative time, a capitalized type badge, and a blue unread dot. Unread rows get a faint blue tint (`bg-blue-50/40`).
5. **Summary footer** — `Showing X of Y notifications`.

## Components used
This is a self-contained page with no shared table/map/empty-state components. Everything renders inline within [`NotificationsPage`](../../../components/notifications/NotificationsPage.tsx):
- `getNotifIcon(type)` — local helper returning a colored icon tile per type (`order`, `delivery`, `payment`, `driver`, `document_review_required`, `document_verified`, `document_rejected`, `product_created` — an orange cube, labelled "New product" via `FRIENDLY_TYPE_LABELS` — plus a generic bell fallback). The backend also sends `vehicle.submitted` ("Vehicle ready for review") to merchant ops whenever a driver's vehicle enters review, automatically or by explicit submit.
- `friendlyType(type)` — maps raw type strings to friendly labels via `FRIENDLY_TYPE_LABELS`, falling back to the underscore-stripped type.
- [`formatRelativeTime`](../../../utils/relativeTime.ts) — renders `just now / 5m ago / 2h ago / 3d ago / 2w ago`, or a `Mon D` date past 30 days.

## Data & API
Live API via [services/notifications.ts](../../../services/notifications.ts). Base URL `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`). All calls are bearer-authenticated and add an `X-Tenant-Domain` header plus a `tenant_id` query/body param when a tenant session is present.

| Action | Function | Method + path |
| --- | --- | --- |
| Load list (on mount) | `fetchNotifications(100)` | `GET /notifications?limit=100&tenant_id=…` |
| Mark one read | `markNotificationRead(id)` | `POST /notifications/{id}/mark-read` |
| Mark all read | `markAllNotificationsRead()` | `POST /notifications/mark-all-read` |

Response shape `NotificationsResponse` = `{ notifications: ApiNotification[]; unread_count: number }`. The page reads `notifications` from `fetchNotifications` and computes `unreadCount` client-side from `n.unread`; it does not use the API's `unread_count`.

No polling — the list loads once on mount (`useEffect` → `load`) and does not auto-refresh.

## State & interactions
- `notifications: NotificationView[]` — fetched rows, each augmented with `displayTime` (relative time string).
- `isLoading`, `loadError` — fetch lifecycle.
- `activeFilter: string` — selected type chip, default `'all'`.
- **Filters** (`filters`) are derived from the distinct `type` values present in the rows, not a static list, so chips reflect what is actually in the inbox.
- `filteredNotifications` — all rows, or rows matching `activeFilter`.
- **Mark all read** — optimistically flips every row to `unread: false`, then calls `markAllNotificationsRead()`; on failure it re-fetches via `load()`.
- **Mark one read** — same optimistic pattern for a single row via `markNotificationRead(id)`.
- **Row click** (`handleClick`) — marks the row read, then `navigate(n.link)` if the notification carries a `link` (deep-link into the dashboard, e.g. a driver's documents section).

There is no view-mode toggle, no bulk-select, and no amber edit mode on this page.

## Dialogs & modals
None. This page has no dialogs or modals; row clicks navigate via `react-router` rather than opening overlays.

## Empty, loading & error states
- **Loading** — the list card shows a centered bell tile with `Loading…` while `isLoading` is true and no rows are present.
- **Empty** — when `filteredNotifications` is empty and not loading: bell tile + `No notifications` / `You're all caught up!`.
- **Error** — `loadError` renders a rose banner above the tabs (e.g. `Could not load notifications.` or the API error message). The list still falls back to its empty state.

## File map
This page has no dedicated folder of sub-parts — it is a wrapper plus one shared component:

```
views/dashboard/
  NotificationsView.tsx        — wrapper, renders <NotificationsPage/>
components/notifications/
  NotificationsPage.tsx        — the actual full-page notification center (shared by merchant/driver/customer)
services/notifications.ts      — API client (fetch / mark-read / mark-all-read)
utils/relativeTime.ts          — formatRelativeTime helper
```

## Notes
- `NotificationsView` is a 4-line wrapper; all behavior lives in the shared `NotificationsPage`.
- Filter chips are dynamic (built from row types) — older surfaces hard-coded `Orders / Deliveries / Payments / Drivers`, which went stale as new event types (documents) were added. This page avoids that drift.
- `unread_count` from the API envelope is currently ignored; the unread pill count is derived locally from the loaded rows (capped at the `limit=100` fetch).
- No real-time/polling refresh — the bell dropdown elsewhere in `DashboardLayout` handles ambient updates; this page is a one-shot load on navigation.
