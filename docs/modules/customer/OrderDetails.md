# Customer order details

> Module: `customer` · Source: [views/tenant/customer/CustomerOrderDetailsView.tsx](../../../views/tenant/customer/CustomerOrderDetailsView.tsx) · Route `/customer/dashboard/orders/:orderNumber` · Documented from current code

## Route(s)
- `/customer/dashboard/orders/:orderNumber` — tenant customer dashboard (tenant subdomain). Guarded by `ActorGuard` with `allowedActors={['tenant_customer']}` and `loginPath="/customer/login"`, nested inside `CustomerDashboardLayout`. Registered in [App.tsx](../../../App.tsx) after the `orders/trash` route so the literal `trash` segment is not captured as an `:orderNumber`.
- The old `/customer/dashboard/tracking` page was removed; it now `Navigate`-redirects to `/customer/dashboard/orders`. Live tracking happens inline on this detail page instead.

## Purpose
The signed-in storefront customer's read-mostly detail view for a single order. It is the customer-facing mirror of the merchant `OrderDetailModal` (`variant="page"`): same two-column shell, same card chrome, but trimmed to the fields a customer should see and with only customer-side actions (track, reorder, cancel, tip, refund, review, contact support). Every merchant-only action (Edit / Duplicate / Print / Print label) is intentionally omitted.

It loads the order by its human `order_number` from the URL, renders the route/driver/your-details summary, a collapsible live delivery-route map, the order-information grid, the itemized receipt, and a right-rail status stepper + quick-actions block. It polls a shared map-data endpoint to drive the live driver pin and a full-screen tracking overlay.

## Layout & on-screen sections
Top to bottom, inside a single rounded `order-detail-modal-shell` card:

- **Header bar** — back arrow (→ `/customer/dashboard/orders`), `order.orderNumber` (opted out of the sentence-case DOM pass via `data-no-sentence-case="true"` so the tenant prefix like `#ALEX-0017` is not lowercased), a status pill from `STATUS_CONFIG`, plus a subline with the delivery-type label and total. No action buttons live in the header (Track live moved to the right rail).
- **Two-column body** (`xl:grid-cols-[minmax(0,1fr)_minmax(26rem,30rem)]`):
  - **Left column (scrolls):**
    - **3-up summary row** — *Route* card (pickup = merchant brand name, dropoff = customer name + address), *Driver* card (photo via `ProfileAvatar`, name, friendly vehicle label, optional ★rating + plate, inline "Track" chip while in motion, or a "Waiting for driver…" / "No driver was assigned" placeholder — the same driver fields the My-orders list cell now surfaces; the avatar + name are tappable → the [customer driver profile](DriverProfile.md) when a driver is assigned), and *Your details* card (customer avatar/name/email/phone + delivery address).
    - **Delivery route map** — `DeliveryRouteMap` collapsible card (collapsed by default); hidden entirely when there are no usable coords. When expanded it now renders as a large, tall map — the same enlarged route card the merchant order detail uses — for an easier read of the pickup → dropoff route.
    - **Cancelled / failed banner** — red callout when the order ended off-track; reads "Order cancelled" or "Delivery failed" from the granular backend status.
    - **Order information grid** — Placed, Delivery type, Payment, Priority, plus conditional ETA (when trackable) and Delivered at (when delivered). Total is intentionally omitted here (shown in the receipt).
    - **Order summary** — `OrderSummaryCard` with itemized lines and a receipt.
  - **Right rail (`aside`, sticky-ish, gradient bg):**
    - **Status & SLA card** — the canonical 5-step horizontal stepper (Pending → Driver assigned → Picked up → On the way → Delivered) driven by the granular backend status (`rawStatus` → `TRACKING_STEPS` / `statusToStepIndex` from [services/orderStatus.ts](../../../services/orderStatus.ts)), so it matches the public tracker step-for-step; collapses to a single-line red "Order cancelled" / "Delivery failed" callout for terminal off-track states. The status pill and badge labels also come from the shared vocabulary so the wording is identical to the merchant, driver, and public surfaces.
    - **Quick actions card** — 2-col button grid: Rate (delivered, not yet reviewed — also reachable from the My-orders list "Rate driver" action via `?review=1`), Reorder, Track live (in motion), Contact support, Cancel order (when cancellable), a "Refund pending review" pill (when a refund is in flight), and a "Request a refund" link (only once the order is delivered, with no refund already in flight).
    - **Share tracking link** — `TrackingLinkPanel` (non-cancelled orders with a `trackingUrl`).
    - **Proof of delivery** — `PodPhotoCard` (delivered orders).
    - **Tip CTA** — `TipCallToAction` (delivered, untipped, within the 7-day window).
