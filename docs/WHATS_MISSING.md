# RouteIT — What's Missing

> Last updated: September 7, 2026 (admin console build-out: seven phases closing the platform-admin gaps — governance, observability, billing, merchant lifecycle, configuration, trust & safety, and marketing content)

---

## Admin console — closed (September 7, 2026)

The platform (SaaS) admin console was the largest remaining hole: ten nav
entries, one of which was a 32-line placeholder, and an empty `Billing`
domain folder. It is now ~40 entries across six permission-filtered groups,
backed by 122 platform routes. Per-page documentation lives in
[modules/admin](./modules/admin/README.md).

| Area | Was | Now |
| --- | --- | --- |
| Dashboard | Static cards, no data call | Cross-merchant KPIs, queue strip, signup trend |
| Admin access | One boolean, no roles, no audit | 4 roles, 23 permissions, append-only audit log |
| Billing | Empty domain folder, sample data | Plan catalogue, subscriptions, entitlements, invoices, coupons, revenue |
| Merchant lifecycle | Self-signup only, artisan purge | Console create, approval queue, suspend, delete, impersonation |
| Feature flags | Model + service, flip by SQL | Console with per-merchant overrides |
| App releases | Upload script, no withdraw | Publish, withdraw, forced-update floor |
| Trust & safety | Nothing | Refunds and verification queues, blocklist, data requests |
| Marketing content | Deploy per typo | Blog, versioned legal docs, feature catalogue, pricing from the catalogue |

**Deferred from this work:** Stripe subscription billing (schema anticipates it —
`collection_method` already accepts `stripe`; payment is admin-recorded for
now), and wiring legal-document acceptance into the signup flow, which is a
product decision rather than a side effect of adding the table.

---

## Gap Analysis vs Shipday

### High Priority

| # | Feature | Effort | Status |
|---|---------|--------|--------|
| 1 | **Live GPS Map & Driver Tracking** — Real-time map with driver pins, movement tracking, map-based dispatch. **Frontend done** (Leaflet/OSM map with markers, routes, detail panel, multi-provider abstraction). Driver-side: `POST /api/driver/location-batch` ships ≤100 pings/batch with monotonic snap; merchant map polls deltas. Remaining: WebSocket push transport (Reverb / Pusher / SSE), Google Maps / Mapbox renderer integration | Large | Frontend done; backend mostly done |
| 2 | **Auto-Dispatch Engine** — Smart driver assignment based on proximity, availability, workload. Configurable rules (nearest, least busy, round-robin) | Medium | Partial (sync auto-dispatch on order create; configurable rules engine still TODO) |
| 5 | **Customer Live Tracking Page** — `PublicTrackView` (views/tracking/PublicTrackView.tsx, ~1250 lines) now ships the live map, driver/pickup/dropoff pins, status timeline, ETA, POD surface, review prompt, refund flow, and OTP gating. Branding hookup is the last piece — `services/merchantBrand.ts` exists but the tracking page does not yet consume it (see ProgressReportView `fe-track-branding` partial) | Small | Frontend done; branding pass remaining |
| 6 | **Email/WhatsApp/Telegram Notifications** — MERCHANT side now delivers: `NotificationDispatchService` fans the 4-channel × 8-event matrix out to email (`MerchantEventMail`) + merchant push live; WhatsApp (Meta Cloud API) + Telegram (Bot API + /start linking) transports are code-complete and activate on platform creds (`WHATSAPP_NOTIFY_*` templates, `TELEGRAM_BOT_*`). Remaining: provision those creds, and CUSTOMER-side email/WhatsApp/Telegram on status changes (customer push already ships via FCM) with customizable templates | Medium | Merchant email+push done; WhatsApp/Telegram creds-gated; customer templates TODO |
| 10 | **API & Webhooks** — Public REST API for order CRUD + webhook callbacks for status events from external systems. The AI-facing slice now exists: the **MCP server** (`/platform/mcp`, JSON-RPC 2.0) exposes tenant-scoped read tools with API-key or account-token auth. A general-purpose REST API + outbound webhooks remain | Large | MCP server done; REST API + webhooks not started |

### Medium Priority

