# Support

> Module: `dashboard` · Source: [views/dashboard/support/SupportView.tsx](../../../views/dashboard/support/SupportView.tsx) · Route `/dashboard/support` · Documented from current code

## Route(s)
- `/dashboard/support` — merchant dashboard on the tenant subdomain; nested under `/dashboard` inside `<ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']} loginPath="/login" />` and `DashboardLayout` (see [App.tsx](../../../App.tsx) line 430). A logged-in customer or driver hitting this path is bounced to their own portal by `ActorGuard`. Deep-linkable: callers pass router `location.state.openNewTicket` (e.g. [DashboardHome](../../../views/dashboard/home/DashboardHome.tsx) → `navigate('/dashboard/support', { state: { openNewTicket: true } })`) to auto-open the create modal.

## Purpose
A merchant-facing support inbox for the tenant. Merchants triage, read, and reply to support tickets — both ones they raise to the Routeit platform and ones forwarded from their own customers/drivers. It is a three-pane help-desk: a filterable ticket list, a conversation thread with an inline reply composer, and a collapsible ticket-details sidebar.

This is the merchant variant. Customer and driver portals render their own thinner views ([CustomerSupportView](../../../views/tenant/customer/CustomerSupportView.tsx), [DriverSupportView](../../../views/tenant/driver/DriverSupportView.tsx)) that reuse helpers from this folder's `constants.tsx`.

## Layout & on-screen sections
Top to bottom, the page fills `calc(100vh - 72px)` and is a flex column:

1. **Status filter bar** ([StatusFilterBar](../../../views/dashboard/support/components/StatusFilterBar.tsx)) — a primary `Add support ticket` button plus a segmented pill group: `All`, `Open`, `In progress`, `Waiting`, `Resolved`, `Closed`, each with a colored dot and a live count. Selecting a pill sets a single-value `statusFilter` (or clears it for `All`).
2. **Error banner** — a dismissible red banner appears only when `loadError` is set (load/create/reply/status failures).
3. **Three-panel layout** (`flex flex-1 gap-3`):
   - **Left — Ticket list** ([TicketList](../../../views/dashboard/support/components/TicketList.tsx), fixed `w-[340px]`): a `FilterButton` toggle, a search input, a collapsible filter panel (Status / Source / Priority / Category multi-selects + clear-all), then the scrollable list. Each ticket card shows subject, mono ticket number, an optional Customer/Driver source pill, a status pill, a priority pill, assignee, and a relative "updated" time. Tickets whose first reply is approaching or past its deadline also carry a small SLA indicator (amber when approaching, red when breached). The active card is highlighted in brand blue.
   - **Center — Conversation** ([TicketConversation](../../../views/dashboard/support/components/TicketConversation.tsx), `flex-1`): a header with the subject, an inline single-select status dropdown, an in-chat search toggle, a sidebar-toggle button, and a 3-dot menu. Below is the scrollable message thread (merchant messages right-aligned in brand blue, support left-aligned), and a compact reply composer pinned at the bottom.
   - **Right — Ticket details sidebar** ([TicketSidebar](../../../views/dashboard/support/components/TicketSidebar.tsx), `w-[260px]`): only rendered when `showSidebar` is true and a ticket is selected. Shows Requester card, Assigned-to card (both with Call/Email actions), Priority, Category, optional Order reference, a First response status, Created / Last updated / message-count, and quick actions (Forward ticket, View event logs). The First response row reports whether the workspace's first-reply target was met: responded (with a check), on track, approaching deadline (amber, with the time remaining), or breached (red). It is hidden when the workspace has no first-response target configured.

## Components used
All local to `views/dashboard/support/`:
- [StatusFilterBar](../../../views/dashboard/support/components/StatusFilterBar.tsx) — status pill group + create button.
- [TicketList](../../../views/dashboard/support/components/TicketList.tsx) — search, filters, ticket cards (incl. the per-card first-response SLA indicator for approaching/breached tickets).
- [TicketConversation](../../../views/dashboard/support/components/TicketConversation.tsx) — header, message thread, reply / private-note composer, 3-dot menu (Forward / Event logs / Generate AI reply).
- [TicketSidebar](../../../views/dashboard/support/components/TicketSidebar.tsx) — ticket metadata + first-response SLA row + a floating contact-card popover.
- [constants.tsx](../../../views/dashboard/support/constants.tsx) — static option lists (`statusOptions`, `categoryOptions`, `priorityOptions`), tone/color/icon helpers, `prettifyStatus`, `formatRelativeTime`, `getInitials`, `getAvatarColor`, and **mock** `getContactInfo` / `mockContacts`.

