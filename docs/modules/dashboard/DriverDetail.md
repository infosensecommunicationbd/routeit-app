# Driver detail

> Module: `dashboard` · Source: [views/dashboard/drivers/DriverDetailPage.tsx](../../../views/dashboard/drivers/DriverDetailPage.tsx) · Route `/dashboard/drivers/:id` · Documented from current code

## Route(s)
- `/dashboard/drivers/:id` — tenant merchant dashboard (tenant subdomain) ; gated by `ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']}` (loginPath `/login`) and wrapped in `ActiveBranchProvider` + `DashboardLayout` (see [App.tsx](../../../App.tsx) line 417). `:id` is coerced with `Number(id)`; a non-finite id short-circuits the loaders.
- Deep link: `/dashboard/drivers/:id?section=documents` — `searchParams.get('section') === 'documents'` sets `focusDocuments`, which scrolls + flashes the Documents panel on the Profile tab.

## Purpose
The merchant-facing detail view for a single driver. A merchant or merchant owner reaches it by clicking a driver row in the drivers list (or a notification click-through). It shows the driver's identity, vehicle, live status, performance KPIs, home location, compliance documents, recent deliveries, an earnings breakdown, and an activity timeline.

From the header the merchant can assign an order to the driver, force them offline / set them available, or jump to the edit form. It is a read-and-act surface; the full editable form lives at the sibling `/dashboard/drivers/:id/edit` route (`DriverEditPage`).

## Layout & on-screen sections
Top to bottom inside `.dashboard-page`:

