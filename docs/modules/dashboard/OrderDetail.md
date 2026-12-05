# Order detail

> Module: `dashboard` · Source: [views/dashboard/orders/OrderDetailPage.tsx](../../../views/dashboard/orders/OrderDetailPage.tsx) · Route `/dashboard/orders/:id` · Documented from current code

## Route(s)
- `/dashboard/orders/:id` — merchant dashboard (tenant subdomain `<merchant>.routeit.live`, also reachable on apex `routeit.live`). Nested under the `/dashboard` layout, which is gated by `ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']}` (see [App.tsx](../../../App.tsx) lines 408-413) and wrapped in `ActiveBranchProvider` + `DashboardLayout`. A logged-in customer or driver is bounced to their own portal.
- Related: `/dashboard/orders/:id/edit` routes to `AdvancedCreateOrderView` (the full edit wizard). The legacy `?edit=1` deep-link on this page redirects there.

## Purpose
The single-order detail page a merchant operator opens from the Orders list (or any order deep-link). It is the operational cockpit for one order: review the route/driver/customer, watch the lifecycle and SLA, advance status (assign, mark picked up, delivered, failed), cancel, reassign a driver, print the invoice or shipping label, duplicate the order, and edit tags inline.

The page is a **thin data-loading wrapper**: it fetches the order and driver roster, owns the toast and dialog state, and renders the shared order-detail surface as a full-page view (rather than a centered overlay). The same surface also opens as a modal from the Orders list, so the page and the in-list modal render pixel-identically.

## Layout & on-screen sections
Rendered by [OrderDetailModal](../../../views/dashboard/orders/dialogs/OrderDetailModal.tsx) (`variant="page"` → `dashboard-page min-h-screen` shell, rounded card, no dark backdrop):

- **HeaderBar** ([HeaderBar.tsx](../../../views/dashboard/orders/dialogs/orderDetail/components/HeaderBar.tsx)) — back arrow (→ `/dashboard/orders`), order number, `StatusBadge`, `StorePickupBadge` (store-pickup orders), a subline with delivery-type label + total, and the action toolbar: Edit (hidden when delivered/cancelled), Duplicate, Print invoice, Print shipping label (hidden when cancelled), and a close (X) button.
- **Two-column body** (`xl:grid-cols-[minmax(0,1fr)_minmax(26rem,30rem)]`):
  - **Left column (scrollable)**:
    - Top row of three cards: **RouteCard** (pickup = store/merchant, dropoff = customer), **DriverCard** (assigned driver with rating/on-time/active, or "Assign driver" CTA, or "Store pickup — no driver"), **CustomerCard** (avatar, email, phone, address, plus `CustomerIntelligence`).
    - **DeliveryRouteMap** — collapsible inline `DeliveryMap` (collapsed by default; chevron expands). Only renders when the order carries coordinates (`hasMapData`). Shows pickup → dropoff route, every stop pin, the live driver marker, and the merchant service-area polygon overlay. When expanded it now renders at a larger, taller size so the route reads more easily. The distance and estimated time it shows for the order match the figure shown for the same order in the Orders list (both read one shared route/ETA calculation).
    - **RecipientCard** — single-stop recipient block.
    - **StopsSection** — read-only numbered list, only when `stops.length > 1` (recipient, phone, proof-required / dropoff-type chips, scheduled time, notes).
    - **CancelledBanner / FailedBanner** — when status is `cancelled` / `failed`.
    - **OrderInformation** — grid of created/updated, delivery type, payment, priority, source, external ref, COD amount, dispatch strategy, vehicle preference, delivery window, scheduled/est/delivered times (conditional rows).
    - **FulfillmentEditor** ([FulfillmentEditor.tsx](../../../views/dashboard/orders/dialogs/orderDetail/components/FulfillmentEditor.tsx)) — a small "Fulfillment" card with a **Takeaway** / **Store pickup** toggle, pre-selected to the order's current type. Shown only while the order is still pending, with the helper line "You can change this while the order is pending." Once the order is dispatched (no longer pending) the card disappears and the type is fixed.
    - **TagEditor** ([TagChips.tsx](../../../views/dashboard/orders/components/TagChips.tsx)) — inline add/remove tags.
    - **NotesSection**, **ParcelSection**, **ItemsSection** (the receipt block: item rows, subtotal, delivery fee + breakdown lines, a green "Coupon CODE −$X" discount row when a coupon was applied, and the total), followed by the **Refunds** panel (`RefundManagementPanel`) for orders with something captured: it reviews any existing request, and offers **+ New refund** only once the order is delivered — before that it reads "Refunds open once the order is delivered — no payment is confirmed before then."
    - **Proof of delivery**: `ServerPODSection` (driver-app photo + delivered/completed timestamps, via `resolvePodPhotoUrl`) when `podPhotoUrl` is set; legacy `PODSection` ([DeliveryInfo.tsx](../../../views/dashboard/orders/components/DeliveryInfo.tsx)) when seed `pod` is present.
  - **Right rail** ([RightRail.tsx](../../../views/dashboard/orders/dialogs/orderDetail/components/RightRail.tsx), `hidden xl:flex`): Status & SLA card (`StatusStepper`, `SLAIndicator`) with the contextual primary action (Assign driver / Mark picked up / Delivered + Mark failed), or a cancelled/failed summary card; a `TrackingLinkSection` (copy/send public tracking link); the **LifecyclePanel** ([LifecyclePanel.tsx](../../../views/dashboard/orders/components/LifecyclePanel.tsx)) — the "Time tracking" timeline, where each lifecycle stage shows its real recorded time and a stage that was reached but has no recorded timestamp reads "Time not recorded" instead of a misleading fallback (last-updated) time; and a "Recent events" card (latest 4 events) where each event names who performed it: the team member who created, assigned, delivered, failed or cancelled the order, the customer (customer-placed or customer-cancelled orders), "Auto-dispatch", or the driver (accepting an offer, completing or cancelling from the driver app). Older orders recorded before attribution existed show no actor line rather than a guess.