Shared component: [MultiSelectDropdown / FilterButton / ClearAllButton / FILTER_STYLES](../../../components/common/FilterDropdown.tsx) drive the list filters and the inline status dropdown. No `DataTable`, `MapContainer`, `EmptyState`, or `InlineLoader` — empty/loading states are bespoke inline markup.

## Data & API
Service: [services/support.ts](../../../services/support.ts). Base URL `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`). Every request sends `Authorization: Bearer <token>` and `X-Tenant-Domain`, and appends `tenant_id` from the auth session.

Merchant endpoints actually called by this page:
- `GET /platform/merchant/support-tickets` — `fetchMerchantTickets({ per_page: 100 })`, once on mount.
- `POST /platform/merchant/support-tickets` — `createMerchantTicket(...)` on create-modal submit.
- `POST /platform/merchant/support-tickets/{id}/reply` — `replyMerchantTicket(id, { content })` on reply send.
- `PATCH /platform/merchant/support-tickets/{id}/status` — `updateMerchantTicketStatus(id, status)` from the header status dropdown.

The service also exposes `fetchMerchantTicket`, `updateMerchantTicket`, `deleteMerchantTicket`, and tenant-side endpoints (`/auth/support-tickets...`), but `SupportView` does not use them.

**Live vs mock:** the ticket list, create, reply, and status changes are live API calls. Everything else is local/mock:
- `staffMembers` (assignee / forward list) is a hardcoded array of names.
- `ticketEvents` (Event logs modal) is hardcoded sample data.
- Contact details in the sidebar and contact-card popover come from `mockContacts` / `getContactInfo` (synthesized email/phone when a name is unknown).
- Forward submit, private notes, attachments, in-chat search, and "Generate AI reply" are UI-only (no API).

**Polling:** none — the list loads once on mount; the page mutates local state optimistically by re-mapping the ticket returned from each create/reply/status response (`upsertTicket`).

IDs are mapped at the boundary: API numeric `id` ↔ local string `tkt_<id>` (`apiIdToLocal` / `localIdToApi`), and `ApiSupportTicket` is mapped into the `SupportTicket` shape from [data/mockDashboardData](../../../data/mockDashboardData.ts) via `mapTicket`/`mapMessage`.

**First-response SLA:** the SLA state is computed server-side against a fixed platform default (240 minutes — per-tenant support preferences were removed with the Settings → Support tab) and arrives on each ticket payload as `first_response_at`, `first_response_deadline`, and `sla_status` (`'responded' | 'on_track' | 'approaching' | 'breached'`, type `SupportTicketSlaStatus` in [services/support.ts](../../../services/support.ts)). `mapTicket` carries these onto the local ticket as `firstResponseAt` / `firstResponseDeadline` / `slaStatus`, so every ticket now carries a populated SLA. The frontend only renders this — it does not compute deadlines client-side; the remaining-time label is derived from `firstResponseDeadline` via `formatTimeUntil`.

## State & interactions
Key state in `SupportView`: `tickets`, `loading`, `loadError`, `submitting`, `selectedTicketId`, `replyText`, `attachedFiles`, and a stack of filters (`statusFilter`, `sourceFilter`, `searchQuery`, `priorityFilter`, `categoryFilter`, `assignedAgentFilter`) plus modal/visibility flags (`showCreateModal`, `showForwardModal`, `showEventLogsModal`, `showFilters`, `showSidebar`, `showTicketMenu`, `showPrivateNotes`) and the `contactCard` popover anchor.

Derived: `filteredTickets` (search across ticket number / subject / assignee, AND-combined with the active filters), `selectedTicket` (selected id, falling back to first filtered ticket), `statusCounts` (powers the pill counts), and `activeFilterCount`.

User actions:
- **Search & filter** — list search box, plus the collapsible Status/Source/Priority/Category multi-select panel with a clear-all.
- **Select a ticket** — clicking a card sets `selectedTicketId`; the thread auto-scrolls to the latest message on selection/new message.
- **Change status** — the header single-select dropdown calls `updateTicketStatus` → PATCH `.../status`.
- **Reply** — Enter sends, Shift+Enter inserts a newline; the textarea auto-grows; pasting an image attaches it. Attachments are tracked in state (chips with remove) but **not uploaded** — only `content` is POSTed.
- **Private note (amber)** — composer toggles to an amber-tinted "Add private note (admin only)" mode; submitting just clears the field (no persistence).
- **In-chat search** — header magnifier filter-highlights matching messages and shows an "N found" count.
- **Contact card** — clicking a message avatar (or the sidebar) opens a positioned popover with mock contact info and a "View customer/driver/staff profile" button that navigates to `/dashboard/customers`, `/dashboard/drivers`, or `/dashboard/settings` (`tab: 'users'`).

