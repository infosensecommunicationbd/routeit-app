# Chat panel

> Module: `shared` · Source: [views/tenant/chat/ChatPanel.tsx](../../../views/tenant/chat/ChatPanel.tsx) · Documented from current code

## Route(s)
`ChatPanel` has no route of its own — it is an embedded drawer/overlay. The surfaces that mount it:

- Driver deliveries detail (`role="driver"`, authenticated, order-scoped) — opened from [CallAndChatActions.tsx](../../../views/tenant/chat/CallAndChatActions.tsx) rendered inside [CustomerCard.tsx](../../../views/tenant/driver/deliveries/detailPanel/components/CustomerCard.tsx) on the tenant subdomain, behind the driver session guard. This is the driver↔customer order chat.
- `/track/:token` — public order tracking ([PublicTrackView.tsx](../../../views/tracking/PublicTrackView.tsx)), no auth session, authorized by the URL tracking token (`role="customer"`).
- Merchant driver detail (`role="merchant"`, authenticated, **no order**) — opened by the "Message driver" header button on [DriverDetailPage.tsx](../../../views/dashboard/drivers/DriverDetailPage.tsx) (button in [detail/PageHeader.tsx](../../../views/dashboard/drivers/detail/PageHeader.tsx)). Mounts `ChatPanel` with `driverId` and no `orderId` — the direct dispatcher↔driver "Dispatch" thread.
- Driver "Dispatch" inbox (`role="driver"` + `directDispatch`, authenticated, **no order**) — the same direct thread seen from the driver app: the `/driver/dashboard/dispatch` page ([DriverDispatchView.tsx](../../../views/tenant/driver/DriverDispatchView.tsx)) and the dashboard "Dispatch" quick action ([dashboardHome/components/QuickActionsCard.tsx](../../../views/tenant/driver/dashboardHome/components/QuickActionsCard.tsx)) both mount it with `directDispatch` and no id; the backend infers the driver from the session.

## Purpose
`ChatPanel` is a single shared chat surface that powers every direct conversation in Routeit. The same panel renders:

- **Order chat** — the conversation tied to a single delivery, with both the driver and the customer. The driver opens it from the delivery card in the driver app; the customer opens it from the public order-tracking page. Each side sees their own messages on the right and the other party's on the left.
- **Dispatch** — a direct thread between a merchant's dispatch staff and one driver that is **not tied to any order**. A merchant opens it with "Message driver" on the driver's detail page; the driver opens their own dispatch thread from the driver app. It is used to coordinate shifts, availability, or anything that isn't about a specific delivery. The header reads "Dispatch", and the conversation stays put across deliveries.

`CallAndChatActions` is the companion control for order chats: a Call button (one-tap dial) and a Message button that opens `ChatPanel`. It also shows an unread badge while the panel is closed. The Dispatch thread is opened directly from its own buttons (the driver detail "Message driver" button, the driver "Dispatch" page, and the dashboard "Dispatch" quick action) rather than through `CallAndChatActions`.

## Layout & on-screen sections
`ChatPanel` renders a fixed-position panel (with a `z-[70]` black/30 scrim behind the `side` layout):

- **Header** — circular avatar (image `avatarUrl` if present, otherwise up-to-2-letter initials of `counterpartName`), counterpart name, a subline, and a close (X) button. For an order chat the subline reads `Order #…`. For the order-free Dispatch thread there is no order number, so the subline reads "Dispatch" (driver-side) or "Direct message" (merchant-side) instead.
- **Message list** — scrollable, gradient `from-gray-50/50 to-white` background. Bubbles are right-aligned blue (`#2548AB`, self), left-aligned white-bordered (other), or centered amber (`system` sender). Each bubble shows the content (`whitespace-pre-wrap`) and a timestamp (`toLocaleTimeString` HH:MM). The last self message also shows a `Read`/`Sent` receipt derived from `read_at` — "Sent", not "Delivered": the server records that it has the message and when it was read, nothing in between. Auto-scrolls to bottom as the message count grows.
- **Composer** — auto-growing `textarea` (capped at 120px) plus a Send button. When the conversation `is_closed`, the composer is replaced by "Delivery completed - chat is now closed." Send errors surface as small rose text below.

Layout is controlled by the `layout` prop: `side` is a right-side drawer (`w-full sm:w-[420px]`, `border-l`, scrim), `overlay` is a full-screen `fixed inset-0` panel for mobile.

## Components used
- [CallAndChatActions.tsx](../../../views/tenant/chat/CallAndChatActions.tsx) — the Call/Message button row that mounts `ChatPanel` for **order** chats. Two variants:
  - `compact` — small outlined pill buttons for dense rows.
  - `prominent` — 2-column grid with a filled blue Call button and outlined Message button (used by the driver `CustomerCard` and the public tracking driver card).