- **Full-screen live tracking overlay** — fixed `z-[120]` panel rendering the shared `DeliveryMap`; opened via `?track=1` or the "Track" / "Track live" buttons, closed via the close button or Escape.

## Components used
Page-local (under `orderDetails/`):
- [OrderSummaryCard](../../../views/tenant/customer/orderDetails/components/OrderSummaryCard.tsx) — itemized lines + receipt; prefers the backend `feeComponents` (cents) block, falls back to `breakdownFor` derived values, surfaces a coupon discount row ("Coupon CODE −$X") when one was applied, a per-tip line, and a "You tipped" pill.
- [PodPhotoCard](../../../views/tenant/customer/orderDetails/components/PodPhotoCard.tsx) — proof-of-delivery thumbnail; opens [Lightbox](../../../views/tenant/customer/orderDetails/components/Lightbox.tsx) full-screen.
- [TipCallToAction](../../../views/tenant/customer/orderDetails/components/TipCallToAction.tsx) — amber "Tip your driver" prompt.
- [TrackingLinkPanel](../../../views/tenant/customer/orderDetails/components/TrackingLinkPanel.tsx) — copy/share the public tracking URL (Web Share API with clipboard fallback).
- [NotFoundState](../../../views/tenant/customer/orderDetails/components/NotFoundState.tsx) — order-not-found empty state.
- [Toast](../../../views/tenant/customer/orderDetails/components/Toast.tsx) — bottom-right success/error toast.

Shared / cross-module:
- [DeliveryMap](../../../components/common/DeliveryMap.tsx) — the shared multi-role map (rendered in the full-screen overlay; `viewerRole='customer'`).
- [DeliveryRouteMap](../../../views/dashboard/orders/dialogs/orderDetail/components/DeliveryRouteMap.tsx) — the merchant order-detail's collapsible inline map card, reused here.
- [ProfileAvatar](../../../components/common/ProfileAvatar.tsx) — driver and customer avatars.
- [CustomerOrderReviewModal](../../../views/tenant/customer/dialogs/CustomerOrderReviewModal.tsx) — post-delivery rating modal.
- `MapPolygon` from [MapShell](../../../components/common/MapShell.tsx) — service-area polygon shape.

## Data & API
All endpoints are consumed through [services/orders.ts](../../../services/orders.ts) (token-authorized; customer scope is enforced server-side by email/phone match). `orderNumber` from the URL is passed straight through — every endpoint resolves either the numeric id or the human `order_number`.

- **Load order** — `fetchMyCustomerOrder(orderNumber)` → `GET /customer/orders/{idOrNumber}` → `{ order: CustomerOrderDetail }`. Mapped into the UI shape via `detailToLocal`; driver subset via `extractDriverInfo`. Re-runs on mount and whenever `refreshKey` bumps.
- **Live map data (polled)** — `fetchCustomerOrderMapData(orderNumber)` → `GET /customer/orders/{idOrNumber}/map-data` → `OrderMapData`. Fetched once on mount, then re-polled every **10 s** (`window.setTimeout(tick, 10_000)`) until the order reaches a terminal status (`delivered` / `failed` / `cancelled`), at which point it fetches once more and stops. Re-runs on `refreshKey`. This payload (merchant logo, granular `order_status`, multi-stop completion, live driver pin, distance/ETA, POD URL) is the same contract the merchant Track modal and driver app consume.
- **Cancel** — `cancelCustomerOrder(orderNumber, { reasonCode, reason })` → `PATCH /customer/orders/{idOrNumber}/cancel` (body: `reason_code`, `reason`). Allowed only while the raw backend status is `pending` or `assigned`; bumps `refreshKey` on success.
- **Tip** — `tipCustomerOrder(orderNumber, cents)` → `PATCH /customer/orders/{idOrNumber}/tip` (body: `amount_cents`). Single-tip rule + 7-day window enforced server-side (409 if already tipped).
- **Refund request** — `requestCustomerOrderRefund(orderNumber, { reason, notes, amountCents })` → `POST /customer/orders/{idOrNumber}/refund-request`. Backend answers 409 if a pending/processing refund exists; the modal surfaces the error string verbatim.
- **Review** — submitted from `CustomerOrderReviewModal` via `submitCustomerOrderReview(orderId, …)` → `POST /customer/orders/{orderId}/review`.

