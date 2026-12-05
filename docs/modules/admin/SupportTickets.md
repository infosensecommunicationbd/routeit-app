# Support tickets

> Module: `admin` · Source: [views/admin/AdminSupportTicketsView.tsx](../../../views/admin/AdminSupportTicketsView.tsx) · Documented from current code

## Route(s)
- `/admin/support-tickets` — apex domain, inside the `/admin` group (ActorGuard `platform_admin`, AdminLayout shell).

## Purpose
The super-admin inbox for the **platform support channel**: requests that merchants and anonymous visitors send to Routeit from the public Help Center ("Contact support"). Unrelated to the merchant dashboard's own Support inbox, which serves customer/driver → merchant tickets inside a workspace.

Each ticket is a threaded conversation. Admin replies email the requester a notification with a private magic-link back to their thread (guests have no account; logged-in merchants also see the ticket under "My tickets" on the Help Center). An admin reply stamps the first response and flips the ticket to "Waiting on requester"; a requester reply reopens it.

## Layout & on-screen sections
1. **Header** — title, plus a live "N need attention · M total" line (attention = open + in progress; the same count powers the sidebar nav badge in `AdminLayout`).
2. **Filter row** — status chips (All + the five statuses), category select (Bug report / General question / Billing / Feature request / Other), priority select (Low → Urgent), and a debounced search box (ticket number, subject, requester name/email). All filters are **server-side** — changing one refetches.
3. **Three-pane inbox** — a full-height layout (fills the viewport, panes scroll internally) that stacks to a single column below `lg`. It uses the standard admin styling: the Routeit blue (`#2548AB`) accent, compact `rounded-xl` cards with light-gray borders and `shadow-sm`, and a tight header + filter row.
   - **Ticket list** (left) — rows with priority dot, mono ticket number (`RT-1001`+), subject, requester name with a merchant-name or "Guest" chip, status pill, and relative last-activity time.
   - **Conversation** (center) — header (subject, number, a one-click **"Mark as solved"** button when the ticket is still active, and the status pill), scrollable chat bubbles (admin right in brand blue, requester left with initials avatar; plain-text rendering with preserved whitespace), and the reply composer (Enter sends, Shift+Enter for a newline). A hint notes replies are emailed to the requester.
   - **Details sidebar** (right) — requester card (name, mailto link, and — for merchant tickets — a mono **merchant code** pill like `ALEX` alongside the tenant name/domain; a Guest chip otherwise), category, **status select** and **priority select** (save immediately), timeline (created / first response / last activity / message count), and a "Delete ticket" button behind the shared confirm dialog. The list rows also show the merchant code (falling back to tenant name, else "Guest") so the queue is scannable by merchant.
   - **Image attachments** — messages can carry up to 4 images (≤5 MB each, downscaled client-side). Admins attach them from the composer's "Attach image" button; thumbnails render in the bubbles on both sides and open fullscreen on click.

## Data & API
Service: [services/platformSupport.ts](../../../services/platformSupport.ts) (admin section — Bearer platform_admin token):
- `fetchAdminPlatformTickets(filters)` → `GET /platform/admin/support-tickets` (status/category/priority/search + pagination; response carries `open_count`).
- `replyAdminPlatformTicket` → `POST /platform/admin/support-tickets/:id/reply` (server sets `waiting_requester`, stamps `first_response_at`, emails the requester).
- `updateAdminPlatformTicketStatus` → `PATCH .../:id/status`; `updateAdminPlatformTicket` → `PATCH .../:id` (priority); `deleteAdminPlatformTicket` → `DELETE .../:id`.
- `fetchAdminOpenPlatformTicketCount()` — `per_page=1` list call, reads `open_count`; used by the `AdminLayout` nav badge (refreshed on route change, failures keep the last value).