- Inline `PhoneIcon` / `ChatIcon` SVG components (defined in `CallAndChatActions.tsx`).
- For the **Dispatch** thread, `ChatPanel` is mounted directly (no `CallAndChatActions`) by:
  - [DriverDetailPage.tsx](../../../views/dashboard/drivers/DriverDetailPage.tsx) — merchant side, `role="merchant"` + `driverId`, opened from the "Message driver" button in [detail/PageHeader.tsx](../../../views/dashboard/drivers/detail/PageHeader.tsx).
  - [DriverDispatchView.tsx](../../../views/tenant/driver/DriverDispatchView.tsx) — driver-app Dispatch page, `role="driver"` + `directDispatch`, opened from its "Open chat" button.
  - [dashboardHome/components/QuickActionsCard.tsx](../../../views/tenant/driver/dashboardHome/components/QuickActionsCard.tsx) — driver dashboard "Dispatch" quick action, same `role="driver"` + `directDispatch` mount.
- No shared `DataTable` / `MapContainer` / `EmptyState` / `InlineLoader` are used here; loading/empty/error are plain inline text states.

## Data & API
Consumes [services/conversations.ts](../../../services/conversations.ts) and [services/callLog.ts](../../../services/callLog.ts). All requests go through `request()` (auth headers `Authorization: Bearer`, `X-Tenant-Domain`; tracking token sent both as `X-Tracking-Token` header and `?tracking_token=` query) and the standard `parseApiEnvelope` `{ success, data, message }` envelope.

Which service client `ChatPanel` uses is decided by its props: `directDispatch` (driver's own dispatch thread) takes precedence, then `role === 'merchant'` + `driverId` (merchant's dispatch thread for that driver), then order-scoped `role === 'driver'`, else the customer public path. The dispatch threads come back with `order_id` / `order_number` null (the `Conversation.order_id` field is now nullable).

Driver order-scoped (authenticated) path:
- `GET /conversations/:orderId` — `fetchConversation` (load + unread count).
- `POST /conversations/:orderId/messages` — `sendConversationMessage` `{ content }`.
- `PATCH /conversations/:orderId/messages/read` — `markConversationRead`.
- `GET /conversations` — `fetchConversations` (list summaries; not used by this panel, present in the service).

Merchant (dispatcher) direct path — `role="merchant"`, keyed by `driverId`, no order:
- `GET /conversations/drivers/:driverId` — `fetchDirectConversation`.
- `POST /conversations/drivers/:driverId/messages` — `sendDirectConversationMessage` `{ content }`.
- `PATCH /conversations/drivers/:driverId/messages/read` — `markDirectConversationRead`.

Driver dispatch path — `role="driver"` + `directDispatch`, no order, no id (driver inferred from the session token):
- `GET /conversations/driver/direct` — `fetchDriverDispatchConversation`.
- `POST /conversations/driver/direct/messages` — `sendDriverDispatchMessage` `{ content }`.
- `PATCH /conversations/driver/direct/messages/read` — `markDriverDispatchRead`.

Customer (public, tracking-token) path:
- `GET /public/conversations/:orderId?tracking_token=…` — `fetchPublicConversation`.
- `POST /public/conversations/:orderId/messages?tracking_token=…` — `sendPublicConversationMessage` `{ content }`. NOTE in the service: guest writes without a Sanctum token are currently rejected with 401 by the controller; only a logged-in `tenant_customer` on the subdomain can send.
- `PATCH /public/conversations/:orderId/messages/read?tracking_token=…` — `markPublicConversationRead`.

Call logging (`CallAndChatActions.handleCall`):
- `POST /calls/log` (authenticated) or `POST /public/calls/log` (guest / when a `tracking_token` is present) — `logCallAttempt` `{ order_id, callee_role, phone_number, channel: 'tel', tracking_token }`. Failures are swallowed so they never block the `tel:` jump.

Polling cadence (all live, no mock data):
- `ChatPanel` polls `fetchOne` every **3000 ms** (`POLL_INTERVAL_MS`) while the panel is open; the interval is cleared on unmount/close.
- `CallAndChatActions` polls the unread count every **15000 ms** (`UNREAD_POLL_MS`) only while the panel is closed and `disableMessage` is false; it stops polling and zeroes the badge once the panel opens.

## State & interactions
`ChatPanel` state: `conversation`, `loading`, `error`, `draft`, `sending`; refs `listRef` (auto-scroll) and `textareaRef` (auto-grow). Two derived booleans pick the thread variant: `isDirect = role === 'merchant' && driverId != null` (merchant dispatch thread) and `isDriverDispatch = role === 'driver' && directDispatch === true` (driver dispatch thread). `fetchOne`, `markRead`, and `handleSend` each branch on these — `isDriverDispatch` first, then `isDirect`, then order-scoped driver, else customer public — so the dispatch threads never pass an `orderId`. On mount it loads the conversation then marks it read; it re-marks read implicitly through the open lifecycle. `lastSelfMessage` is memoized to attach the read receipt only to the newest self message.

