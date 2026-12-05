# Public order tracking

> Module: `tracking` · Source: [views/tracking/PublicTrackView.tsx](../../../views/tracking/PublicTrackView.tsx) · Route `/track/:token` (public, no auth) · Documented from current code

## Route(s)
- `/track/:token` — registered twice in [App.tsx](../../../App.tsx): once in the tenant-subdomain block (line 400) and once in the apex/landing block (line 532), so the same view renders on both `routeit.live` and any tenant subdomain. No auth guard — the signed `:token` is the only credential.
- Related sibling: `/track` (no token) renders [views/landing/TrackOrderView.tsx](../../../views/landing/TrackOrderView.tsx), a lookup form that posts `order_number` + contact to `/track/lookup`, then `navigate`s to `/track/:token` so a customer who lost their SMS/email link still lands here. That page is documented separately.

## Purpose
The customer-facing live tracking page opened from an SMS/email deep link with no login session. The `:token` is a signed, per-order tracking token (issued backend-side; rotates/expires ~7 days after delivery). It shows the order lifecycle (confirmed -> assigned -> picked up -> on the way -> delivered), a live driver position + map, proof of delivery, a printable receipt, and post-delivery actions (rate driver/merchant, request a refund). It also exposes a call/chat channel to the driver.

An order the customer collects from the store is shown as a pickup, not a delivery: three steps (Preparing, Ready for pickup, Collected), "Ready for pickup at" and "Collected at" the store instead of delivery wording, and a short "Store pickup" card (collect at the store, no driver involved) in place of the live tracking card. Nothing on the page promises a driver for such an order: its shipment details name no carrier and give "Store pickup" as the service, the photo taken at handover is headed "Proof of collection", and the feedback section asks about the merchant only — never a driver.

A single page component (`PublicTrackView`) owns the whole surface — there are no child views or dialogs in `views/tracking/`; everything is inline JSX composing shared components.

## Layout & on-screen sections
Top to bottom, inside a full-bleed `#f5f7fb` shell with a slim legal footer:

- **Page title** — `order.order_number` as the `<h1>`, with a Copy button (clipboard, flashes "Copied"); subline shows merchant name + humanized `delivery_type`.
- **Three-column grid** (`lg:grid-cols-[1fr_1.3fr_1fr]`; stacks/reorders on mobile via `order-*`):
  - **Left sidebar — Shipment details**: a `<dl>` with Tracking number, Carrier (merchant name, falls back to `Routeit`), Service, From (merchant), To (customer name + address), Shipped on date, and Total (`$order.total`). Copy button repeats here. For a **store pickup** the Carrier row is left out (nobody carries the order), Service reads "Store pickup" rather than a delivery speed, and the date is labelled "Ordered on".
  - **Main column**:
    - **Hero status card** — status icon circle (color/icon keyed off canonical status), `meta.label`, hero timestamp, status subtitle, and a `From -> To` row. Below it a horizontal 5-step progress tracker (`STATUS_STEPS`) with animated connectors that turn emerald once delivered, plus per-step date stamps. A neutral grey info banner shows status-specific title/subtitle.
    - **Tracking timeline** — date-on-left / open-dot vertical timeline built from real lifecycle timestamps (`created_at`, `assigned_at`, `picked_up_at`, `in_transit_at`, `delivered_at`), newest first; collapsed to 3 rows with a "Show more updates" toggle.
    - **Proof of delivery** — POD photo (`pod_photo_url` resolved to an absolute URL), shown only when present, with capture time. Headed **Proof of collection** on a store pickup, which was collected rather than delivered.
    - **Receipt** — line items, subtotal, optional delivery fee + fee breakdown, a coupon discount row ("Coupon CODE −$X") when one was applied, total, payment method; has a "Print" button (`window.print()`). Shown only once a receipt is fetched (delivered orders).
    - **Ratings ("Your feedback")** — driver + merchant star rows with optional comments; only when `status === 'delivered'`. Shows a thank-you state if already submitted. A store pickup shows the merchant row only — there is no driver to rate, whatever the order carries.
    - **Refund** — if a refund already exists, shows its status/reason/merchant note; otherwise (when delivered) shows a "Request a refund" form (reason + notes).
  - **Right sidebar (sticky) — Live tracking**: driver card (avatar/initials, vehicle, plate, rating, last-seen), a `CallAndChatActions` row (shown only to a signed-in viewer), a collapsible live map (auto-expands when `in_transit`), delivery instructions, and an OTP banner when `otp_required && status === 'in_transit'`. Hidden entirely for delivered orders with no driver. Below it a privacy-assurance line linking `privacy_notice_url`.
- **Footer** — copyright + Privacy policy / Terms of service / Privacy notice links.

