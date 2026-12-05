# Driver messages

> Module: `driver` · Source: [views/tenant/driver/DriverDispatchView.tsx](../../../views/tenant/driver/DriverDispatchView.tsx) · Route: `/driver/dashboard/dispatch` · Documented from current code

## Route(s)
- `/driver/dashboard/dispatch` — tenant subdomain (`*.routeit.live/driver/dashboard/...`); nested under `<DriverDashboardLayout />` and gated by `ActorGuard allowedActors={['tenant_driver']}` (login redirect `/driver/login`). Registered in [App.tsx](../../../App.tsx) at the `dispatch` child route. The page is labelled "Messages"; the route path kept its original name.
- Reachable from the driver navigation ("Messages" item in the **Main** section, with an unread badge — see [layout/helpers.ts](../../../views/tenant/driver/layout/helpers.ts)) and from the dashboard "Messages" quick action ([dashboardHome/components/QuickActionsCard.tsx](../../../views/tenant/driver/dashboardHome/components/QuickActionsCard.tsx)).

## Purpose
The driver's inbox of chats with the merchant's dispatch team. Every chat is about one delivery: a driver messages dispatch about an order, or dispatch messages the driver about it, and the conversation appears here. It is the driver's end of the same per-order chat a merchant opens from an order or from a driver's detail page, so both sides read and reply to one shared thread.

Only chats that contain at least one message are listed, and only for deliveries still assigned to the driver, so the list is short and every row has something to read. A chat is started from a delivery (its "Message dispatch" button), not from this page.

## Layout & on-screen sections
A standard dashboard page, top to bottom:

1. **Header** — the title "Messages" and one line saying what the page is for ("Chat with your dispatch team about a delivery."). When finished deliveries have chats, a "Show archived (N)" button sits on the right; in the archive it reads "Back to active chats".
2. **Chat list** — one white card with a row per chat, most recent activity first. Each row shows the order number, an unread count when there are unread messages, the delivery's status (or "Closed"), the latest message as a one-line preview, and how long ago it was sent. Rows with unread messages show the preview in a stronger weight.
3. **Chat drawer** — choosing a row opens that delivery's chat as a right-side drawer over a dimming scrim. The drawer header shows the store name with the order number; below it is the message thread (the driver's own messages on the right, dispatch on the left) and a composer at the bottom. Closing the drawer refreshes the list.

Chats for deliveries that are delivered, failed or cancelled move to the archive by themselves, where every old message stays readable.

## Components used
- [ChatPanel](../../../views/tenant/chat/ChatPanel.tsx) (shared, `views/tenant/chat/`) — mounted with `role="driver"`, `thread="dispatch"` and the row's `orderId`, in the `side` layout. See [shared/ChatPanel.md](../shared/ChatPanel.md).
- [EmptyState](../../../components/common/EmptyState.tsx) — the empty list.
- `orderStatusBadge` / `orderStatusLabel` from [services/orderStatus.ts](../../../services/orderStatus.ts) — the status chip on each row.
- `useDispatchUnreadCount` / `announceDispatchUnread` from [hooks/useDispatchUnreadCount.ts](../../../views/tenant/driver/hooks/useDispatchUnreadCount.ts) — the sidebar badge, fed by this page after every list load.
- `getAuthSession` from [services/auth.ts](../../../services/auth.ts) — the tenant (store) name for the drawer header.

## Data & API
All traffic goes through [services/conversations.ts](../../../services/conversations.ts); every call sends `Authorization: Bearer <token>` plus `X-Tenant-Domain` from the auth session.

| Action | Service fn | METHOD + path |
| --- | --- | --- |
| List the driver's chats + unread total | `fetchMyDispatchThreads(archived)` | `GET /conversations/driver/dispatch` (`?archived=1` for finished orders) |
| Load one chat | `fetchOrderDispatchConversation(orderId)` | `GET /conversations/:orderId/dispatch` |
| Send a message | `sendOrderDispatchMessage(orderId, content)` | `POST /conversations/:orderId/dispatch/messages` |
| Mark read | `markOrderDispatchRead(orderId)` | `PATCH /conversations/:orderId/dispatch/messages/read` |

- The list response is `{ conversations, unread_total, archived_count }`. The active list contains only threads with at least one message whose order is still assigned to this driver; the archive contains threads with messages on finished orders.
- **Polling:** the list reloads every **15 s** while it is visible and no chat is open; an open chat polls itself every 3 s (`ChatPanel`) and marks incoming messages read as they arrive.

## State & interactions
- `threads` (null while loading), `error`, `selected` (the open chat), `showArchived`, `archivedCount`.
- Choosing a row sets `selected`; closing the drawer clears it and reloads the list.
- The archive toggle clears the list (so the loading line shows) and flips `showArchived`.
- After each active-list load the unread total is announced to the sidebar badge, so it drops as soon as a chat that was just read is closed.

## Dialogs & modals
- **Chat drawer** — the shared chat panel as a right-side drawer with a dimming scrim. It is the only overlay on this page, shown while a chat is selected. No nested dialogs.

## Empty, loading & error states
- **Loading:** "Loading conversations…" in the list card.
- **Empty (active):** "No messages yet", with the hint "Open a delivery and choose Message dispatch to start a chat."
- **Empty (archive):** "No archived chats yet.", with the hint that chats move there once their order is delivered, failed or cancelled.
- **Error:** "Could not load conversations. Please try again." in the list card.
- The chat drawer has its own loading, empty and error states — see the shared chat panel.

## File map
```
views/tenant/driver/
  DriverDispatchView.tsx           # page: header, chat list, archive toggle → ChatPanel drawer
  hooks/
    useDispatchUnreadCount.ts      # unread total for the "Messages" sidebar badge
  dashboardHome/
    components/
      QuickActionsCard.tsx         # dashboard "Messages" quick action
  layout/
    helpers.ts                     # nav: "Messages" item under Main, with its badge
    constants.ts                   # page title + command-palette entry for /driver/dashboard/dispatch
```
Cross-module dependencies: [views/tenant/chat/ChatPanel.tsx](../../../views/tenant/chat/ChatPanel.tsx) and [services/conversations.ts](../../../services/conversations.ts).

## Notes
- **Renamed from "Dispatch".** The page used to be called Dispatch and listed every chat thread that existed, including ones that had only ever been opened, so it read as an arbitrary handful of orders, many of them empty. It was renamed and narrowed to chats with messages; the route path was left alone.
- **One chat per delivery.** There is no order-free thread: every merchant ↔ driver conversation belongs to an order. An older single "direct" thread survives in the API only for old app builds.
- The Khmer nav label still carries the old wording until a translation is supplied.