Interactions:
- Sending: `Enter` sends, `Shift+Enter` inserts a newline. The draft is optimistically cleared and restored on failure. Send is disabled when the conversation is closed, the draft is empty/whitespace, or a send is already in flight.
- `CallAndChatActions` state: `chatOpen`, `unread`, and a `pollHandle` ref. Call taps log a breadcrumb then navigate to `tel:`; the Call button is disabled with a "No phone number available" title when `phoneNumber` is falsy.
- `disableMessage` hides/disables the Message button (used when post-delivery chat is closed and only read-only history would render); it also stops unread polling.
- **Signed-out (guest) state**: when there is no auth session (`getAuthSession()` returns no token — e.g. a guest on the public `/track/:token` link), `CallAndChatActions` renders **nothing** (`locked` → `return null`) and skips unread polling. The Call/Message affordance is authenticated-only: the backend requires a logged-in user to send (a guest write is rejected `401 "Log in to send messages"`) and the driver phone is never surfaced publicly, so there is no locked-button or sign-in-prompt state. Every authenticated surface (driver card, merchant) always has a session token, so `locked` is false there and the buttons render normally.

## Dialogs & modals
`ChatPanel` itself is the only overlay — it is the modal launched by `CallAndChatActions`. The `side` layout adds a dimming scrim; the `overlay` layout is a full-screen mobile sheet. No nested dialogs.

## Empty, loading & error states
- **Loading** (no conversation yet): centered "Loading messages…" text.
- **Error** (no conversation): centered rose "{error}" (falls back to "Could not load messages. Please try again."). An unexpected internal server error is never shown raw — it is replaced with this friendly, actionable line, so a driver never sees a technical error string in the dispatch chat.
- **Empty** (loaded, zero messages): the prompt depends on the thread — "No messages yet. Message your dispatcher." in the driver Dispatch thread, "No messages yet. Reach out to coordinate." in the merchant dispatch thread, "No messages yet. Say hello to your customer." in the driver order chat, and "No messages yet." for customers.
- **Send error**: draft restored, rose error text under the composer (falls back to "Could not send your message. Please try again."); an internal server error here is likewise mapped to the friendly message rather than surfaced raw. Genuine user-facing messages (e.g. the conversation being closed) still pass through unchanged.
- **Closed conversation** (`is_closed`): composer replaced with "Delivery completed - chat is now closed."
- `CallAndChatActions` unread fetch failures are swallowed silently — the badge is treated as non-essential.

## File map
The `views/tenant/chat/` folder contains exactly two files (no `components/`, `dialogs/`, `filters/`, `tabs/` subfolders):

- [ChatPanel.tsx](../../../views/tenant/chat/ChatPanel.tsx) — the shared chat drawer/overlay (this page).
- [CallAndChatActions.tsx](../../../views/tenant/chat/CallAndChatActions.tsx) — the Call + Message button row that opens `ChatPanel` and polls unread counts.

Dispatch-thread mount sites (outside the folder, no `CallAndChatActions`):
- [views/dashboard/drivers/DriverDetailPage.tsx](../../../views/dashboard/drivers/DriverDetailPage.tsx) + [detail/PageHeader.tsx](../../../views/dashboard/drivers/detail/PageHeader.tsx) — merchant "Message driver".
- [views/tenant/driver/DriverDispatchView.tsx](../../../views/tenant/driver/DriverDispatchView.tsx) — driver-app Dispatch page.
- [views/tenant/driver/dashboardHome/components/QuickActionsCard.tsx](../../../views/tenant/driver/dashboardHome/components/QuickActionsCard.tsx) — driver dashboard "Dispatch" quick action.

Supporting services (outside the folder):
- [services/conversations.ts](../../../services/conversations.ts) — adds `fetchDirectConversation` / `sendDirectConversationMessage` / `markDirectConversationRead` (merchant) and `fetchDriverDispatchConversation` / `sendDriverDispatchMessage` / `markDriverDispatchRead` (driver) for the dispatch threads.
- [services/callLog.ts](../../../services/callLog.ts)

## Notes
- One component, four prop-driven service clients — there is no separate component per surface. `role` plus `driverId` / `directDispatch` select the path: customer public, driver order-scoped, merchant dispatch (`role="merchant"` + `driverId`), and driver dispatch (`role="driver"` + `directDispatch`).
- The merchant dispatch thread and the driver dispatch thread are **the same conversation** seen from the two ends — order-free, so `order_id`/`order_number` come back null and the header shows "Dispatch"/"Direct message" instead of an order number. The driver reaches it without an id (inferred from the session); the merchant reaches it by `driverId`.
- TODO(api) gap documented in the service: the public customer **write** endpoint (`POST /public/conversations/:orderId/messages`) requires auth, so true guests on `/track/:token` cannot send — only a logged-in `tenant_customer` can. Read/poll/mark-read on the public path work with the tracking token alone.
- Read receipts are best-effort: `markConversationRead` / `markPublicConversationRead` failures are swallowed.
- Self/other bubble alignment is computed from `m.sender_role === role`; a third `system` sender renders centered amber bubbles.
- Bubble brand blue is the literal `#2548AB` (not a Tailwind token) across both this panel and the prominent Call button.
