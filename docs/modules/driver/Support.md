# Driver support

> Module: `driver` · Source: [views/tenant/driver/DriverSupportView.tsx](../../../views/tenant/driver/DriverSupportView.tsx) · Route: `/driver/dashboard/support` (`?new` opens the create-ticket modal) · Documented from current code

## Route(s)
- `/driver/dashboard/support` — tenant subdomain (`*.routeit.live/driver/dashboard/...`); nested under `<DriverDashboardLayout />` and gated by `ActorGuard allowedActors={['tenant_driver']}` (login redirect `/driver/login`). Registered in [App.tsx](../../../App.tsx) at the `support` child route.
- `?new` query param — when present on load, `DriverSupportView` opens the `CreateTicketModal` immediately, then strips `new` from the URL via `setSearchParams(..., { replace: true })` so a refresh does not re-open it. Deep-linked from the dashboard "Report issue" quick action (`/driver/dashboard/support?new=1`, see [QuickActionsCard.tsx](../../../views/tenant/driver/dashboardHome/components/QuickActionsCard.tsx)).

## Purpose
The driver-facing support inbox. A logged-in driver sees their own support tickets (scoped server-side to the authenticated tenant user), reads the back-and-forth conversation with dispatch/support, replies inline, and opens new tickets. It is the driver counterpart to the merchant `/dashboard/support` console but read/reply only — drivers cannot change status, priority, or assignment.

## Layout & on-screen sections
Full-height flex column sized `calc(100vh - 120px)`, top to bottom:

1. **Status tabs bar** (`StatusTabsBar`) — a primary "Add support ticket" button (`#2548AB`) followed by a pill group of status filter tabs: `All`, `Open`, `In progress`, `Waiting`, `Resolved`, `Closed`. Each tab shows a colored status dot and a live count.
2. **Error banner** — a dismissible red strip rendered only when `loadError` is set (load/reply/create failure).
3. **Two-panel body** (`flex flex-1 gap-3`):
   - **Left panel (`TicketList`, fixed `w-[320px]`)** — search input + collapsible filter row, then a scrollable list of ticket cards. Each card shows subject, `ticketNumber` (monospace), a status pill (`statusTones`), a priority pill (`getPriorityTone`), `assignedTo`, and relative `updatedAt`.
   - **Center panel (`TicketConversation`, flex-1)** — header with subject, status pill, and optional `Order <orderRef>` chip; a scrollable message thread (driver messages right-aligned blue, support left-aligned with orange avatar); and a bottom reply composer (auto-grow textarea + send button).
4. **Create ticket modal** (`CreateTicketModal`) — overlay, mounted always but returns `null` while `open` is false.

## Components used
Page-local (under `views/tenant/driver/support/`):
- [StatusTabsBar](../../../views/tenant/driver/support/components/StatusTabsBar.tsx) — the add button + status filter pills.
- [TicketList](../../../views/tenant/driver/support/components/TicketList.tsx) — left list, search, and the filter dropdowns.
- [TicketConversation](../../../views/tenant/driver/support/components/TicketConversation.tsx) — center thread + reply composer.
- [CreateTicketModal](../../../views/tenant/driver/support/dialogs/CreateTicketModal.tsx) — new-ticket form.

Shared / cross-module:
- `FilterButton`, `MultiSelectDropdown`, `ClearAllButton` from [components/common/FilterDropdown](../../../components/common/FilterDropdown.tsx) — the status (single-select) and category (multi-select) filter controls in `TicketList`.
- `getPriorityTone` from [views/dashboard/support/constants.tsx](../../../views/dashboard/support/constants.tsx) — reused merchant-console helper that maps a priority to its pill color classes.

No `DataTable`, `MapContainer`, `EmptyState`, or `InlineLoader`; the list/empty/loading states are bespoke inside `TicketList`.

## Data & API
All data is **live** via [services/support.ts](../../../services/support.ts) (no mock fallback). Three tenant endpoints are consumed; the service base URL is `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`), and every call sends `Authorization: Bearer <token>` plus `X-Tenant-Domain` headers from the auth session.

| Action | Service fn | METHOD + path |
| --- | --- | --- |
| Initial load | `fetchTenantTickets({ per_page: 100 })` | `GET /auth/support-tickets?per_page=100` |
| Reply to ticket | `replyTenantTicket(apiId, { content })` | `POST /auth/support-tickets/{id}/reply` |
| Create ticket | `createTenantTicket({ subject, message, category, order_ref })` | `POST /auth/support-tickets` |

- **No polling.** Tickets load once in a mount `useEffect` (guarded by a `cancelled` flag); the list refreshes only via local `upsertTicket` after a reply or create.
- API tickets (`ApiSupportTicket`) are converted to the local `DriverTicket` shape by `mapTicket` in [helpers.ts](../../../views/tenant/driver/support/helpers.ts): it prefixes ids (`tkt_<id>`, `msg_<id>`), keeps the raw numeric `apiId`, derives `updatedAt` from `last_message_at ?? updated_at ?? created_at`, defaults `assignedTo` to `"Unassigned"`, and normalizes the API category (which has six values) down to the driver's four via `normalizeCategory` (`technical | delivery | account | other`, anything else → `other`).
- After a successful reply or create, the page dispatches a global `window` event `routeit-driver-tickets-updated` so other surfaces (e.g. the layout/notifications) can react.

