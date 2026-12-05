# Customer support

> Module: `customer` · Source: [views/tenant/customer/CustomerSupportView.tsx](../../../views/tenant/customer/CustomerSupportView.tsx) · Route `/customer/dashboard/support` · Documented from current code

## Route(s)
- `/customer/dashboard/support` — tenant subdomain (customer dashboard) ; guarded by `ActorGuard allowedActors={['tenant_customer']}` (App.tsx, login path `/customer/login`), rendered inside `CustomerDashboardLayout`.

## Purpose
The support page is where a signed-in customer of a tenant raises and tracks help-desk tickets. It is a two-pane help-desk console: a filterable list of the customer's own tickets on the left, and a threaded conversation with the support team on the right, plus a modal to open a new ticket.

Tickets are scoped to the authenticated customer via the tenant `/auth/support-tickets` API (the requester is derived from the bearer token), so the customer only sees their own conversations, not the merchant's full queue.

## Layout & on-screen sections
Top-to-bottom, the page is a full-height flex column (`height: calc(100vh - 120px)`):

1. **Status tab bar** (`StatusTabBar`) — a left-aligned blue "Add support ticket" button followed by a pill group of status filters: All, Open, In progress, Waiting, Resolved, Closed. Each non-"All" pill shows a colored status dot and a live count; the active pill is filled blue.
2. **Page-level error banner** — a dismissible red banner that appears below the tabs only when `loadError` is set (ticket load failure or reply send failure).
3. **Two-panel body** (`flex flex-1`):
   - **Left — `TicketListPanel`** (fixed `w-[320px]`): a filter toggle button + search input, an expandable filter row (Status + Assigned to), and a scrollable list of ticket cards. Each card shows subject, monospace ticket number, a status pill, a priority pill, the assignee, and a relative "updated" timestamp. The selected card is highlighted blue.
   - **Center — `ConversationPanel`** (flex-1): header with the selected ticket's subject and status pill, a scrollable message thread (customer messages right-aligned in blue, support messages left-aligned in white with an orange avatar), and a bottom reply composer (auto-growing textarea + send button).
4. **`CreateTicketDialog`** — a centered modal overlay (mounted but hidden until `showCreateModal`).

## Components used
All children live under `views/tenant/customer/support/`:
- [StatusTabBar](../../../views/tenant/customer/support/components/StatusTabBar.tsx) — the "Add support ticket" button + status filter pills.
- [TicketListPanel](../../../views/tenant/customer/support/components/TicketListPanel.tsx) — search, filters, and the ticket list (handles its own loading / empty rendering).
- [ConversationPanel](../../../views/tenant/customer/support/components/ConversationPanel.tsx) — the message thread + reply composer (handles the "no ticket selected" placeholder).
- [CreateTicketDialog](../../../views/tenant/customer/support/dialogs/CreateTicketDialog.tsx) — the new-ticket modal.

Shared / cross-module components:
- [FilterButton, MultiSelectDropdown, ClearAllButton](../../../components/common/FilterDropdown.tsx) — used inside `TicketListPanel` for the collapsible Status / Assigned-to filters.
- `getPriorityTone` from [views/dashboard/support/constants.tsx](../../../views/dashboard/support/constants.tsx) — priority pill color, reused from the merchant support module.

This page does **not** use `DataTable`, `MapContainer`, `MapModal`, `EmptyState`, or `InlineLoader`; the list/empty/loading UI is hand-rolled inside `TicketListPanel`.

## Data & API
Live API via [services/support.ts](../../../services/support.ts). All calls go through the shared `request()` helper (base URL `VITE_ROUTEIT_API_BASE_URL`, bearer token + `X-Tenant-Domain` header from `getAuthSession()`, envelope parsed by `parseApiEnvelope`). The customer page uses only the **tenant** (non-merchant) endpoints:

- `fetchTenantTickets({ per_page: 100 })` → `GET /auth/support-tickets?per_page=100` — loaded once on mount.
- `createTenantTicket({ subject, message, category, order_ref })` → `POST /auth/support-tickets` — from the create dialog.
- `replyTenantTicket(apiId, { content })` → `POST /auth/support-tickets/{id}/reply` — from the conversation composer.

There is **no polling** — the list is fetched a single time in a mount `useEffect`; thereafter the UI is kept in sync optimistically. `createTenantTicket` and `replyTenantTicket` each return the full updated `ApiSupportTicket`, which `upsertTicket` merges into local state (replacing or prepending). The unused `fetchTenantTicket(id)` detail endpoint exists in the service but is not called here.