1. **PageHeader** — breadcrumb (`Drivers › <name>`) on the left; on the right four action buttons: `Assign order`, `Message driver` (opens a direct chat drawer with this driver), the block toggle (`Block driver` rose / `Unblock driver` emerald depending on suspension state, behind a confirm dialog), and the primary `Edit driver` button.
2. **HeroCard** — large avatar, display name, status pill (with colored dot), vehicle pill (icon + label + plate), and contact row (mailto email and tel phone, each with a copy button, joined date, and a "Last seen" stamp from the presence heartbeat when one is on record). Below it a divided KPI strip of five `StatCell`s: `Rating`, `Deliveries`, `On-time`, `Acceptance`, `Active orders`. When the account is flagged, an amber **Account flagged** banner (reason + since date) sits under the hero — the merchant-side mirror of the notice the driver sees in their own portal.
3. **Tab bar** — six tabs inside a white rounded card: `Profile`, `Verification` (an amber dot while the account is unverified or the vehicle awaits a decision), `Deliveries`, `Earnings`, `Reviews` (with the server-side total as a count badge), `Activity`. Active tab uses the brand blue `#2548AB` underline. Arriving with `?tab=verification` (the Edit page's hand-off) or `?section=documents` (notification deep link) opens the Verification tab directly.
4. **Tab body** (`p-6`) — renders the active tab:
   - **ProfileTab** — three-column grid: (col 1) Contact rows (phone and email each carry a copy button, since the row itself is a call / mail link), the **Emergency contact** card (name + tap-to-call phone with its own copy button, as the driver keyed it in from their portal, hidden when none), and the Vehicle card — now the full record the driver maintains: model, type and plate up top, then make / year / color / fuel chips (fuel by name, e.g. "Gasoline"), and the insurance policy number + expiry (the expiry reddens once past); (col 2) Home location card with "View on map" + branch assignment + **Delivery zones** chips (the same list the driver sees on their dashboard greeting) + read-only Dispatcher notes and Tags cards; (col 3) the Meta table (avg working hours, active orders, open tickets, last active, joined). The Dispatcher notes and Tags cards show internal labels kept by merchant staff (set on the edit page); they are visible to merchant staff only, never to the driver or customer, and each card is hidden entirely when nothing is on file.
   - **VerificationTab** — everything the merchant reviews and decides, read top to bottom in the order the review runs, with every action saving on click (no dropdown-then-Save anywhere):
     1. **Header card** — the driver's standing ("is verified and can take deliveries" / "isn't verified yet", with who verified them and when), a one-line "Still on the driver's side: …" note listing what the driver has yet to submit, and the **only** account-level buttons on the page: **Approve all pending (N)** (verifies every pending document and vehicle photo in one click; shown only while something is pending), **Verify driver** (labelled **Verify anyway** while the driver still has softer items outstanding, such as home location, payout details or vehicle fields, which can be verified past; it is disabled, with the reason, until identity documents, vehicle photos and a profile photo are on file **and the vehicle has been approved**, and the Step 3 rail entry then reads "Verified automatically once documents and the vehicle are approved", because approving the last document and the vehicle verifies the account by itself), or, once verified, **Withdraw verification** (opens a confirm dialog with an optional reason that is sent to the driver). Under it a three-step rail — *Step 1 · Documents*, *Step 2 · Vehicle*, *Step 3 · Driver account* — each with a done / needs-your-attention / waiting-on-the-driver state and a one-line detail; clicking a step scrolls to its card.
     2. **Step 1 · Documents** — one row per compliance slot the vehicle type needs (National ID, License, Insurance, Vehicle registration; a bicycle courier only owes identity papers), showing the status pill, file facts (name, size, uploaded, reviewed, expiry — red once expired) and the reason sent when rejected. Each row has **View** plus a single review control that offers the two moves valid for its state: pending → **Approve** / **Reject**; verified → **Undo** / **Reject**; rejected → **Approve** / **Undo**. **Undo** moves the item back to pending review without notifying the driver; **Reject** opens the shared reason dialog (reason required) and notifies them. A row menu holds **Replace file** and **Remove** (confirm dialog); an empty slot offers **Upload for the driver**.
     3. **Step 2 · Vehicle** — the vehicle summary (type · make model · plate) with its approval pill, a labelled **Details** block listing everything the driver entered (type, brand, model, year, color, fuel type, license plate; "Not provided" for a blank), then the photo gallery: every photo tile shows its status badge, an always-visible remove button, opens fullscreen on click, and carries the same Approve / Reject / Undo control underneath — so a photo verified by mistake can be undone or removed here. An **Add photo** tile uploads on the driver's behalf. Below the gallery sits the single vehicle decision: **Approve vehicle** / **Reject vehicle** while pending; **Reopen review** / **Reject vehicle** once approved; **Approve vehicle** / **Reopen review** once rejected (with the reason that was sent). Approving the vehicle also verifies its pending photos, and finishing both steps auto-verifies the account, so the common path is one or two clicks.
     A single notice strip under the header reports every outcome ("License verified.", "Vehicle photo moved back to pending review. The driver was not notified.", errors stay until the next action).
   - **DeliveriesTab** — list of recent delivery rows; each is a clickable card linking to `/dashboard/orders/:id`. The green "+earned" line only shows on rows that actually delivered, so in-flight or failed trips never imply a payout.
   - **ReviewsTab** — the customer reviews this driver has received: an average + total + star-distribution summary, then the individual reviews (stars, order number, date, customer, comment, tag chips); a review row links to its order.
   - **EarningsTab** — three period cards (Today / This week / This month), a Breakdown list (Delivery fees / Tips / Bonuses), and an average-per-delivery + active-orders footer card. Totals and the tip/bonus split mirror the driver's real earnings ledger, so the merchant's view matches the driver's own Earnings page.
   - **ActivityTab** — vertical timeline of activity events with type icons, covering two things at once. The driver's own activity (created, email and phone verified, went available, assigned an order, delivered it) carries no badge. Actions merchant staff took **on** this driver — verified or unverified the account, approved or rejected the vehicle, approved or rejected a document, blocked or unblocked them, decided a branch request, edited their details or reset their password, changed their dispatch status — are badged **Merchant** and name the staff member who did it on the timestamp line ("13h ago · 27/07/2026, 01:50 · by Sarah Chen"). Automatic events such as the low-rating flag are badged **System**. Decisions taken before the audit trail existed still appear, reconstructed from the driver's own record, though those may not know who to credit. The driver's own portal never shows this timeline — its recent-activity card is built from their deliveries only, so staff notes and names stay merchant-side.

## Components used
- [PageHeader](../../../views/dashboard/drivers/detail/PageHeader.tsx) — breadcrumb + action buttons.
- [HeroCard](../../../views/dashboard/drivers/detail/HeroCard.tsx) — identity + KPI strip; uses `getStatusColor`, `getVehicleIcon`, `getVehicleLabel` from [DriverHelpers](../../../views/dashboard/drivers/components/DriverHelpers.tsx) and shared [ProfileAvatar](../../../components/common/ProfileAvatar.tsx).
- [FlagBanner](../../../views/dashboard/drivers/detail/FlagBanner.tsx) — amber account-flagged notice under the hero (reason + since date); renders only when `is_flagged`.
- [VerificationTab](../../../views/dashboard/drivers/detail/tabs/VerificationTab.tsx) — assembler only; wires the pieces in `detail/verification/`: [VerificationHeader](../../../views/dashboard/drivers/detail/verification/VerificationHeader.tsx) (standing + rail + account buttons), [DocumentsStep](../../../views/dashboard/drivers/detail/verification/DocumentsStep.tsx), [VehicleStep](../../../views/dashboard/drivers/detail/verification/VehicleStep.tsx), the shared [ReviewActions](../../../views/dashboard/drivers/detail/verification/components/ReviewActions.tsx) control (Approve / Reject / Undo, used by document rows, photo tiles and the vehicle decision), [PhotoTile](../../../views/dashboard/drivers/detail/verification/components/PhotoTile.tsx), [StepCardHeader](../../../views/dashboard/drivers/detail/verification/components/StepCardHeader.tsx), [RejectReasonModal](../../../views/dashboard/drivers/detail/verification/components/RejectReasonModal.tsx) and [WithdrawVerificationModal](../../../views/dashboard/drivers/detail/verification/components/WithdrawVerificationModal.tsx) (both on the shared [ModalShell](../../../components/common/ModalShell.tsx)), and [steps.ts](../../../views/dashboard/drivers/detail/verification/steps.ts) (pure rail-state derivation). Data and mutations live in [useDriverEvidence](../../../views/dashboard/drivers/detail/verification/hooks/useDriverEvidence.ts) (one document fetch shared by documents and photos; review / undo / remove / upload / approve-all), [useVehicleDecision](../../../views/dashboard/drivers/detail/verification/hooks/useVehicleDecision.ts) and [useAccountVerification](../../../views/dashboard/drivers/detail/verification/hooks/useAccountVerification.ts). Row chrome, status pill and slot helpers are shared with the Edit page via [DocumentSlotRow](../../../views/dashboard/drivers/components/DocumentSlotRow.tsx), [ReviewStatusPill](../../../views/dashboard/drivers/components/ReviewStatusPill.tsx) and [documentSlots.ts](../../../views/dashboard/drivers/components/documentSlots.ts). Fullscreen photos use the shared [ImageLightbox](../../../components/common/ImageLightbox.tsx).
- [ProfileTab](../../../views/dashboard/drivers/detail/tabs/ProfileTab.tsx) — calls `useMapModal().openLocationViewer` from [MapModalProvider](../../../components/common/MapModalProvider.tsx) for "View on map". Internal `DispatcherNotesSection` / `TagsSection` render `driver.dispatcher_notes` / `driver.tags` read-only and return `null` when empty.
- [ChatPanel](../../../views/tenant/chat/ChatPanel.tsx) — side chat drawer rendered when `isChatOpen`; mounted with `role="merchant"`, `driverId`, `counterpartName`, `avatarUrl`, and `layout="side"`, dismissed via `onClose`.
- [DeliveriesTab](../../../views/dashboard/drivers/detail/tabs/DeliveriesTab.tsx) — uses `normalizeOrderNumber` from [services/orders](../../../services/orders.ts), `formatMoney` from [utils/money](../../../utils/money.ts) with `useMerchantBrand` for the merchant currency, and the shared [StatusBadge](../../../components/common/StatusBadge.tsx).
- [EarningsTab](../../../views/dashboard/drivers/detail/tabs/EarningsTab.tsx) — `formatMoney` from [utils/money](../../../utils/money.ts) with `useMerchantBrand` for the merchant currency.
- [ActivityTab](../../../views/dashboard/drivers/detail/tabs/ActivityTab.tsx) — `ActivityIcon` from [badges.tsx](../../../views/dashboard/drivers/detail/badges.tsx).
- [StatusToggleConfirmDialog](../../../views/dashboard/drivers/detail/StatusToggleConfirmDialog.tsx) — confirmation modal for the status toggle.
- [DocumentViewer](../../../components/common/DocumentViewer.tsx) — PDF/image viewer launched from the Documents panel.
- Shared formatters in [detail/formatters.ts](../../../views/dashboard/drivers/detail/formatters.ts) (`fullName`, `formatDate`, `formatRelative`).

This page does **not** use `DataTable`, `MapContainer`, `EmptyState`, or `InlineLoader`; it hand-rolls its own loading spinner, empty states, and (via the modal provider) an on-demand map.

## Data & API
All endpoints come from [services/drivers.ts](../../../services/drivers.ts) and go through `authorizedRequest` against `VITE_ROUTEIT_API_BASE_URL` (defaults to `http://routeit-api.test/api`). Each request appends `tenant_id` and sends the `X-Tenant-Domain` header. This is **live API data** — no mock fallback for the driver record itself.

- `fetchDriver(driverId)` → `GET /platform/merchant/drivers/{id}?tenant_id=…` — loads the `ApiDriver`; documents are normalized via `coerceDocumentStatuses`. Runs on mount and after a status toggle.
- `fetchDriverDeliveries(driverId, limit=25)` → `GET /platform/merchant/drivers/{id}/deliveries?tenant_id=…&limit=25` — lazy-loaded the first time the Deliveries tab opens.
- `fetchDriverEarnings(driverId)` → `GET /platform/merchant/drivers/{id}/earnings?tenant_id=…` — lazy-loaded on first Earnings tab open.
- `fetchDriverActivity(driverId, limit=40)` → `GET /platform/merchant/drivers/{id}/activity?tenant_id=…&limit=40` — lazy-loaded on first Activity tab open. Each event carries `source` (`driver` / `merchant` / `system`) and `actor` (the staff member's name, null when unknown), composed server-side by `DriverActivityService`: driver activity and staff decisions are merged into one stream, staff decisions coming from the append-only audit rows where they exist and from the driver's own record where they predate it. The endpoint sits behind the merchant actor guard — the driver app cannot reach it.
- `updateDriverStatus(driverId, status)` → `PATCH /platform/merchant/drivers/{id}/status` (body `{ status, tenant_id }`) — fired on confirming the status dialog; `force_offline` sends `offline`, `restore_online` sends `available`.
- `DriverDocumentsPanel` (Profile tab) calls its own endpoints: `GET/POST /platform/merchant/drivers/{id}/documents`, `POST /platform/merchant/drivers/documents/{docId}/review`, and `DELETE /platform/merchant/drivers/{id}/documents/{docId}`.

There is **no polling**. Tab data is fetched once and cached in state (the effect guards re-fetch with `if (… || deliveries) return`); switching tabs back and forth does not re-request. A status toggle calls `apiFetchDriver` again to refresh the record but does not invalidate the cached tab data.

Lazy tabs fail soft: deliveries/activity errors fall back to `[]`, earnings errors fall back to `null` (EarningsTab then derives values from the already-loaded `driver.earnings`).

## State & interactions
- `driver`, `isLoading`, `loadError` — primary record + its load lifecycle.
- `activeTab` (`'profile' | 'deliveries' | 'earnings' | 'activity'`) — drives the tab body and lazy fetch effects.
- `deliveries` / `earnings` / `activity` + their `isLoading*` flags — per-tab caches.
- `statusToggleConfirm` (`'force_offline' | 'restore_online' | null`) + `isTogglingStatus` — drive the confirm dialog and its busy state.
- `focusDocuments` — derived from `?section=documents`; passed to `DriverDocumentsPanel` as `focusOnMount`.
- `isChatOpen` — toggles the `ChatPanel` side drawer for messaging this driver.

Actions:
- **Assign order** — `navigate('/dashboard/orders', { state: { assignDriverId, assignDriverName } })` to hand off to the orders view's assignment flow.
- **Message driver** — `onMessage` sets `isChatOpen`, opening the `ChatPanel` side drawer for a direct merchant↔driver conversation; `onClose` clears it.
- **Status toggle** — opens `StatusToggleConfirmDialog`; on confirm calls `updateDriverStatus` and replaces the local driver record.
- **Edit driver** — `navigate('/dashboard/drivers/{id}/edit')`.
- **Back / breadcrumb** — `navigate('/dashboard/drivers')`.
- **Delivery row click / Enter / Space** — `navigate('/dashboard/orders/{deliveryId}')`.
- **Contact links** — `mailto:`, `tel:`, `sms:` anchors in the hero and Profile contact section, each paired with the shared `CopyButton` (dragging to select the link text used to fire the link instead).
- **Verify gate** — `VerificationHeader` and `steps.ts` read `verification_prerequisites.missing_evidence` (identity documents, vehicle photos, profile photo, worded for the merchant); while it is non-empty, Verify driver is disabled and the API refuses the verify call as well. The second hard gate is vehicle approval: `verifyBlocker()` in `steps.ts` also blocks while `vehicle_status !== 'verified'`, matching the API (422, and `verification_prerequisites.vehicle_approved`). `ready` / `outstanding_count` stay soft — a merchant can still verify past them.
- **View on map** — opens the shared location-viewer modal for the driver's home coordinates.
- Inside the Documents panel: upload/replace, status review (pending/verified/rejected with required rejection reason), remove, and view.

There is no edit-mode (amber) toggle, no bulk action, and no view-mode switch on this page — editing happens on the separate edit route.

## Dialogs & modals
- **StatusToggleConfirmDialog** — fixed overlay confirming force-offline ("will stop receiving new dispatch requests") or set-available ("will start receiving dispatch requests again"). Shows a `Saving…` state while the PATCH is in flight.
- **Location viewer** (via `MapModalProvider.openLocationViewer`) — on-demand map modal for the driver's home location, titled `"<name> · home"`.
- **DocumentViewer** — full-screen PDF/image viewer for a selected document, launched from `DriverDocumentsPanel`.
- **Message-driver chat drawer** — a side drawer opened by the header's **Message driver** button; it hosts a direct conversation between the merchant and this driver and closes from its own dismiss control.
- Native `window.confirm` — guards document removal inside the panel.

## Empty, loading & error states
- **Page loading** — while `isLoading`, renders a centered brand-blue spinner with "Loading driver…".
- **Load error / missing driver** — if `loadError` or no `driver`, renders a red "Driver not found" card with the error message and a "Back to drivers" button.
- **Deliveries tab** — "Loading deliveries…" while fetching; an empty state ("No deliveries yet" + per-driver hint) when the list is empty.
- **Earnings tab** — inline "Loading earnings…" line while fetching; never blank because if the earnings request fails it falls back to the last-known `driver.earnings` totals (and only then to an estimated split).
- **Activity tab** — "Loading activity…" while fetching; "No activity yet" empty state otherwise.
- **Profile tab** — Home location shows a dashed "No home location set" card when no address/coords; the Documents panel has its own load/error/empty handling per slot.

## File map
The page composes a flat `detail/` folder (no `dialogs/`/`filters/`/`main/` subfolders) plus shared driver components:

```
views/dashboard/drivers/
  DriverDetailPage.tsx          ← this page (route container, tabs, status toggle)
  detail/
    PageHeader.tsx              breadcrumb + Assign/Message/Block/Edit buttons
    HeroCard.tsx                avatar, status/vehicle pills, last seen, KPI strip
    FlagBanner.tsx              account-flagged notice (reason + since date)
    StatusToggleConfirmDialog.tsx  force-offline / set-available modal
    formatters.ts               fullName / formatDate / formatRelative
    badges.tsx                  ActivityIcon
    tabs/
      ProfileTab.tsx            contact, vehicle, home location, branch, dispatcher notes, tags, docs, meta
      DeliveriesTab.tsx         recent deliveries list → order detail links
      EarningsTab.tsx           period cards + breakdown + per-delivery
      ActivityTab.tsx           activity timeline
  components/
    DriverDocumentsPanel.tsx    shared (also used by DriverEditPage)
    DriverVehiclePhotosCard.tsx read-only photo gallery (detail page)
    DriverHelpers.tsx           getStatusColor / getVehicleIcon / formatCurrency / …
    DriverIcons.tsx             vehicle SVG icons

views/tenant/chat/
  ChatPanel.tsx                 merchant↔driver chat drawer (role="merchant", layout="side")
```

## Notes
- **No live polling / WebSocket.** Older summary docs (`docs/WHATS_BUILT.md`) describe a "Driver detail **modal**" — the current implementation is a full route page (`DriverDetailPage`), not a modal, and uses lazy per-tab fetches.
- **PerformanceSection was removed** from ProfileTab (see the inline comment): the hero KPI strip already shows Rating/Deliveries/On-time/Acceptance, so the circular-progress duplicate was dropped.
- **Earnings now mirror the driver's real ledger.** The backend builds the tab's totals and the Delivery-fees / Tips / Bonuses split from the driver's actual earning rows (`driver_earnings`) via the shared `DriverEarningsService::summary()` — the same figures the driver sees on their own Earnings page, so the two never disagree (tips are real customer tips; bonuses are referral/manual credits). If `fetchDriverEarnings` is still loading or errors, the tab renders a `Breakdown unavailable` state and a `—` per-delivery average rather than a fabricated `70/20/10` split — the split, breakdown and per-delivery average appear only when the real ledger payload is present, so the tab never shows invented numbers that contradict the driver's own Earnings page.
- **Earnings "earned" line is conditional.** DeliveriesTab only renders the `+<amount> earned` line for `status === 'delivered'` rows so in-flight/failed trips don't imply a payout.
- `coerceDocumentStatuses` normalizes legacy boolean/`background` document shapes into the `license / insurance / vehicle_registration` status trio used by the panel.
- `formatCurrency` is hard-coded to `en-US` / `USD` in DriverHelpers (no per-tenant currency yet).