## Components used
- [DeliveryMap](../../../components/common/DeliveryMap.tsx) — the shared map, mounted with `viewerRole: 'customer'`, `disableFullscreen`, `hideLayerToggle`, `showTraffic`, service-area `polygons`, and `hideHeader` (the header strip is supplied separately). Renders pickup/dropoff/driver pins, route line, route-summary card, traffic overlay, and POD link. The pins carry the same imagery as every other map surface: the pickup pin wears the merchant logo, the dropoff pin the customer's photo, and the driver pin the driver's photo (all from the payload, absolutized via `absolutePodUrl`).
- [TrackingHeader](../../../components/common/TrackingHeader.tsx) — the white "Tracking · #order · name · status" strip rendered above the map so the public page matches the merchant Track modal. No copy/expand buttons are passed here (the customer is already on the link).
- [CallAndChatActions](../../../views/tenant/chat/CallAndChatActions.tsx) — call/chat affordance to the driver. Driver phone is intentionally passed as `null` (chat is the public channel); it receives the `trackingToken` so the chat polls the public conversation endpoint. Opens [ChatPanel](../../../views/tenant/chat/ChatPanel.tsx) as a mobile overlay. **Authenticated-only**: the row renders only for a signed-in viewer (logged-in customer, driver, or merchant). A signed-out link visitor sees no Call/Message buttons at all — the backend rejects guest sends and the driver phone is never surfaced publicly. The page gates the row on `getAuthSession()` and the component itself returns nothing when there is no session token.
- [SplashLoader](../../../components/common/SplashLoader.tsx) — full-screen first-load state.
- `StarRow` — a small inline star component (1–5, interactive when rating).
- `framer-motion` (`MotionConfig`, `motion`) for section entrances and the live-pulse dot; `lucide-react` icons throughout.

## Data & API
All requests go through [services/publicTracking.ts](../../../services/publicTracking.ts), which wraps the unauthenticated `/track/{token}/*` endpoints via `fetchWithDiagnostics`/`parseApiEnvelope`. A `410` throws `TrackingTokenInvalidError` (-> expired screen); `429` throws `TrackingThrottledError`. Live, not mock.

- `GET /track/{token}` — `fetchPublicTracking` -> `PublicTrackingPayload` (order, merchant, driver, refund, reviews, `privacy_notice_url`). Loaded on mount, then **silently re-fetched every 30s** while the order is non-terminal so the status stepper / hero card / timeline advance without a manual reload (the tick that returns a terminal payload is the last one; a delivered payload also pulls the receipt). The payload carries `merchant.logo_url` and `order.customer.avatar_url` for the map pins.
- `GET /track/{token}/driver-position` — `fetchPublicDriverPosition` -> single point (lat/lng/heading/speed/last_location_at). **Polled every 5s** while `status` is `assigned | picked_up | in_transit`; merged into `data.driver`. Errors are swallowed (stale position stays).
- `GET /track/{token}/receipt` — `fetchPublicReceipt`; fetched once after load when `status === 'delivered'`.
- `POST /track/{token}/rate-driver` — `submitPublicDriverRating` (`{ rating, comment, tags }`).
- `POST /track/{token}/rate-merchant` — `submitPublicMerchantRating` (`{ rating, comment }`).
- `POST /track/{token}/request-refund` — `submitPublicRefundRequest` (`{ reason, notes, amount }`). The page offers the form on `delivered` orders only (`refundEligible`), matching the server, which refuses a refund on any other status and a zero amount.
- After any rating/refund mutation the page calls `load()` again to refresh state.

Other service touches:
- [services/serviceArea.ts](../../../services/serviceArea.ts) `useServiceAreaPolygons()` — **localStorage-backed, not an API** (backend geofencing column doesn't exist yet). Returns `[]` when the key is absent; mapped into sky-blue coverage polygons for the map.
- [services/i18n.ts](../../../services/i18n.ts) `useTranslator()` — used for error/retry strings; the page auto-switches locale to `merchant.default_language` (`km`/`en`) only when no `routeit_locale` is already stored.
- [services/auth.ts](../../../services/auth.ts) `getAuthSession()` — read once at render to decide whether the `CallAndChatActions` row is shown (signed-in viewers only). Call logging (`services/callLog.ts` `logCallAttempt`) happens inside `CallAndChatActions`, not directly here.
- `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`) is also used directly to build absolute `/storage/...` URLs for POD photos / driver avatars via `absolutePodUrl`.

Note: `publicTracking.ts` also exports `lookupTrackingToken`, `reportPublicIssue`, and `verifyPublicDeliveryOtp`, but `PublicTrackView` does not call them — the page only shows an OTP *informational* banner; it does not submit the code here.