Supporting services / hooks: `resolveMerchantLogoUrl` + `useMerchantBrand` (warehouse pin avatar/label), `useServiceAreaPolygons` (map polygons), `getAuthSession` (customer name/email/phone for the "Your details" card), `getStoredCustomerAvatarUrl` + `CUSTOMER_AVATAR_UPDATED_EVENT` (customer avatar, re-reads on the shared profile-upload event), `resolvePodPhotoUrl` (POD photo URL resolution), and `DriverVehicleType` typing for the driver pin.

**Mock fallback (dev only):** live data with a dev safety net — in development, if `fetchMyCustomerOrder` rejects, the view falls back to a `mockCustomerOrders` row (from [orderData](../../../views/tenant/customer/orderData.ts)) matched by `orderNumber`, with the extra fields nulled, so the page is not blank while the API is down. In production a failed load sets `loadError` and renders an explicit error/retry state instead of fabricating an order.

## State & interactions
- **Core state:** `order` (UI shape), `detail` (raw `CustomerOrderDetail`, kept for map coords/vehicle type), `driverInfo`, `mapData` (polled), `loading`, `loadError`, `refreshKey` (forces re-fetch after a mutation).
- **Map state:** `mapCollapsed` (inline route card, collapsed by default), `showTrackMap` (full-screen overlay; initialized from `?track=1`, also closes on Escape).
- **Derived gating flags:** `canTrack` (`assigned` | `picked_up` | `in_transit` — the canonical in-motion statuses), `canCancel` (raw backend status `pending` | `assigned`), `canReorder` (`delivered` | `cancelled`), `canTip` (delivered, `tipCents === 0`, within `TIP_WINDOW_MS` of `deliveredAt`), `canRequestRefund` (delivered only — no payment is confirmed before then — and no in-flight refund; the API enforces the same rule on the request), `refundInFlight` (refund status `pending`/`processing`).
- **Actions:** back to list, Track live (opens overlay), Reorder (navigates to `/customer/dashboard/orders?action=create`), Contact support (navigates to `/customer/dashboard/support`), Cancel order, Add tip, Request refund, Rate.
- **`DeliveryMap` props** are memoized: the live `mapData` payload is preferred (granular status, driver pin, merchant logo, multi-stop completion, distance/ETA, POD); a pickup/dropoff-only fallback built from `detail` coords paints for the sub-second before the first poll lands; `null` (map card hidden) when no usable coords. On multi-stop orders the first stop pin carries the customer's photo (same avatar the single-dropoff pin uses).
- **Live status sync:** when the 10s map-data poll returns a status different from the loaded detail's, the detail is silently re-fetched (no loading flash) so the status badge, Time-tracking timeline, and Track/Cancel gating advance while the page is open.
- Each successful mutation shows a `Toast` and bumps `refreshKey` so the new status/side effects surface without a manual reload.

## Dialogs & modals
- [CancelOrderModal](../../../views/tenant/customer/orderDetails/dialogs/CancelOrderModal.tsx) — reason chips (`changed_mind`, `wrong_address`, `taking_too_long`, `driver_not_responding`, `duplicate_order`, `other`) + free-text (required when `other`); confirms the cancel.
- [TipModal](../../../views/tenant/customer/orderDetails/dialogs/TipModal.tsx) — $1/$2/$5/$10 presets or a custom USD amount (validated $0–$500), submits cents.
- [RefundRequestModal](../../../views/tenant/customer/orderDetails/dialogs/RefundRequestModal.tsx) — reason select (6 enum values), optional 300-char notes, optional partial-refund amount (defaults to full total); surfaces backend errors verbatim.
- [CustomerOrderReviewModal](../../../views/tenant/customer/dialogs/CustomerOrderReviewModal.tsx) — post-delivery star rating (1-5 clickable stars, preset tag chips, optional comment). Its order-recap rail shows the real driver (photo via `ProfileAvatar`, vehicle, plate, ★rating) sourced from `order.driverInfo`, and tapping it closes the modal and opens the [customer driver profile](DriverProfile.md). Sets `reviewSubmitted` (hides the Rate button) on success. `reviewSubmitted` is session-only and the backend `review` endpoint `updateOrCreate`s per order, so a fresh-session re-rate overwrites the prior review rather than being blocked (a persisted "already reviewed" flag is a future backend follow-up).
- **Full-screen tracking overlay** (inline, not a separate file) — renders `DeliveryMap` with `hideHeader disableFullscreen`.
- [Lightbox](../../../views/tenant/customer/orderDetails/components/Lightbox.tsx) — full-screen POD photo viewer (launched from `PodPhotoCard`).