- **Toast** — fixed bottom-right confirmation toast after every action.

## Components used
- [OrderDetailModal](../../../views/dashboard/orders/dialogs/OrderDetailModal.tsx) — shared shell, rendered with `variant="page"`.
- orderDetail sub-components: [HeaderBar](../../../views/dashboard/orders/dialogs/orderDetail/components/HeaderBar.tsx), [RouteCard](../../../views/dashboard/orders/dialogs/orderDetail/components/RouteCard.tsx), [DriverCard](../../../views/dashboard/orders/dialogs/orderDetail/components/DriverCard.tsx), [CustomerCard](../../../views/dashboard/orders/dialogs/orderDetail/components/CustomerCard.tsx), [DeliveryRouteMap](../../../views/dashboard/orders/dialogs/orderDetail/components/DeliveryRouteMap.tsx), [RecipientCard](../../../views/dashboard/orders/dialogs/orderDetail/components/RecipientCard.tsx), [StopsSection](../../../views/dashboard/orders/dialogs/orderDetail/components/StopsSection.tsx), [StatusBanners](../../../views/dashboard/orders/dialogs/orderDetail/components/StatusBanners.tsx), [OrderInformation](../../../views/dashboard/orders/dialogs/orderDetail/components/OrderInformation.tsx), [FulfillmentEditor](../../../views/dashboard/orders/dialogs/orderDetail/components/FulfillmentEditor.tsx), [NotesSection](../../../views/dashboard/orders/dialogs/orderDetail/components/NotesSection.tsx), [ParcelSection](../../../views/dashboard/orders/dialogs/orderDetail/components/ParcelSection.tsx), [ItemsSection](../../../views/dashboard/orders/dialogs/orderDetail/components/ItemsSection.tsx), [RightRail](../../../views/dashboard/orders/dialogs/orderDetail/components/RightRail.tsx).
- Shared `views/dashboard/orders/components`: [StatusBadge / StatusStepper](../../../views/dashboard/orders/components/StatusBadge.tsx), [StorePickupBadge](../../../views/dashboard/orders/components/StorePickupBadge.tsx), [LifecyclePanel](../../../views/dashboard/orders/components/LifecyclePanel.tsx), [TagChips / TagEditor](../../../views/dashboard/orders/components/TagChips.tsx), [DeliveryInfo](../../../views/dashboard/orders/components/DeliveryInfo.tsx) (`PODSection`, `ServerPODSection`, `TrackingLinkSection`, `SLAIndicator`), [SourceBadge](../../../views/dashboard/orders/components/SourceBadge.tsx) (`CustomerIntelligence`).
- Cross-module shared: [DeliveryMap](../../../components/common/DeliveryMap.tsx) (built on `MapShell`), [ReassignDriverModal](../../../components/common/ReassignDriverModal.tsx), [ProfileAvatar](../../../components/common/ProfileAvatar.tsx).
- Print helpers from the scanner module: `printInvoices` / `dummyOrderToInvoiceData` ([Invoice.tsx](../../../views/dashboard/scanner/components/Invoice.tsx)), `printShippingLabels` / `apiLabelToLabelData` ([ShippingLabel.tsx](../../../views/dashboard/scanner/components/ShippingLabel.tsx)).
- Mappers: [apiOrderToDummy](../../../views/dashboard/orders/apiOrderToDummy.ts) (ApiOrder → `DummyOrder`), [apiDriverToAvailable](../../../views/dashboard/orders/apiDriverToAvailable.ts).