## Dialogs & modals
- [CreateTicketModal](../../../views/dashboard/support/dialogs/CreateTicketModal.tsx) — `Add support ticket` form: Subject, Category, Priority, Source, optional Assign-to and Order reference, Message, and a tag chip input. Submit calls `createMerchantTicket`; disabled until subject + message are non-empty or while `submitting`. Auto-opens when arriving with `location.state.openNewTicket`.
- [ForwardTicketModal](../../../views/dashboard/support/dialogs/ForwardTicketModal.tsx) — shows the current assignee, a checkbox list of `staffMembers` to forward to, and an optional note. Submit is **UI-only** (`handleForwardSubmit` just closes/resets — no API).
- [EventLogsModal](../../../views/dashboard/support/dialogs/EventLogsModal.tsx) — a timeline of `ticketEvents` (hardcoded sample: Created / Assigned / Note / Escalated / Reply), important events flagged in brand blue.
- **Contact-card popover** — rendered inside `TicketSidebar` (a positioned overlay, not a separate file), launched from a message avatar.

## Empty, loading & error states
- **Loading** — while `loading && tickets.length === 0`, the center panel shows a brand-blue spinner with "Loading tickets...".
- **No tickets match filters** — the left list shows an inbox icon, "No tickets found", and "Try adjusting your filters".
- **No ticket selected** — the center panel shows a chat icon, "Select a ticket to view conversation", "Choose from the list on the left".
- **First response status** — in the details sidebar the First response row shows one of: responded (a check, once the first reply is sent), on track, approaching deadline (amber, with the remaining time), or breached (red). The whole row is hidden when no first-response target is set for the workspace. Tickets that are approaching or breached also surface a matching amber/red indicator on their list card.
- **Error** — `loadError` renders a dismissible red banner under the filter bar; covers load, create, reply, and status-update failures.

## File map
```
views/dashboard/support/
├── SupportView.tsx              # page: state, data load, layout, mappers
├── constants.tsx                # option lists + tone/color/icon/format helpers + MOCK contacts
├── components/
│   ├── StatusFilterBar.tsx      # status pills + "Add support ticket" button
│   ├── TicketList.tsx           # search, filter panel, ticket cards
│   ├── TicketConversation.tsx   # header, thread, reply/private-note composer, 3-dot menu
│   └── TicketSidebar.tsx        # ticket details + contact-card popover
└── dialogs/
    ├── CreateTicketModal.tsx    # new-ticket form (live POST)
    ├── ForwardTicketModal.tsx   # forward-to-staff (UI-only)
    └── EventLogsModal.tsx       # activity timeline (mock data)
```

## Notes
- **Partially wired.** List + create + reply + status are live; forward, private notes, attachment upload, in-chat search, event logs, and "Generate AI reply" are mock/UI-only. The "Generate AI reply" menu item fakes a response into the composer with a `setTimeout`. The legacy [ProgressReportView](../../../views/landing/ProgressReportView.tsx) note "ticket UI complete, backend wiring + AI pending" is now stale for the read/reply path but still accurate for forwarding and AI.
- **Sidebar contact data is mock.** Requester/assignee email/phone in `TicketSidebar` come from `getContactInfo`, not the API ticket payload.
- **First-response SLA is live (server-computed).** Unlike the mock items above, the sidebar "First response" row and the list-card amber/red indicator read `slaStatus` / `firstResponseDeadline` straight off the API ticket payload; the target is a fixed platform default (240 minutes) and the status (`responded` / `on_track` / `approaching` / `breached`) is evaluated server-side. The frontend renders only — no client-side deadline math beyond the `formatTimeUntil` countdown label.
- **Scope.** This inbox serves customer/driver → merchant tickets inside a workspace. Merchant → Routeit platform support is a separate system: the public Help Center's "Contact support" page (with a logged-in "My tickets" view) feeding the super-admin console's Support tickets inbox (see [admin/SupportTickets.md](../admin/SupportTickets.md)).
- **No polling.** The page loads tickets once; there is no refresh loop, so concurrent agent updates won't surface until reload. The shared dashboard sidebar badge (`openSupportTickets` in [DashboardLayout](../../../views/dashboard/layout/DashboardLayout.tsx)) is sourced separately.
- **TODO(api):** wire forward, private notes, attachment upload, and event logs to backend endpoints; consider reusing `updateMerchantTicket` for assignee changes.