| # | Feature | Effort | Status |
|---|---------|--------|--------|
| 3 | **Route Optimization** — AI-powered multi-stop route optimization, drag-to-reorder stops, delivery time windows | Large | Partial — multi-stop create-order UI ships up to 10 stops and the order endpoint accepts `dropoffs[]`; TSP-style optimizer skeleton still pending |
| 4 | **Driver Mobile App/View** — Driver dashboard, deliveries queue, status updates, **POD capture (signature + photo)**, **job offer accept/decline with 60 s timeout**, **background location batch upload** (POST /api/driver/location-batch with monotonic snap), **fee-component breakdown per delivery**, and **device-token registration for FCM push** are all live in the driver portal. Push transport ready end-to-end via `PushDispatchService` + `FcmPushDriver`. Remaining: installable PWA shell / Capacitor wrapper, turn-by-turn deep-link helper (open in Google Maps / Apple Maps), full native background GPS daemon | Medium | Driver portal feature-complete in browser; native shell + turn-by-turn deep links remaining |
| 9 | **E-commerce Integrations** — Order ingestion from Shopify, WooCommerce, POS systems via webhooks/API | Medium | Not started |
| 11 | **Geofencing & Delivery Zones** — Delivery zone definition on map, zone-based fee rules, driver area assignment | Medium | Not started |
| 14 | **Order-Specific Analytics** — Delivery time reports, success/failure rates, driver performance scorecards | Medium | ~~Not started~~ **DONE** (May 18, 2026) — Analytics domain ships 5 routes with 5-minute cache, period-over-period deltas, SLA buckets, driver performance, dispatch metrics, refunds aggregation. AnalyticsView wired (all 9 TODO(api) markers closed). Honest nulls returned where the underlying signal is not yet captured |
| 17 | **Multi-Stop Batch Routes** — Group multiple orders into a single driver route with optimized stop sequence | Medium | Partial — multi-stop create-order UI + `dropoffs[]` payload (max 10) shipped; stacked-orders bundling (multi-order single offer) deferred |

### Low Priority

| # | Feature | Effort | Status |
|---|---------|--------|--------|
| 7 | **White-Label Branding** — Tenant branding on tracking page, notifications, invoices, order forms | Small | ~~Not started~~ **DONE** — `WhitelabelService` + `AdminWhitelabelView` ship the per-merchant grant and custom-domain verify/activate. Since the billing phase it is a plan entitlement resolved by `WhitelabelEntitlement`, with the `whitelabel_enabled` column acting as a grant-only admin override |
| 8 | **3rd-Party Delivery Fallback** — Integration with DoorDash Drive, Uber Direct as overflow | Medium | Not started |
| 12 | **Barcode/ID Scanning** — Wire the scanner into order verification + age verification | Small | Page exists (`views/dashboard/scanner/`, routed at `/dashboard/scanner`); the **wiring into order verification** is what has not been done |
| 13 | **Driver Earnings & Tips** — Delivery fee split, tip collection, driver earnings view | Small | ~~Not started~~ **DONE** (May 18, 2026) — Per-delivery `fee_components` on orders (base + distance + weight + tip; `driver_take = sum × 80 / 100`). Driver earnings domain ships 3 models, 3 migrations, 5 routes. DriverDashboardHome + DriverEarningsView wired. Customer PATCH /tip endpoint live with 7-day window + single-tip enforcement. Payout ledger + payout-request flow live |
| 15 | **In-App Messaging** — Chat between dispatcher, driver, and customer | Medium | ~~Partial~~ **MOSTLY DONE** — `views/tenant/chat/` ships `ChatPanel`, `DriverThreadsPanel` and `CallAndChatActions`, mounted on the merchant driver detail page, the order-detail driver card, and the customer order-details view. Remaining: a dedicated full-page inbox rather than the panel-in-context surfaces |
| 16 | **Custom Public Order Forms** — Shareable branded order submission form for customers | Small | Not started |

---

## Frontend Gaps (Not Wired to Backend)

Most dashboard surfaces are wired to the API. Remaining mock surfaces:

- ~~**Orders** — Full CRUD, status updates, inline assignment~~ **DONE** (April 2026) — Orders table + Add-Order wizard + detail status actions all call the real endpoints; auto-dispatch runs on create
- ~~**Deliveries** — Delivery list + Assign driver modal~~ **DONE** (April 2026) — real orders + real drivers; polling every 20 s
- ~~**Drivers** — Full CRUD, status management, performance metrics, detail modal with edit mode, assignment rules~~ **MOSTLY DONE** (April–May 2026) — Drivers list/detail/edit pages call the live API; Assignment Rules modal UI is wired (backend rules engine still TODO per ProgressReportView `be-dispatch-rules`)
- ~~**Customers** — list + CRUD + status toggle wired to the API. Detail-modal Orders + Activity tabs still pull from mock generators (ProgressReportView `fe-cust-api` partial); finish by pointing them at `GET /platform/merchant/customers/{id}/orders` and `.../activity`~~ **CRUD DONE**; detail-tab hookup still TODO
- **Deliveries map coordinates** — Orders flow through the API and driver GPS coordinates now arrive via `POST /api/driver/location-batch` (monotonic snap, ≤100 pings/batch); live push transport (Reverb / SSE) still pending
- ~~**Analytics** — Mock charts, no real data~~ **DONE** (May 18, 2026) — All 9 TODO(api) markers in AnalyticsView are closed; backend ships 5-route analytics domain with 5-minute cache and honest nulls where signal is unavailable
- ~~**Payments** — Mock invoices and cards, no API~~ **MOSTLY DONE** (May 18, 2026) — PaymentsView fully wired: invoices, refunds list, payment methods CRUD. Subscription/plan info **DONE** (Sep 23, 2026): Settings → Plan & billing, plan requests with admin approval, default plan at signup; Stripe collection still manual
- ~~**Settings** — Auth settings wired to API; other tabs (branding, team, integrations) are mock~~ **MOSTLY DONE** (May 18, 2026) — Notifications + integrations + support tabs now persist via 6 routes with encrypted secrets + masked-echo preservation. White-label branding, webhook test UI, role permission matrix still TODO
- **Support** — All features frontend-only (tickets, AI reply, forwarding, event logs)

---

## Backend Gaps (routeit-api)

Phase 1 (done): Tenant-aware auth, domain architecture, base APIs
Phase 2 (done): Orders, Drivers, Dispatch, Wallet, Earnings, Analytics, Settings persistence, Activity log, Refunds, Payment methods
Phase 3 (partial): Real-time tracking — driver location batch + delta polling done; true push transport (Reverb / SSE) deferred
Phase 4 (done): OTP login, SMS forgot-password, mobile push infra (FCM HTTP v1 + device tokens + feature flags + short links + app/version-check), driver job offer flow

---

## Deliveries & Map View — Remaining Items

### UX Polish (Small effort)
- **Status filter ↔ DataTable sync** — Filter chips at top only affect map markers, not the table. Table always shows active deliveries regardless of selected filter
- ~~**Map ↔ Table interaction** — Clicking a table row should pan/zoom the map to that delivery's marker; clicking a marker should highlight the corresponding table row~~ **DONE** (May 2026) — selecting a delivery from either side scrolls the matching card into view; map markers select via `setSelectedDelivery` and the card highlights via the existing selected ring
- **Fullmap mode** — Expand button sets `mapMode` but layout doesn't change. Fullmap should hide the table and expand map to fill viewport
- **Unused code cleanup** — Remove leftover `getStatusBorderColor` function from DeliveriesView