Requester side (for context): public create `POST /platform/support-tickets` (throttled, honeypot-guarded, optionally authenticated — a merchant_owner token links user + tenant), merchant `GET/POST /platform/support-tickets/mine…`, and tokenized guest thread `GET/POST /platform/support-tickets/guest/:token…`. Requesters also have a self-serve **"Mark as solved"**: `POST …/mine/:id/resolve` (merchant) and `POST …/guest/:token/resolve` (guest) set the status to `resolved` — rejected with 422 on closed tickets, and a later requester reply reopens the thread. The 64-hex `access_token` is the guest credential; it is never serialized in API payloads and only appears inside the two transactional emails.

## State & interactions
- `statusFilter` / `categoryFilter` / `priorityFilter` / `search` (debounced 400ms from `searchInput`) drive the fetch effect; `selectedId` is preserved across refetches when the row still exists, else falls back to the first row.
- `upsertTicket` swaps the returned ticket into the list after reply/status/priority mutations (optimistic-by-response, no refetch).
- Delete goes through `ConfirmDialog` (danger variant, busy state, inline error).

## Empty, loading & error states
- Loading card while fetching; shared `EmptyState` when no tickets match ("New requests from the help center will appear here."); red banner on fetch/mutation failure; per-composer inline error on failed replies.

## Notes
- Statuses: `open`, `in_progress`, `waiting_requester` (admin-side label "Waiting on requester"; requester-side "Waiting on you"), `resolved`, `closed`. Requester replies on closed tickets are rejected (422); on resolved/waiting they reopen to open. Admin replies always flip to waiting_requester — including on closed tickets (deliberate reopen).
- **Mark as solved** exists on both ends: the admin conversation header has a one-click resolve (the status select still covers Closed and reopening), and requesters (merchant "My tickets" + guest thread) have their own button hitting the self-serve resolve endpoints. Resolved is soft — a requester reply reopens; Closed is the hard lock and remains admin-only.
- Priorities are admin-set only (`medium` default at create).
- **Merchant code tracking:** the admin payload includes `tenant_code` (the human-friendly `tenants.code`, e.g. `ALEX`) alongside `tenant_id`/`tenant_name`/`tenant_domain`, so a ticket is traceable to the exact merchant. Guest tickets have no code.
- **Attachments:** stored on the public disk under `support-tickets/`, returned per message as `attachments: string[]` of `/storage/...` URLs (host-prefixed by `resolveSupportImageUrl`). Requester create/reply and admin reply all accept multipart `images[]`; a message may be image-only (`message` is `required_without:images`). A failed disk write is skipped + logged (never persisted as a broken path); if the owning ticket/message write fails afterwards the just-stored files are rolled back; and **deleting a ticket purges its attachment files** so they don't stay reachable at their public URLs.
- **Public support pages** (`/help-center/support` + the guest `/t/:token` thread) render in a stripped `SupportLayout` — a compact bar with the Routeit logo (linked home) and a "Support" wordmark on the left, no marketing nav/footer/AI-chat, full-width — instead of the shared `LandingLayout`. The oversized hero is gone: the merchant "My tickets" panel leads with its own heading, and the guest form keeps a compact "Contact Routeit support" title.
- **Top-bar account menu:** the support bar's right side renders the shared `components/common/AccountMenu` — the same cluster as the marketing `Header`: the sales phone line plus Login + Sign up when signed out, or the avatar with a Dashboard / Log out dropdown when signed in. `AccountMenu` was extracted from `Header` (which now consumes it for its desktop cluster) so both surfaces stay identical; it self-resolves the dashboard URL per actor (`/admin`, `/driver/dashboard`, `/customer/dashboard`, or the tenant subdomain).
- **Requester list filter:** the merchant "My tickets" left pane uses the same shared filter UX as the rest of the app — a `FilterButton` inline with the search box that reveals a single-select `Status` `MultiSelectDropdown` (with per-status counts) and a `ClearAllButton`, instead of a wrapping status-chip row.
- **Email:** delivery runs through Resend (`MAIL_MAILER=resend` in the production env template; local dev stays on `log`). The creator is emailed on create and on every admin reply.
- Emails: ticket created → confirmation to requester; admin reply → notification with excerpt. Requester replies and status changes send nothing. Mail failures are logged, never fatal to the API call.
- No internal notes or multi-agent assignment in v1 (single super admin); the schema extends cleanly later.
