# Customer detail

> Module: `dashboard` · Source: [views/dashboard/customers/CustomerDetailPage.tsx](../../../views/dashboard/customers/CustomerDetailPage.tsx) · Route `/dashboard/customers/:id` · Documented from current code

## Route(s)
- `/dashboard/customers/:id` — tenant merchant dashboard (mounted inside the `/dashboard` shell `DashboardLayout`). Gated by `ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']}` in [App.tsx](../../../App.tsx); a logged-in customer or driver is bounced to their own portal. `:id` is parsed with `Number(id)` — a non-numeric param yields the not-found error state.
- Edit sibling lives at `/dashboard/customers/:id/edit` ([CustomerEditPage.tsx](../../../views/dashboard/customers/CustomerEditPage.tsx)); the header "Edit customer" button navigates there.

## Purpose
Full-page merchant view of a single customer record. It replaces the old slide-over/popup modal with a shareable, back-button-friendly route so a merchant can scan everything about a customer — contact details, lifetime stats, profile fields, saved addresses, staff notes, order history, an activity timeline, and feedback — and take quick actions (place an order, block/unblock, edit).

The primary customer record loads up front; the Orders, Activity, and Feedback tabs each lazy-load their data the first time the tab is opened.

## Layout & on-screen sections
Top to bottom inside `dashboard-page`:

1. **Page header** ([PageHeader.tsx](../../../views/dashboard/customers/detailPage/components/PageHeader.tsx)) — breadcrumb (`Customers › {name}`, breadcrumb root navigates back to `/dashboard/customers`) plus three action buttons: **New order**, a context-colored **Block**/**Unblock** toggle (rose when active, emerald when already blocked), and a primary **Edit customer**.
2. **Hero card** ([HeroCard.tsx](../../../views/dashboard/customers/detailPage/components/HeroCard.tsx)) — `ProfileAvatar`, display name, type badge (`getTypeColor`/`getTypeIcon`), status pill (`getCustomerStatusColor`), Verified/Pending pill, and clickable `mailto:`/`tel:` links + "Member since {date}". Below a divider, a 5-up **stat strip**: Total orders, Total spent, Avg rating (from feedback), Last order (relative), Addresses count.
3. **Tab strip** ([TabStrip.tsx](../../../views/dashboard/customers/detailPage/components/TabStrip.tsx)) — `Profile · Orders · Activity · Feedback`. Orders shows a `total_orders` count badge; Feedback shows the loaded feedback count badge once available.
4. **Active tab body** (`p-6`) renders one of the four tab components below.
5. **Block/unblock confirm dialog** ([BlockConfirmDialog.tsx](../../../views/dashboard/customers/detailPage/components/BlockConfirmDialog.tsx)) — only mounted while a toggle is pending.

### Profile tab ([ProfileTab.tsx](../../../views/dashboard/customers/detailPage/components/ProfileTab.tsx))
Responsive grid (up to 3 columns) of small sections: **Contact** (call / email / SMS quick links), **Personal** (date of birth, marketing opt-in pill), **Tags** (chips or "No tags"), **Delivery instructions**, **Internal notes** (amber, staff-only), **Notifications** (four `ToggleSwitch` rows: Email, SMS, Push, WhatsApp), and **Tracking link** (`https://track.routeit.com/customer/{id}` with a Copy button via `copyTrackingLink`). Below, a two-column row of **Saved addresses** (each with an optional "View on map" button that opens the shared map modal) and **Notes** (timestamped amber note cards with delete-on-hover plus an add-note textarea).

### Orders tab ([OrdersTab.tsx](../../../views/dashboard/customers/detailPage/components/OrdersTab.tsx))
Three summary tiles (Total orders, Total spent, Avg. order) then a list of order rows (order number via `normalizeOrderNumber`, status pill, total, item count, delivery type, driver, date). Each row is a button/`role="button"` that navigates to `/dashboard/orders/{order.id}`.

### Activity tab ([ActivityTab.tsx](../../../views/dashboard/customers/detailPage/components/ActivityTab.tsx))
Vertical timeline with a connecting rail; each event has a type icon (`getActivityIcon`), title, description, and relative+absolute timestamp.

### Feedback tab ([FeedbackTab.tsx](../../../views/dashboard/customers/detailPage/components/FeedbackTab.tsx))
Average-rating summary with a 5→1 star-distribution histogram, a **Request feedback** button (copies the feedback link; label flips to "Feedback link copied!"), then per-review cards (`StarRating`, optional order number, date, comment).

## Components used
- [PageHeader](../../../views/dashboard/customers/detailPage/components/PageHeader.tsx), [HeroCard](../../../views/dashboard/customers/detailPage/components/HeroCard.tsx), [TabStrip](../../../views/dashboard/customers/detailPage/components/TabStrip.tsx), [ProfileTab](../../../views/dashboard/customers/detailPage/components/ProfileTab.tsx), [OrdersTab](../../../views/dashboard/customers/detailPage/components/OrdersTab.tsx), [ActivityTab](../../../views/dashboard/customers/detailPage/components/ActivityTab.tsx), [FeedbackTab](../../../views/dashboard/customers/detailPage/components/FeedbackTab.tsx), [BlockConfirmDialog](../../../views/dashboard/customers/detailPage/components/BlockConfirmDialog.tsx), [LoadStates](../../../views/dashboard/customers/detailPage/components/LoadStates.tsx) (`LoadingState` + `ErrorState`).
- Shared: `ProfileAvatar` ([components/common/ProfileAvatar.tsx](../../../components/common/ProfileAvatar.tsx)), `ToggleSwitch` ([components/common/ToggleSwitch.tsx](../../../components/common/ToggleSwitch.tsx)), `useMapModal` / `openLocationViewer` ([components/common/MapModalProvider.tsx](../../../components/common/MapModalProvider.tsx)).
- Column/format helpers reused from the list view: `getTypeColor`, `getTypeIcon`, `getCustomerStatusColor`, `getStatusColor`, `getActivityIcon`, `StarRating`, `formatCurrency`, `formatDate`, `formatShortDate`, `formatRelativeDate`, `copyTrackingLink` from [views/dashboard/customers/components/CustomerColumns.tsx](../../../views/dashboard/customers/components/CustomerColumns.tsx). Order numbers normalized via `normalizeOrderNumber` from [services/orders.ts](../../../services/orders.ts).

This page does not use the shared `DataTable`/`EmptyState`/`InlineLoader` primitives — it ships its own inline empty/loading markup.

## Data & API
All data flows through [services/customers.ts](../../../services/customers.ts). Requests are tenant-scoped (Bearer token + `X-Tenant-Domain` header, `tenant_id` query/body param) and unwrapped from the standard `{ success, data }` envelope. Data loading is centralized in the [useCustomerDetail](../../../views/dashboard/customers/detailPage/useCustomerDetail.ts) hook.

Reads (per page lifecycle, no polling — everything is on-demand / one-shot):
- `GET /platform/merchant/customers/{id}` — `fetchCustomer`, the primary record (also re-run by `reload()` after note add/delete).
- `GET /platform/merchant/customers/{id}/orders?limit=20` — `fetchCustomerOrders`, first time the Orders tab opens.
- `GET /platform/merchant/customers/{id}/activity?limit=40` — `fetchCustomerActivity`, first time the Activity tab opens.
- `GET /platform/merchant/customers/{id}/feedback` — `fetchCustomerFeedback`, first time the Feedback tab opens.

Writes (triggered by user actions):
- `PUT /platform/merchant/customers/{id}/notification-preferences` — `updateNotificationPreferences`, optimistic per-toggle.
- `POST /platform/merchant/customers/{id}/notes` — `createCustomerNote`, then `reload()`.
- `DELETE /platform/merchant/customers/{id}/notes/{noteId}` — `deleteCustomerNote`, then `reload()`.
- `PATCH /platform/merchant/customers/{id}` — `updateCustomer` with `{ status }` to block/unblock.

`resolveAvatarUrl` turns the relative `avatar_url` into an absolute URL for the hero avatar. All data is live (no mock/local data on this page). Lazy tab loads are guarded against re-fetch (only run when the tab is active and its slice is still `null`) and against race conditions (a `cancelled` flag on unmount/param change); each tab swallows fetch errors into an empty list rather than surfacing an error.

## State & interactions
- Page-level state: `activeTab` (`'profile' | 'orders' | 'activity' | 'feedback'`); hook state for `customer`, `isLoading`, `loadError`, plus per-tab `orders`/`activity`/`feedback` and their loading flags.
- Inline state: `noteInput`, `isAddingNote`, `feedbackLinkCopied`, `statusToggleConfirm` (`'block' | 'unblock' | null`), `isTogglingBlock`.
- **Notification toggles** apply optimistically (`setCustomer` immediately, revert on failure).
- **Notes** — add (disabled until non-empty, "Saving…" while in-flight) and hover-to-delete; both `reload()` the customer afterward.
- **New order** navigates to `/dashboard/orders/create-advanced` carrying `customerId`/`customerName`/`customerEmail`/`customerPhone` in router `state` to prefill the advanced create-order wizard.
- **Order row** click/Enter/Space → `/dashboard/orders/{order.id}`.
- **Block/Unblock** opens the confirm dialog; confirming PATCHes `status` to `blocked`/`active` and updates the cached record.
- **Request feedback** copies `https://track.routeit.com/feedback/{id}` to the clipboard and flashes the copied label for 2.5s.
- **View on map** (per saved address with lat/lng) opens the shared location viewer modal.
- `avgRating` is derived from the loaded feedback list (`useMemo`) and feeds both the hero stat strip and the feedback summary, so it shows `-`/`0.0` until the Feedback tab has been opened.

There is no edit-mode (amber) toggle or bulk-action surface on this page — edits happen on the separate `/edit` route; the amber tint here is purely the styling of the internal-notes and notes blocks.

## Dialogs & modals
- **BlockConfirmDialog** — fixed-overlay confirm for block/unblock. Title/body and button color switch on `kind`; the action button shows "Saving…" while `isTogglingBlock`. Cancel/Confirm only; no other inputs.
- **Location viewer modal** — opened via `openLocationViewer` from the shared `MapModalProvider` when a saved address has coordinates (passes lat/lng, joined address string, and a `{name} · {label}` title).

## Empty, loading & error states
- **Initial load** — `LoadingState` (full-screen spinner, "Loading customer…") while the primary record is fetching.
- **Load error / missing customer** — `ErrorState` (red panel "Customer not found", the error message, and a "Back to customers" button) when `loadError` is set or `customer` is null.
- **Per-tab loading** — italic inline text ("Loading orders…" / "Loading activity…" / "Loading feedback…").
- **Empty data** — Orders: "No orders yet" illustration; Activity: "No activity yet"; Feedback: "No feedback yet" prompt to share the link (summary/histogram still render at 0); Profile: "No addresses saved" dashed card, "No notes yet", "No tags", "Not shared"/"No special instructions"/"No internal notes" placeholders.

## File map
```
views/dashboard/customers/
  CustomerDetailPage.tsx            ← this page (composition + handlers)
  detailPage/
    useCustomerDetail.ts            ← data-loading hook (record + lazy tab data)
    types.ts                        ← Tab type + per-component prop interfaces
    helpers.ts                      ← fullName(customer)
    components/
      PageHeader.tsx                ← breadcrumb + action buttons
      HeroCard.tsx                  ← avatar, badges, contact, stat strip
      TabStrip.tsx                  ← Profile/Orders/Activity/Feedback tabs
      ProfileTab.tsx                ← contact, personal, tags, notes, prefs, addresses
      OrdersTab.tsx                 ← order summary tiles + order rows
      ActivityTab.tsx               ← activity timeline
      FeedbackTab.tsx               ← rating summary + reviews
      BlockConfirmDialog.tsx        ← block/unblock confirm
      LoadStates.tsx                ← LoadingState + ErrorState
```
Cross-folder dependencies: [services/customers.ts](../../../services/customers.ts), [services/orders.ts](../../../services/orders.ts), [views/dashboard/customers/components/CustomerColumns.tsx](../../../views/dashboard/customers/components/CustomerColumns.tsx), and the shared common components noted above.

## Notes
- The file's own doc comment notes the old modal version is retained for backward compatibility, but the merchant side now routes here; no merchant caller uses the modal.
- Tab data is loaded lazily and cached for the page's lifetime — there is no manual refresh on the Orders/Activity/Feedback tabs, and no polling anywhere.
- Tab-fetch failures degrade silently to empty lists (only the primary record surfaces a visible error), so a backend 500 on one tab looks identical to "no data".
- This is the merchant-facing detail surface; it never exposes an order-number input (order creation is delegated to the advanced create-order wizard via router state), consistent with the customer-create invariants in docs/DEVELOPMENT_RULES.md.