### Backend-Dependent (Medium–Large effort)
- ~~**Real-time position updates** — WebSocket or polling to update driver positions, statuses, and ETA on the map live~~ **PARTIALLY DONE** (May 2026) — replaced naïve 5s polling with adaptive `?since=` delta polling (3s active / 30s idle, periodic full resync, server-clock cursor to avoid skew). True push (Reverb / SSE) deferred until scale demands it; events are already structured to swap to `ShouldBroadcast` later without changing the client merge path
- ~~**Driver GPS tracking** — Actual location data from driver devices (requires driver app/view)~~ **DONE** (May 18, 2026) — `POST /api/driver/location-batch` accepts up to 100 pings per batch with monotonic snap; PaginatedDriverLocation history retained 90 days; merchant map consumes via adaptive delta polling
- ~~**Driver location history** — single latest point on the drivers row only, no replay support~~ **DONE** (May 2026) — `driver_locations` table appended on every ping, `GET /platform/merchant/drivers/{id}/route-history` exposes order- or window-scoped replay, daily prune at 03:10 keeps a 90-day window
- ~~**OSRM production hardening** — using public demo with no fallback, retry, or timeout~~ **DONE** (May 2026) — `VITE_OSRM_BASE_URL` env override, 8 s timeout, single 1 s retry on 429. Degraded results carry distance-only haversine totals and no geometry, so the map never draws a straight pin-to-pin "fallback" line — only real road-snapped polylines render
- **Live route recalculation** — Routes are static polylines; need turn-by-turn or traffic-aware rerouting
- **ETA engine** — ETAs are mock values; need distance/traffic-based calculation
- **Marker clustering** — Add Leaflet.markercluster for when many deliveries are active and markers overlap
- **Additional map providers** — Only OpenStreetMap renderer works; Google Maps, Mapbox, HERE, Baidu show placeholder

### Map UX (May 2026 audit + fixes)
- ~~**Pending / Assigned status preview line** — operator can see only pins until the driver moves~~ **DONE** — slate warehouse → customer line renders pre-pickup once road-snapped geometry is available (no straight-line fallback; line is suppressed if routing degrades so the operator is never misled)
- ~~**Failed state visual indistinguishable from Delivered**~~ **DONE** — Failed renders a centered red ✕ card with a Reassign action; Delivered renders a green ✓ confirmation

---

## Support Page — Remaining Items

- Template library UI for quick-attach official documents/forms (95% done, library dropdown missing)
- Real Gemini AI integration for "AI Reply" button (currently mock)
- Backend integration for ticket forwarding, event logging, notifications

---

## Recently shipped (September 8, 2026)

- ~~Tip and refund-request events were in-app only~~ **DONE** — both now also
  push. `PushDispatchService` had shipped and was already in use by
  `AutoDispatchService`, but two `TODO(push): … once BA1 lands` markers in
  `CustomerOrderController` were still waiting on a dependency that already
  existed. Driver tips go out via `sendToActor`, refund requests to merchant
  ops via `sendToMerchantUsers` (merchant tokens are keyed by `user_id`, so
  `sendToActor` cannot reach them). Both are best-effort: the in-app bell row
  stays the durable record.

- ~~Merchant detail returned a hardcoded plan~~ **DONE** — the admin
  merchant-detail endpoint reported `free`/`active` for every merchant, left
  over from before the Billing domain existed. It now reads the real
  subscription, and reports `tier: null` for a merchant on no plan, which is a
  different state from being on a free one.

- ~~Three merchant-detail tabs 500'd~~ **DONE** — `PlatformAdminController`,
  `CustomerService` and `DriverService` called `$tenant->run()` bare.
  `run()` always initialises tenancy and switches to `tenant_<id>`, which does
  not exist under `single_database`, so Overview, Drivers and Customers all
  threw `TenantDatabaseDoesNotExistException`. Routed through
  `TenantContext::run`, which is correct in both modes.

## Recently shipped (May 18, 2026 closeout)

These items moved from "Not started" / "Partial" to **DONE** in this pass:

- ~~Customer wallet~~ **DONE** — `services/wallet.ts`; wallet / payment-methods / promo-codes domain (4 models, 4 migrations, 7 routes, 3 seeded promo codes). `walletData.ts` deleted; `CustomerWalletView` fully wired
- ~~Bulk order import~~ **DONE** — `POST /platform/merchant/orders/bulk` with all-or-nothing transaction + 1/min rate limit; `BulkImportView` wired
- ~~Settings notifications / integrations / support persistence~~ **DONE** — 6 routes with encrypted secrets + masked-echo preservation
- ~~Analytics period-over-period deltas / SLA / driver perf / dispatch / refunds~~ **DONE** — 5 routes, 5-min cache, honest nulls where signal is unavailable
- ~~Driver payouts ledger + payout-request flow~~ **DONE** — 3 models, 3 migrations, 5 routes
- ~~Per-delivery fee breakdown~~ **DONE** — `fee_components` on orders (base + distance + weight + tip; `driver_take = sum × 80 / 100`); `DriverDeliveryDetailPanel` renders the breakdown
- ~~Customer-initiated refund~~ **DONE** — `POST /customer/orders/{id}/refund-request` with 6-reason enum
- ~~Tip after delivery~~ **DONE** — `PATCH /customer/orders/{id}/tip` with 7-day window + single-tip enforcement
- ~~Multi-stop orders~~ **DONE** — create-order UI ships up to 10 stops; endpoint accepts `dropoffs[]` with `max:10` cap
- ~~SMS forgot password~~ **DONE** — `POST` tenant SMS forgot-password + verify
- ~~Mobile push infrastructure (FCM)~~ **DONE** — `PushDispatchService` with real `FcmPushDriver` (FCM HTTP v1) + `NullPushDriver` fallback
- ~~Device token registration~~ **DONE** — `device_tokens` table + 3 routes
- ~~Driver job offer accept/decline + timeout~~ **DONE** — `GET active-offers`, `POST accept` (atomic), `POST decline` (reason enum), `Schedule::command offers:expire` every minute
- ~~Driver location batch upload~~ **DONE** — `POST /api/driver/location-batch` (≤100 pings/batch, monotonic snap)
- ~~Profile activity log~~ **DONE** — `activity_log` table + 3 routes; 4 hot paths now write entries; `ProfileView` activity log surfaced
- ~~Admin merchant detail / audit~~ **DONE** — `AdminMerchantsView` Overview/Activity/Plan tabs use real data (usage aggregations + audit log)
- ~~Merchant refunds list + merchant payment methods~~ **DONE** — 5 routes (full CRUD for payment methods + list refunds)
- ~~Customer order review submission~~ **DONE**
- ~~Wire ProofOfDeliveryModal into driver deliveries~~ **DONE** — `DriverDeliveriesPane` opens POD modal on status="delivered" intercept
- ~~Real merchant Drivers roster for AdminPayoutsView~~ **DONE** — `AdminPayoutsView` wired to `fetchDrivers`
- ~~AdminPayoutsView payout actions on real API~~ **DONE** (June 8, 2026) — approve / reject / confirm-paid all call live `services/driverPayouts` endpoints; mock store imports fully removed; stats from API
- ~~2FA + sessions for customer + driver~~ **DONE**
- ~~Cross-portal session isolation (merchant/customer/driver/admin)~~ **DONE** (May 19, 2026) — three-layer enforcement: route-level `ActorGuard` force-logs-out and bounces wrong-actor sessions to the correct portal's login form; login forms send + verify the intended role; `EnsureActorType` middleware on every domain route file rejects 403 when the Sanctum token's `actor:<type>` ability doesn't match the route's allow-list. `clearAuthSession` also sweeps layout/brand localStorage residue. See IMPROVEMENTS.md "May 19, 2026 closeout".

---

## Deferred — needs external services or product decisions

These items are intentionally deferred. They require external service integrations, paid accounts, dedicated migration sessions, or product-direction decisions that haven't been made yet:

- **Apple Pay / Google Pay** — needs Apple Developer account + Stripe Elements integration
- **Stripe Connect for instant payouts** — chosen direction in this session, not yet integrated (would replace ad-hoc payout-request flow)
- **API versioning refactor (`/api/v1/...`)** — mechanical work touching every route file; deferred to a focused session
- **Social login (Google + Apple OAuth)** — third-party OAuth provider setup
- **In-app chat thread view** — Conversations backend exists (models + service); standalone chat thread UI not built
- **Driver heatmap of demand** — needs accumulated order density data + analytics extension
- **Stacked orders (multi-order single offer)** — bundling logic + driver offer schema change; deferred behind single-order offers shipping first
- **Scheduled driver shifts with auto-online** — shift scheduling model + cron + driver-status side-effects
- **Email transport (SES / Postmark for production)** — replacing dev mail driver with production transport + bounce/complaint webhooks
- **WhatsApp Business API for notifications** — Meta Business verification + per-event template approval (the sender code ships and reads `WHATSAPP_NOTIFY_*` config; this is purely provisioning)
- **Telegram notification bot** — create the bot via BotFather + register the webhook (`TELEGRAM_BOT_*` config; sender + /start linking flow ship already)