API rows (`ApiSupportTicket`) are normalized into the local `CustomerTicket` shape by [mapTicket / mapMessage](../../../views/tenant/customer/support/helpers.ts): IDs are prefixed (`tkt_`, `msg_`), `apiId` keeps the numeric id used for reply calls, `updatedAt` falls back through `last_message_at → updated_at → created_at`, and `assigned_to` defaults to `"Unassigned"`. Message `role` collapses to `'customer' | 'support'`.

## State & interactions
Key state in `CustomerSupportView`:
- `tickets`, `loading`, `loadError`, `submitting`.
- Filters: `statusFilter` (`'all' | CustomerTicketStatus`), `assignedAgentFilter` (string[]), `searchQuery`, `showFilters`.
- Selection / composer: `selectedTicketId`, `replyText`.
- Create flow: `showCreateModal`, `createError`, `ticketDraft` (seeded from `EMPTY_TICKET_DRAFT`).

Derived with `useMemo`: `filteredTickets` (search over ticket number + subject, AND status, AND assignee), `uniqueAgents` (sorted distinct `assignedTo`), `statusCounts` (per-status totals + `all`), `selectedTicket` (by id, falling back to the first filtered ticket), and `activeFilterCount`.

Interactions:
- **Status pills** and the collapsible **Status / Assigned-to dropdowns** both drive the same `statusFilter` / `assignedAgentFilter`; **Clear all** resets them.
- **Search** filters live as you type.
- **Selecting a ticket card** sets `selectedTicketId`; the first ticket is auto-selected after load.
- **Reply** — Enter sends, Shift+Enter inserts a newline; the textarea auto-grows; the send button is disabled while empty or `submitting`. On success the reply clears and the thread auto-scrolls to bottom (`messagesEndRef`).
- **Create** — opening the modal clears `createError`; submit is disabled until both subject and message are non-empty.

No view-mode toggle, no bulk actions, no edit-mode (amber) surface, and no deep-link / query-param handling on this customer page (unlike the driver support page's `?new=1`).

## Dialogs & modals
- **`CreateTicketDialog`** — full-screen backdrop-blur modal. Fields: Subject (text), Category (select from `CUSTOMER_TICKET_CATEGORY_OPTIONS` — Delivery issue, Billing & payments, Account access, Technical issue, Other), Order reference (optional, e.g. `#1266`), and Message (textarea). Submit calls `createTenantTicket`; on success the new ticket is upserted, auto-selected, the draft resets, and the modal closes. Errors render **inside** the modal (red box) rather than the page banner, so they aren't hidden behind the backdrop blur.

## Empty, loading & error states
- **Loading** — while the initial fetch runs and no tickets are cached yet, the left panel shows a centered spinner with "Loading tickets...".
- **Empty list** — when there are zero filtered tickets, the panel shows an inbox icon, "No tickets found", and a hint to use "Add support ticket".
- **No selection** — the conversation panel shows a chat-bubble icon with "Select a ticket to view conversation".
- **Load / reply error** — surfaced in the dismissible page-level red banner via `loadError`.
- **Create error** — surfaced inside `CreateTicketDialog` via `createError`.

## File map
```
views/tenant/customer/
  CustomerSupportView.tsx          # page: state, data fetch, two-pane orchestration
  support/
    constants.ts                   # EMPTY_TICKET_DRAFT, CUSTOMER_TICKET_CATEGORY_OPTIONS, statusTones
    helpers.ts                     # mapTicket, mapMessage, formatRelativeTime
    types.ts                       # CustomerTicket(Status/Message), StatusFilter
    components/
      StatusTabBar.tsx             # add button + status filter pills
      TicketListPanel.tsx          # search, filters, ticket cards, list empty/loading
      ConversationPanel.tsx        # message thread + reply composer
    dialogs/
      CreateTicketDialog.tsx       # new-ticket modal
```

## Notes
- **Category default fix**: `EMPTY_TICKET_DRAFT.category` is `'delivery'` (a real `SupportTicketCategory`), correcting a prior `'general'` default that was an invalid category value. Customer categories are a trimmed subset of the merchant list — `integration` is intentionally excluded and `billing` is reworded ("Billing & payments") to drop merchant payout framing.
- **No backend filtering**: although `fetchTenantTickets` accepts `SupportTicketFilters`, this page only sends `per_page: 100` and does all status/assignee/search filtering client-side over the in-memory list.
- **Single fetch**: there is no refresh/poll, so a ticket updated by support after page load won't appear until the page is reloaded (reply/create responses do update local state). A future TODO(api) would be to re-fetch or poll.
- This customer view is a distinct, simpler implementation from the merchant support console at `/dashboard/support` (`views/dashboard/support/SupportView.tsx`) and the driver support view; it shares only the `services/support.ts` client and the `getPriorityTone` helper.