## Data & API
Live API throughout (no mock data on this page). Endpoints from [services/orders.ts](../../../services/orders.ts), [services/drivers.ts](../../../services/drivers.ts), [services/labels.ts](../../../services/labels.ts), with `merchantBrand` / `serviceArea` for map overlays. Base URL `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`); all calls are bearer-auth + `X-Tenant-Domain` scoped.

- `fetchOrder(id)` → **GET** `/platform/merchant/orders/{id}` — on mount and after every mutation (`reload()`).
- `fetchDrivers({ per_page: 100 })` → **GET** `/platform/merchant/drivers?per_page=100` — once on mount, for the reassign/assign roster + driver-card enrichment.
- `updateOrderStatus(id, payload)` → **PATCH** `/platform/merchant/orders/{id}/status` — backs status advance, assign (`status: 'assigned'`, `driver_id`, `driver_name`), cancel (`status: 'cancelled'`, `cancel_reason`), and fail (`status: 'failed'`, `failure_reason`, `failure_notes`).
- `updateOrderFulfillment(id, fulfillmentType)` → **PATCH** `/platform/merchant/orders/{id}/fulfillment` — backs the `FulfillmentEditor` toggle (`fulfillment_type: 'takeaway' | 'store_pickup'`). Pending-only; the backend rejects the change after dispatch. On success the page calls `reload()`.
- `createOrder(payload)` → **POST** `/platform/merchant/orders` — Duplicate; forwards the source order's `delivery_fee`, pickup + dropoff `lat`/`lng` and `cod_amount` so the backend reprices the copy identically (without coords it reprices at ~0 distance and falls back to the per-type base rate), and omits any recipient or customer phone that isn't E.164, plus any customer email that isn't a plausible address (any of these would 422 the stricter merchant validator on a customer-placed source order). Recipient/dropoff email carries no merchant-side format rule, so it is forwarded as-is. Navigates to the new order's detail page.
- `createLabelForOrder(id)` → **POST** `/platform/merchant/labels/for-order/{id}`, then `markLabelPrinted(labelId)` → **POST** `/platform/merchant/labels/{labelId}/mark-printed` — Print shipping label.
- Map overlays: `useMerchantBrand()` / `getCachedMerchantBrand()` (merchant pin + invoice branding), `useServiceAreaPolygons()` (coverage polygon), `resolvePodPhotoUrl()` (POD photo host resolution). The embedded `DeliveryMap` consumes coords carried on the order — this page does **not** poll `map-data`; the live-tracking poll lives in the separate `TrackOrderModal`.