## State & interactions
- Core state: `data` (payload), `isLoading`, `error`, `expired`, `receipt`, plus rating/refund form state (`driverRating`, `merchantRating`, comments, `refundReason`, `refundNotes`) and their error strings, `copied`, `historyExpanded`, `mapExpanded`.
- **Live polling**: a 5s driver-position interval plus a 30s silent payload refresh while the order is moving (see Data & API) — position tracks near-real-time, status/timeline follow within half a minute.
- **Map auto-expand**: `mapExpanded` is forced open when `status === 'in_transit'`; otherwise the map sits behind a "Show live map" toggle.
- **Copy order number**: title-bar and sidebar Copy buttons both write `order.order_number` to the clipboard.
- **Timeline expand/collapse**: "Show more / fewer updates" toggles between 3 rows and all rows.
- **Ratings**: star rows + optional comment; submit is disabled until a star is chosen; re-renders to a thank-you once `reviews.*_submitted`.
- **Refund**: submit disabled until the reason is >= 4 chars; clears the form on success.
- **Call/chat**: the `CallAndChatActions` row is **authenticated-only** — it renders solely for a signed-in viewer (customer, driver, or merchant), where Message opens the chat overlay to the driver. A **signed-out** link visitor sees no Call/Message buttons at all (the backend rejects guest sends), so there is no longer any locked/sign-in-prompt state.
- Hooks (`useServiceAreaPolygons`, the two `useMemo`s) are deliberately hoisted above the early `return`s to avoid a Rules-of-Hooks violation (the source documents a past blank-page bug from this).

## Dialogs & modals
- **Live map (collapsible inline panel)** — `TrackingHeader` + `DeliveryMap` in a `440px` panel; not a true modal, and fullscreen is disabled (`disableFullscreen`).
- **Chat panel** — launched from `CallAndChatActions`; renders as a mobile overlay drawer (`ChatPanel`) scoped to the order via `trackingToken`.
- **POD photo** — opens the full image in a new browser tab (`window.open`) via the map's `onViewPod`; the section itself renders inline.

No other dialogs are launched from this page; `views/tracking/` contains no `dialogs/` folder.

## Empty, loading & error states
- **First load**: `SplashLoader` (full screen) while `isLoading && !data`.
- **Expired/invalid token** (`410` -> `TrackingTokenInvalidError`): a centered "Link expired" card.
- **Other load failure**: a centered rose error card showing the message with a Retry button (`load()`); the underlying error is also `console.error`'d for dev tooling.
- **No timeline rows yet**: "No updates yet. Check back soon."
- **No driver assigned**: a "Driver will be assigned soon" placeholder in the Live tracking card.
- **No usable coordinates**: `deliveryMapProps` is `null`, so the map toggle/panel is omitted rather than rendering an empty map.

## File map
`views/tracking/` is a single-file module:

- `PublicTrackView.tsx` — the entire page (title, sidebar, hero + progress tracker, timeline, POD, receipt, ratings, refund, live map, footer). No `components/`, `dialogs/`, `filters/`, `main/`, or `tabs/` subfolders exist; all child UI is composed from shared `components/common/*` and `views/tenant/chat/*`.

## Notes
- **Status wording is shared.** The hero pill and the 5-step tracker labels come from [services/orderStatus.ts](../../../services/orderStatus.ts) (`ORDER_STATUS_LABELS` / `STATUS_STEPS` built from it), so the public page reads the same word for a status as the merchant, customer, and driver surfaces. Only the colours, icons, and friendly banner copy are public-page-specific.
- **Map provider matches the merchant's choice.** The public payload now carries `merchant.map_provider`; the page resolves it to a valid slug and passes it to `DeliveryMap` via the `provider` prop (default `openstreetmap`). The unauthenticated page can't read the merchant's hydrated localStorage store, so it relies on this payload field rather than writing the shared key (which would bleed across tenants on the apex origin).
- **Branding TODO**: `services/merchantBrand.ts` exists but is *not* consumed here — the page still renders in default Routeit blue (`BRAND = '#2548AB'`) and uses the merchant *name* only. This is the documented last gap (`docs/WHATS_MISSING.md` item 5 / ProgressReportView `fe-track-branding`).
- The earlier "low-data mode" / language-toggle chrome referenced in the file's top audit comment has been removed in the premium redesign (see CHANGELOG); the page no longer renders those toggles. The audit comment is stale relative to the current JSX.
- `useServiceAreaPolygons` is a localStorage stand-in, not a real API; coverage polygons only appear if an admin has stashed them locally.
- OTP is informational only on this page — the banner tells the customer a code will arrive, but `verifyPublicDeliveryOtp` is not wired into this view.
- Driver phone is deliberately never surfaced publicly; chat (token-scoped) is the only customer<->driver channel here.