## State & interactions
Key `useState` in `DriverSupportView`:
- Data: `tickets`, `loading`, `loadError`, `submitting`.
- Filters/selection: `statusFilter` (`StatusFilter`), `categoryFilter` (`DriverTicketCategory[]`), `showFilters`, `searchQuery`, `selectedTicketId`.
- Reply: `replyText`.
- Create draft: `showCreateModal`, `draftSubject`, `draftMessage`, `draftCategory` (defaults `'delivery'`), `draftOrderRef`.

Interactions:
- **Status tabs** set `statusFilter`; counts come from a `statusCounts` memo. `All` always shows the total.
- **Search** matches `ticketNumber` or `subject` (case-insensitive, trimmed).
- **Filter dropdowns** (shown when `showFilters`): a single-select Status dropdown (mirrors the tabs) and a multi-select Category dropdown; `activeFilterCount` drives the filter button badge and the "Clear all" button.
- **`filteredTickets`** = search AND status AND category. `selectedTicket` resolves to the explicitly selected id, else the first filtered ticket, else `null`. On load the first ticket is auto-selected.
- **Reply composer**: Enter sends (Shift+Enter newline); the textarea auto-grows; the send button is disabled while empty or `submitting`. `appendReply` posts and upserts the returned ticket.
- **Auto-scroll**: a `messagesEndRef` scrolls the thread to the bottom whenever the selected ticket or its message count changes.
- No bulk actions, no edit-mode (amber), no view-mode toggle — read/reply/create only.

## Dialogs & modals
- **CreateTicketModal** ([dialogs/CreateTicketModal.tsx](../../../views/tenant/driver/support/dialogs/CreateTicketModal.tsx)) — "Request driver support" form with Subject (required), Category select (`categoryOptions`: Delivery issue / App · technical / Account access / Other), optional Order reference (placeholder `e.g. #1266`), and Message (required, 5-row textarea). Submit is disabled until subject and message are non-empty and not `submitting`; the button label flips to "Submitting...". On success the new ticket is upserted, auto-selected, the draft is reset, and the modal closes. Opened by the `StatusTabsBar` add button or the `?new` deep link.

## Empty, loading & error states
- **Loading** (first load, `loading && tickets.length === 0`): `TicketList` shows a centered spinner with "Loading tickets...". The conversation panel shows its select-a-ticket placeholder until data arrives.
- **No tickets / filtered-empty** (`filteredTickets.length === 0`): `TicketList` shows a chat-bubble icon with "No tickets yet" and 'Tap "Add support ticket" to open a ticket'.
- **No selection** (`selectedTicket` is null): `TicketConversation` shows a centered placeholder "Select a ticket to view conversation" / "Choose from the list on the left".
- **Errors**: any load/reply/create failure sets `loadError`, rendered as the dismissible red banner under the tabs bar (Error message text comes from the thrown `Error.message`, falling back to a per-action default).

## File map
```
views/tenant/driver/
  DriverSupportView.tsx          # page container: state, data fetch, handlers, layout
  support/
    constants.ts                 # categoryOptions, statusTones (label/color map)
    helpers.ts                   # mapTicket, mapMessage, normalizeCategory, formatRelativeTime
    types.ts                     # DriverTicket, DriverTicketMessage, DriverTicketStatus/Category, StatusFilter
    components/
      StatusTabsBar.tsx          # add button + status filter pills
      TicketList.tsx             # left list, search, filter dropdowns, list/empty/loading states
      TicketConversation.tsx     # center thread header, messages, reply composer
    dialogs/
      CreateTicketModal.tsx      # new-ticket form modal
```
Cross-module dependencies: [services/support.ts](../../../services/support.ts), [components/common/FilterDropdown.tsx](../../../components/common/FilterDropdown.tsx), and `getPriorityTone` from [views/dashboard/support/constants.tsx](../../../views/dashboard/support/constants.tsx).

## Notes
- **Driver categories are a 4-value subset** of the API's 6 (`technical | billing | delivery | account | integration | other`). The create form only offers `delivery | technical | account | other`; inbound tickets with `billing`/`integration` are collapsed to `other` by `normalizeCategory` for display, which can make an existing ticket's category appear as "Other".
- **Read/reply only**: unlike the merchant console there is no status/priority/assignment editing, no delete, and no internal notes — drivers post on the `driver` role only; everything else renders as `support`.
- **One-shot fetch, no polling/refresh button.** New replies from support are not surfaced until a manual reload; the only client-side updates are local upserts from the driver's own reply/create.
- The "Order reference" field is the driver-side ticket linkage and is unrelated to the customer create-order order-number invariant (this page is not part of `views/tenant/customer/dialogs/createOrder/`).