## Empty, loading & error states
- **Loading** — while `loading && !order`, a full-height centered spinner with "Loading order…".
- **Not found / no order** — once loading finishes with no `order`, renders `NotFoundState` ("Order not found", "We couldn't find order {orderNumber}.") with a back button.
- **Load error** — a failed fetch sets `loadError`. In production the page renders a dedicated "Couldn't load this order" state with **Back to orders** + **Try again** (distinct from the "Order not found" state for a genuinely missing order); in development it falls back to a matching mock row instead.
- **Map** — the route/tracking map is omitted entirely when no usable coordinates exist (`deliveryMapProps` is `null`) rather than rendering an empty preview.
- **Driver card** — shows "Waiting for driver…" (active orders) or "No driver was assigned" (cancelled/delivered) when `order.driver` is absent.
- **POD card** — when delivered but no photo is attached, shows an italic "Proof of delivery not attached." caption instead of an empty image.

## File map
```
views/tenant/customer/
  CustomerOrderDetailsView.tsx        # this page (container + layout)
  orderData.ts                        # mockCustomerOrders dev fallback + CustomerOrder type
  dialogs/CustomerOrderReviewModal.tsx# post-delivery review (shared with list view)
  orderDetails/
    constants.ts                      # TIP_WINDOW_MS, STATUS_CONFIG (colour chrome),
                                      #   DELIVERY_TYPE_LABELS, PAYMENT_METHOD_LABELS,
                                      #   PRIORITY_LABELS, REFUND_REASON_OPTIONS, TIP presets
    helpers.ts                        # detailToLocal, extractDriverInfo, breakdownFor,
                                      #   formatDateTime, formatStepTime
    types.ts                          # CustomerOrderWithExtras, CustomerDriverInfo
    components/
      OrderSummaryCard.tsx            # items + receipt + tip line/pill
      PodPhotoCard.tsx                # proof-of-delivery thumbnail
      Lightbox.tsx                    # full-screen photo viewer
      TipCallToAction.tsx             # amber tip prompt
      TrackingLinkPanel.tsx           # copy/share tracking URL
      NotFoundState.tsx               # order-not-found empty state
      Toast.tsx                       # success/error toast
    dialogs/
      CancelOrderModal.tsx            # cancel confirmation + reason chips
      TipModal.tsx                    # tip amount entry
      RefundRequestModal.tsx          # refund request form
```

## Notes
- **Map provider consistency:** the inline route card and the full-screen overlay both render the one shared `DeliveryMap` (`viewerRole='customer'`) off the same polled `map-data` payload the merchant Track modal and driver app use — there is no parallel thumbnail provider.
- **Map size:** the expanded inline route card (`DeliveryRouteMap`) was enlarged from `h-72` to a responsive `h-[440px] lg:h-[520px]`. Because it is the shared merchant order-detail component, the customer and merchant detail views grow in lockstep.
- **Status mapping:** the backend status set is wider than the storefront's 5 display statuses. `detailToLocal` collapses `pending`→`placed`, `preparing`/`ready`→`preparing`, `assigned`/`picked_up`/`in_transit`→`out_for_delivery`, `delivered`→`delivered`, `cancelled`/`failed`→`cancelled`. The map keeps the granular raw status (`rawToMapStatus`) so the driver→warehouse leg renders correctly during `assigned`.
- **Polling stops at terminal states** (`delivered`/`failed`/`cancelled`) after one final fetch to pick up the proof-of-delivery payload.
- **Deep link:** `?track=1` opens the full-screen tracking overlay on mount (used by the My-orders list "Track" button). `?review=1` auto-opens the review modal once the order has loaded and is delivered + not yet reviewed (used by the My-orders list "Rate driver" action), then strips the param. `?action=create` is appended when navigating away to Reorder.
- The customer avatar lives on the `customers` table (not the user record); it is read from a shared cache and re-rendered on `CUSTOMER_AVATAR_UPDATED_EVENT` so a profile-page upload propagates here (and into the dropoff map pin) without a reload.
- Customer-facing tip/refund/cancel flows are intentionally page-local modals (no new top-level files); the dedicated tracking route was removed in favor of the inline overlay.