No polling on this page — it refetches only via `reload()` after a successful mutation. Tag edits are local-only optimistic state (`handleTagUpdate` updates the in-memory order; there is no tag-persist API call here).

## State & interactions
- Local state: `order` (`DummyOrder`), `drivers`, `isLoading`, `loadError`, `toast`, and dialog targets `assignTarget` / `cancelTarget` / `failTarget`, plus `printingLabel` (guards double-clicks on label print).
- `reload()` re-fetches the order and remaps it; called after every status mutation so the UI reflects server truth.
- Header actions: Edit → `/dashboard/orders/{id}/edit`; Duplicate → create + navigate to the clone (carries over the original's priced delivery fee, pickup/dropoff coordinates and COD amount so the copy reprices identically instead of falling back to the per-type base rate, and drops any recipient or customer phone that isn't E.164, plus any customer email that isn't a plausible address, so the copy still succeeds); Print invoice (opens print window via `printInvoices`); Print shipping label (create label → print → mark printed).
- Right-rail / card actions (status-gated): pending → Assign driver; assigned → Mark picked up (`in_transit`); in_transit → Delivered (`delivered`) or Mark failed (opens dialog). Each resolves to a toast like `Order marked in transit`.
- Fulfillment toggle (pending only): `FulfillmentEditor` holds its own `mode` state, seeded from `order.fulfillmentType` (falling back to the store-pickup marker for legacy rows). Selecting the other mode optimistically flips the toggle, `PATCH`es via `updateOrderFulfillment`, then `reload()`s; on failure it reverts the toggle and surfaces an error toast. Success toasts read `Order set to takeaway` / `Order set to store pickup`. The card returns `null` once `order.status !== 'pending'`.
- Card deep-links: DriverCard → `/dashboard/drivers/{id}`, CustomerCard → `/dashboard/customers/{id}` (closes first so the destination mounts clean).
- Map: collapsed by default (`mapCollapsed`); chevron toggles. `DeliveryMap` exposes its own fullscreen affordance (the standalone overlay was removed — "M5").
- Deep-link: `?edit=1` redirects (`replace`) to the edit wizard once the order has loaded.

## Dialogs & modals
- [ReassignDriverModal](../../../components/common/ReassignDriverModal.tsx) — opened when assigning or reassigning a driver. Shows the driver roster (vehicle, status, rating, on-time, active orders, open tickets), highlights the current driver, and applies the chosen driver to the order on confirm. Shared with other surfaces.
- [CancelDialog](../../../views/dashboard/orders/dialogs/CancelDialog.tsx) — a cancel-reason picker (Customer requested, Out of stock, Driver unavailable, Duplicate order, Incorrect address, Other); confirming cancels the order with the chosen reason.
- [FailedDeliveryDialog](../../../views/dashboard/orders/dialogs/FailedDeliveryDialog.tsx) — a failure-reason picker plus free-text notes, showing the next attempt number; confirming marks the delivery failed and records the chosen reason and notes.

> Not launched from this page: [TrackOrderModal](../../../views/dashboard/orders/dialogs/TrackOrderModal.tsx) and `CatalogPickerModal` live in the orders folder but belong to the Orders list / create-order surfaces, not this page.

## Empty, loading & error states
- **Loading**: full-screen centered spinner with "Loading order…" while the initial `fetchOrder` is in flight.
- **Error / not found**: red error card ("Order not found" + the error message, or "No order with that id") with a "Back to orders" button. Triggered by a non-numeric `:id` ("Invalid order id"), a failed fetch, or a null order.
- **Driver roster failure**: silently falls back to `[]` (the driver list is non-critical — assignment just shows an empty roster).
- **No map data**: the `DeliveryRouteMap` block is omitted entirely when the order has no usable coordinates.
- **Fulfillment editor hidden after dispatch**: the "Fulfillment" card with the Takeaway / Store pickup toggle appears only while the order is still pending. Once the order moves past pending it disappears, since the fulfillment type is fixed at that point.

## File map
The page is one file; the bulk of the UI lives under the shared `dialogs/orderDetail/` tree:

```
views/dashboard/orders/
  OrderDetailPage.tsx           # this page — data loader + dialog/toast host
  apiOrderToDummy.ts            # ApiOrder → DummyOrder mapper
  apiDriverToAvailable.ts       # ApiDriver → AvailableDriver mapper
  dialogs/
    OrderDetailModal.tsx        # shared shell (variant="page" here)
    CancelDialog.tsx            # cancel reason picker
    FailedDeliveryDialog.tsx    # failed-delivery reason + notes
    orderDetail/
      types.ts                  # OrderDetailModalProps
      helpers.ts                # coord extraction + DeliveryMap prop builders
      components/
        HeaderBar.tsx  RouteCard.tsx  DriverCard.tsx  CustomerCard.tsx
        DeliveryRouteMap.tsx  RecipientCard.tsx  StopsSection.tsx
        StatusBanners.tsx  OrderInformation.tsx  FulfillmentEditor.tsx
        NotesSection.tsx  ParcelSection.tsx  ItemsSection.tsx  RightRail.tsx
  components/                   # shared order components (StatusBadge, LifecyclePanel,
                                #   TagChips, DeliveryInfo, SourceBadge, StorePickupBadge, …)
```

## Notes
- This page is a wrapper over `OrderDetailModal`; to change the detail layout, edit the modal + `orderDetail/components`, not this file. The same modal opens in `variant="modal"` from the Orders list.
- Inline edit mode is gone. Editing always routes to the full Add-order-style wizard at `/dashboard/orders/{id}/edit` (`AdvancedCreateOrderView`); the legacy `?edit=1` query param redirects there.
- The fullscreen map overlay was removed ("M5"); the inline `DeliveryMap` now provides its own fullscreen control.
- The embedded map's distance/ETA figure is threaded into `buildDeliveryMapProps` (`helpers.ts`) from the shared `useOrderRouteEta` calculation — the same source the Orders list cell reads — so the two never disagree. `DeliveryMap` only falls back to summing its own OSRM legs when no shared figure is supplied (e.g. terminal orders, which show no route figure on either surface).
- **TODO(api) — tag persistence**: `handleTagUpdate` only mutates local state. There is no call to a tag-persist endpoint here, so tag edits made on this page are not saved server-side (unlike `notes` / `dispatch_notes`, which have `updateOrderDetails` → PATCH `/platform/merchant/orders/{id}`, though that helper is not wired into this page).
- The merchant order number shown in the header is rendered as-is and marked `data-no-sentence-case="true"`; `normalizeOrderNumber` (in `services/orders.ts`) handles canonical casing upstream.
- **Recent events attribution**: the timeline is synthesized in `apiOrderToDummy.ts`; actor lines come from `timelineActors.ts`, which reads the backend attribution snapshot columns `created_by_type/_name`, `assigned_by_type/_name` (`merchant` | `auto_dispatch` | `driver`), `completed_by_type/_name` (`merchant` | `driver`, covers delivered AND failed) and `cancelled_by` + `cancelled_by_name`. They are stamped server-side at every write site via `App\Domains\Orders\Support\OrderActor` (merchant create/edit/publish/status update in `OrderService`, `AutoDispatchService` auto-assign/offer/accept/broadcast-accept, driver accept/cancel in `DriverAppController`, driver status/complete-stop in `DriverOrderService`, customer create/cancel in `CustomerOrderController`) and are emitted only on the merchant order payload. Null on legacy rows — the label helpers then return an empty actor and `RightRail` hides the line.
