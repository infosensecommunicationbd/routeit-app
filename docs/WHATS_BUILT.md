# RouteIT — What's Built

> Last updated: July 9, 2026

---

## Project Overview

RouteIT is a multi-tenant logistics SaaS platform (inspired by Shipday). One codebase serves both the platform and all tenant subdomains.

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4
- **Backend**: Laravel 12 (domain-based modular monolith)
- **Routing**: HashRouter (`/#/path`)
- **Auth**: Laravel Sanctum with tenant-scoped tokens
- **Deployment**: Vercel (frontend), Laravel API (backend)

---

## Multi-Tenant Architecture

| Domain | Experience | Users |
|--------|-----------|-------|
| `routeit.live` | Platform (landing, merchant auth, merchant dashboard) | Merchants, Admins |
| `*.routeit.live` | Tenant (customer/driver auth, tenant dashboard) | Customers, Drivers |
| Custom domains | Enterprise white-label (same as tenant) | Customers, Drivers |
| `localhost` | Treated as main domain | Dev |

**Domain detection**: `services/tenant.ts` → `detectDomain()` determines routing at startup.
**Tenant resolution**: Backend `ResolveTenant` middleware reads `X-Tenant-Domain` header.

---

## Landing Pages

All public-facing pages with multi-language support (6 languages):

- Home, About, Services (6 service types), Service Detail
- Pricing, Blog, Blog Detail, Press Releases
- Contact, Support, Our Team, Integrations
- Track Order, Privacy Policy, Terms
- AI ChatBot (Gemini-powered, text + voice)
- Cookie Consent banner

---

## Public Order Tracking (`/track/:token`)

The customer-facing live tracking page, mounted on both the main and tenant domains. Powered by `views/tracking/PublicTrackView.tsx` (~1250 lines) and consumed by `services/publicTracking.ts`.

- **Live map** — renders through the shared `components/common/DeliveryMap` (pickup, driver, dropoff pins; status-aware overlays). Map auto-expands when the order is actively `in_transit`; collapses behind a hero on assigned/picked_up/delivered.
- **Status timeline** — placed/picked-up/in-transit/delivered with timestamps as events arrive
- **ETA + distance summary** — surfaces the routing-provider estimates
- **Proof of delivery** — photo + signed-at timestamp once the driver completes
- **Customer review prompt** — opens a star-rating + comment widget after delivery
- **Refund request flow** — gated by status; posts via `publicTracking.ts`
- **OTP verification** — signed token from `OrderTrackingTokenService`; expired/used tokens land on a clean error state
- **Service-area polygons** — overlaid from `services/serviceArea.ts` so out-of-zone orders surface visibly
- **Tenant white-label** — `services/merchantBrand.ts` fetches brand metadata; full theming of the tracking page is in progress (see ProgressReportView `fe-track-branding`)

---

## Authentication System

| Flow | Route | API Endpoint |
|------|-------|-------------|
| Merchant login | `/login` | `POST /platform/auth/login` |
| Merchant register | `/get-started` | `POST /platform/auth/register` |
| Tenant login | `*.routeit.live/login` | `POST /auth/login` |
| Tenant register | `*.routeit.live/login` → Sign up | `POST /auth/register` |
| Admin login | `/admin/login` | `POST /platform/admin/auth/login` |
| OTP verification | Inline during tenant registration | `POST /auth/otp/send` + `/auth/otp/verify` |
| Forgot/Reset password | `/forgot-password`, `/reset-password` | Connected to API |

Session stored in localStorage with actor types: `merchant_owner`, `platform_admin`, `tenant_merchant`, `tenant_customer`, `tenant_driver`. Persistence wrapped in try-catch so Safari/Firefox private modes degrade to in-memory auth instead of silently failing the login flow.

**Auth UI decomposition (April–May 2026)**: the auth pages were extracted into composable primitives under `views/auth/components/` (`AuthCard`, `AuthTextField`, `AuthPasswordInput`, `OtpCodeInput`, `PhoneVerificationField`, `PasswordStrength`, `SegmentedTabs`, `BrandHeroPanel`, `TenantHeroPanel`, `TermsCheckbox`, `VerificationSentCard`, `SubmitButton`, `Alerts`, `icons`). The four-step forgot-password flow lives in `views/auth/forgotPassword/` (`InputStep`, `OtpStep`, `EmailSentStep`, `SuccessStep`) with shared hooks in `views/auth/hooks/authHooks.ts`.

### Cross-portal isolation (May 19, 2026)

Defence-in-depth against actor-scope leakage across the three portals (merchant / customer / driver) plus admin. Three independent enforcement layers:

**Layer 1 — Route-level `ActorGuard`** ([components/common/ActorGuard.tsx](components/common/ActorGuard.tsx))
Wraps each portal's `<Route>` group in `App.tsx`. Reads `getAuthSession().actorType` at render time (`<Navigate>` not `useEffect`, so the wrong-actor layout is never mounted). On mismatch the guard calls `clearAuthSession()` and bounces the user to the correct portal's login form — there is no silent cross-portal jump; the user must sign in again as the right actor. The `<Outlet key={user.id:actor}>` forces a full subtree remount when the actor changes so cached layout state (sidebar, notifications dropdown, brand logo) never carries across portals.

**Layer 2 — Login-form role enforcement**
- `MerchantLoginPage` no longer hard-codes `role: 'merchant'`; it uses `response.role` from the backend and refuses to persist the session if the role isn't `merchant`.
- `TenantLoginPage` (`/customer/login`, `/driver/login`) sends the intended `role` to the backend and re-checks `response.role === expectedRole` before persisting, with a URL-derived fallback (`window.location.pathname` → `customer | driver`) so a stale build can't drop the field.

**Layer 3 — Backend `EnsureActorType` middleware** (routeit-api, [`app/Http/Middleware/EnsureActorType.php`](../../routeit-api/app/Http/Middleware/EnsureActorType.php))
Sanctum tokens are tagged at issue time with an `actor:<type>` ability (`PlatformAuthService` adds `actor:merchant_owner` / `actor:platform_admin`; `TenantAuthService::issueTenantToken` adds `actor:tenant_{role}` where the pivot `owner` is normalised to `merchant`). Every domain route file (`Orders`, `Customers`, `Drivers`, `Invoices`, `Wallet`, `Analytics`, `Dispatch`, `Calls`, `Conversations`, `Notifications`, `Support`, `Identity`, `Labels`, `Tenancy`) declares its allowed actors via `'actor:merchant_owner,tenant_merchant'` etc; mismatches return `403 Wrong actor type (<actor>) for this endpoint.`. Multi-actor endpoints (notifications, conversations, calls, profile activity log) accept all five actor types but still require the token to carry SOME actor scope — pre-deploy tokens fail closed and force a re-login.

`TenantAuthService::login()` now requires an `$expectedRole` parameter and filters via `wherePivot('role', $expectedRole)->exists()`, so a credential valid for the wrong role on this tenant returns null (rejected by the controller). `merchantLogin()` passes `'owner'` explicitly to `issueTenantToken()` to defeat the edge case where a user has multiple pivot rows on the same tenant. `clearAuthSession()` also sweeps layout/brand localStorage keys (`routeit_*_sidebar_collapsed`, `routeit_driver_card_view`, `routeit_company_logo_url`, `routeit_company_name`) so a second actor on the same browser inherits no visual residue from the first.

---

## Merchant Dashboard (`/dashboard/*`)

### Layout
- Collapsible sidebar navigation with section groups (Main, Operations, Insights)
- Top header bar with search, dark mode toggle, notifications, user menu
- Dark mode support (class-based, persisted in localStorage)
- Mobile responsive (hamburger menu)
- Dynamic theme colors via CSS custom properties (`--dash-accent`)

### Dashboard Home (`/dashboard`)
Decomposed into `views/dashboard/home/` folder:
- **MetricCards** — Order stats (total, active, completed, revenue)
- **OnboardingChecklist** — First-time setup steps
- **DeliveriesPanel** — Active delivery cards with status filtering
- **RecentOrders** — Latest orders table
- **ActivityFeed** — Live event feed
- **QuickActions** — Shortcut buttons
- **Dialogs**: CreateOrderModal, AddDriverModal, ScheduleDeliveryModal, NewTicketModal

### Orders (`/dashboard/orders`) — fully wired to API
Decomposed into `views/dashboard/orders/` folder (constants, types, data, components/, dialogs/, filters/):
- **Add Order wizard** (`/dashboard/orders/create-advanced`) pulls real data at every step:
  - Customer step searches live against `GET /platform/merchant/customers` (debounced 250ms, server-side type/status filters, client-side rating filter)
  - Route step auto-fills pickup from the tenant's warehouses via `GET /platform/merchant/settings`; multiple warehouses surface a chooser that snaps address + coords
  - Options step's driver list comes from `GET /platform/merchant/drivers` — no DUMMY_DRIVERS fallback
  - Submit posts to `POST /platform/merchant/orders` which also invokes the auto-dispatch service
  - **Coupons (July 2026)** — Review-step coupon card (shared with the customer wizard) validates merchant promo codes / customer rewards coupons via `POST /platform/merchant/loyalty/coupons/validate`; percent codes re-scale live with the total; the backend re-validates at create/update, and edit mode round-trips an applied coupon so saving preserves the discount. Discount renders as its own row on the merchant/customer/tracking receipts (never a negative fee-breakdown line)
  - **Fee consistency (July 2026)** — Items/Options/Review and the payload all read one fee/total source (Review overrides show on every step); delivery-type chips advertise the composed per-order fee, not the bare base rate; store pickup defaults to $0 with an optional pickup charge honored end-to-end (backend included — customers are never billed for pickup); COD cash amount auto-follows the discounted total until manually edited; fee override clamped to the backend max
- DataTable (TanStack React Table) with sorting, pagination, column toggle, CSV export
- Advanced filters (status, date range, driver, delivery type, source, payment, priority, SLA)
- Full-page two-column order detail modal (90rem wide):
  - Header: order number, status badge, delivery type, total, date, Edit/Duplicate/Print buttons with icons
  - Left column (420px): route visualization (pickup/dropoff with dashed line), driver info card, customer info, recipient, tracking link, activity timeline
  - Right column: status stepper (or merged cancelled/failed banner), order info grid (created, type, payment, priority, updated, source, delivery window, scheduled date, estimated delivery, delivered at), tags editor, notes, parcel dimensions (distinct icons per dimension), items list with item icons + financial breakdown (subtotal, delivery fee, total with brand color), POD section, action buttons with icons
  - Edit mode: amber ring, amber header bg, EDITING badge, editable customer fields/selects/notes in amber containers with thick-bordered white inputs, non-editable sections dimmed, Discard/Save in header + save reminder at bottom
- Create order modal (own form state, customer info, addresses, items, parcel, tags, payment)
- Batch CSV import with drag-drop, validation preview, template download
- Cancel order dialog, failed delivery dialog, driver assignment panel, print invoice
- Inline driver assignment dropdown in table (search, driver cards with status/rating)
- Status badges, priority badges, source badges, tag chips, SLA indicator
- Auto-assign toggle with tooltip
- Bulk actions bar (status change, assign, cancel)
- OrdersView.tsx is slim (~375 lines) — state + handlers + composition only

### Deliveries (`/dashboard/deliveries`) — fully wired to API
- List seeded from `GET /platform/merchant/orders` on mount + 20 s polling; every row is a real order
- "Assign driver" modal fetches real tenant drivers (`GET /platform/merchant/drivers`), filters to `online / available / idle`, and persists the pick via `PATCH /platform/merchant/orders/{id}/status` with `driver_id`
- **Live map** with OpenStreetMap/Leaflet — real interactive map with driver, pickup, and dropoff markers
- Route polylines (pickup → driver → dropoff) drawn on map
- Auto-centers on first driver with a location
- Floating delivery detail panel on map (dark-themed) — shows driver info, pickup/dropoff route, status actions, tracking link
- Click a marker on map → selects that delivery and shows detail panel
- Active deliveries DataTable below map with search, column toggle, CSV export, pagination
- Status filter chips (All, Active, Completed, Failed) with counts
- Auto dispatch toggle
- Schedule delivery modal
- Assign/reassign driver modal with own drivers + third-party couriers (FedEx, DHL, UPS)
- Scanner button (navigates to `/dashboard/scanner`)
- **Adaptive driver-position polling** (May 2026) — `?since=` delta query against `/platform/merchant/dispatch/driver-positions`; 3 s cadence when at least one delivery is in flight, 30 s when idle; periodic full resync prunes drivers that go offline. Designed so the events can be promoted to `ShouldBroadcast` (Reverb / Pusher) later without rewriting the client merge path
- **Status-aware map**:
  - Pending / Assigned: solid slate planned-route preview between warehouse and customer (only renders once road-snapped geometry has arrived; no straight pin-to-pin fallback)
  - Picked up / In transit: solid blue active leg
  - Delivered: green ✓ centered confirmation card
  - Failed: red ✕ centered card with reason placeholder + Reassign driver action
- **Map ↔ Table sync** (May 2026) — clicking a marker selects the matching delivery and scrolls the corresponding card into view; clicking a card selects/highlights the matching pins
- **OSRM resilience** — every map polyline routes through `services/routing.ts` with `VITE_OSRM_BASE_URL` override, 8 s timeout, retry-on-429. When both Google Directions and OSRM fail (or the waypoints exceed `MAX_ROAD_ROUTE_KM = 1500`), the result is flagged `degraded: true` and `useRoute` withholds geometry entirely — no straight pin-to-pin fallback is ever drawn. Summary totals (distance/ETA) still surface via haversine math so the operator gets useful numbers

### Map Provider System
- **Admin Panel** (`/admin/map-providers`) — CRUD management for map providers (Google Maps, Mapbox, OpenStreetMap, HERE Maps, Baidu Maps) with API key configuration, enable/disable toggle, regional recommendations
- **Merchant Settings** (Integrations tab) — Radio-style provider selection from admin-enabled providers, regional recommendation tips, "Not available" state for non-enabled providers
- **Shared MapContainer component** (`components/common/MapContainer.tsx`) — Provider abstraction layer that routes to the correct renderer based on `provider` prop. Fully working Leaflet/OSM renderer with dynamic CDN loading, custom SVG marker icons (colored by type: driver/pickup/dropoff/warehouse), route polylines, marker click handlers. Placeholder renderer for providers not yet integrated
- Mock data: 3 providers enabled (Google Maps, OpenStreetMap, Mapbox)

### Drivers (`/dashboard/drivers`) — fully wired to API
- **Add driver** form: split first/last name, profile photo with View/Change/Remove (lightbox preview), vehicle type toggle (bicycle/motorbike/car/van/truck), vehicle model + license plate, home location with map-pin modal (reuses the same center-pin overlay built for the order route step), document statuses (License/Insurance/Vehicle registration with Pending/Verified/Rejected), required-field validation
- **Edit driver** form mirrors Add driver — split first/last name pre-filled, photo controls, home-location re-pin, document status dropdowns, status select (online/offline/available/busy/idle)
- **Driver detail** modal shows home location section with embedded read-only map + address, documents with three-state badges (verified/pending/rejected), real recent deliveries from `GET /drivers/:id/deliveries` (order number, customer, status, total, driver earnings)
- Page header with 6 stats cards (Total, Online, Available, Busy, Avg Rating, Today's Earnings)
- DataTable with multi-column definitions (name, status, vehicle, rating, on-time, acceptance, deliveries, earnings, documents)
- Card view with status color bars, performance metrics, hover quick-actions
- Card view search bar with status filter pills
- Full-page two-column detail modal (80rem wide, matching orders pattern):
  - Left: performance circular gauges (rating, on-time, acceptance, deliveries), vehicle info, contact & availability, document verification, quick action buttons
  - Right: tabbed content — Deliveries (mock order history), Earnings (today/week/month + breakdown), Activity (timeline log)
- Edit mode with amber treatment (amber header, EDITING badge, editable fields, Discard/Save)
- Add Driver modal with vehicle type selector
- Assignment Rules modal (auto-assign, highest-rated, round-robin, zone restrictions)
- Advanced 5-column filter panel (status, rating, active orders, tickets, inactivity)
- Bulk actions dropdown (select all, assign, message, force offline)
- Row actions (view details, assign order, force offline)
- CSV export, column toggle, pagination
- Decomposed into `drivers/components/` and `drivers/dialogs/` per DEVELOPMENT_RULES.md
- **Detail + Edit page split (April–May 2026)**: the inline modal is now backed by dedicated full-page routes — `DriverDetailPage.tsx` and `DriverEditPage.tsx` — with their own subfolders:
  - `drivers/detail/` — `HeroCard`, `PageHeader`, `StatusToggleConfirmDialog`, `badges`, `formatters`, plus tabbed content under `detail/tabs/` (`ActivityTab`, `DeliveriesTab`, `EarningsTab`, `ProfileTab`)
  - `drivers/edit/` — `PageHeader` plus per-section forms under `edit/sections/` (`ProfileCard`, `ResetPasswordCard`, `VehicleCard`, `ZonesCard`)
  - `drivers/dialogs/addDriver/` — the Add Driver modal was further split into `DocumentStatusList`, `PhotoControl`, `VehicleTypePicker`

### Customers (`/dashboard/customers`)
- Page header with 5 stats cards (Total, New This Month, VIP, Total Revenue, Avg Rating) with trend indicators
- DataTable with columns (name, type, status, orders, spent, last order, joined, rating, channels)
- Card view with status badges, type badges, rating, hover quick-actions (New Order, Copy Link)
- Card view search bar with status filter pills (All/Active/Inactive/Blocked)
- Customer status system (active/inactive/blocked) with colored badges
- Customer type badges (VIP/Regular/New)
- Full-page two-column detail modal (80rem wide, matching orders pattern):
  - Left: profile stats card (active/total/spent/rating), quick action buttons (Call, Email, SMS, New Order, Block), address book with add/edit/delete/set-default, notification toggles (Email, SMS, Push, WhatsApp), delivery instructions, last contacted date, notes
  - Right: tabbed content — Orders (summary stats + mock order history with status badges), Activity (communication timeline), Feedback (rating distribution + reviews + request feedback button)
- Edit mode with amber treatment (amber header, EDITING badge, editable form fields, Discard/Save)
- Add Customer modal with full form (name, phone, email, address, type, delivery instructions)
- 3-column filter panel (type, account status, rating)
- Bulk action bar (place order, send email, send SMS, change type, export, delete)
- Import CSV button
- Decomposed with mock data generators for order history and activity logs

### Analytics (`/dashboard/analytics`)
- KPI metric cards
- Tab-based views (Overview, Orders, Drivers, Dispatch, Customer metrics)
- Time range selector (7/30/90 days, custom)
- Zone/fleet/store filters

### Support (`/dashboard/support`)
- Ticket list with multi-filter system (status, source, priority, category, agent, SLA risk)
- Ticket detail with message thread
- Public reply + private admin notes (tabbed, amber styling for private)
- File upload with screenshot paste support
- Forward to staff modal (multi-select)
- Event logs modal with timeline
- AI Reply button (mock generation)
- Mention system (`\` autocomplete for @staff, #orders)
- SLA breach/risk badges
- Keyboard shortcuts (Shift+Enter, Ctrl+Enter for newline; Enter to send)

### Payments (`/dashboard/payments`)
- Invoice list
- Payment method cards (credit card UI)
- Subscription/plan info

### Settings (`/dashboard/settings`)
- Business profile form
- Authentication settings (phone login toggle) — **wired to API**
- Phone verification via WhatsApp + Telegram (platform-managed, super-admin configures at `/admin/verification`) — **wired to API**
- Team management
- Notification preferences — four-channel (email / push / WhatsApp / Telegram) × eight-event matrix, **wired to API and to real delivery** (email + push live; WhatsApp/Telegram columns appear once the channel is connected in Integrations)
- Integrations page redesigned as **progressive-disclosure connect cards** (icon + name + connect status collapsed; credentials revealed on expand), plus:
  - **AI assistants — MCP server connect card**: enable switch, server URL, API key + secret or account authentication token (shown once, rotate/revoke), auto-refreshing tool list — **wired to API**
  - **Messaging channels** — WhatsApp receive-number + Telegram bot connect (deep-link /start flow) — **wired to API**
  - **Map Provider selection** — radio-style cards with regional recommendations, shows only admin-enabled providers

### Profile (`/dashboard/profile`)
Decomposed into `views/dashboard/profile/` folder:
- ProfileCard with avatar upload
- Personal info form (name, email, phone, timezone, language) — **wired to API**
- Password change — **wired to API**
- Two-factor authentication setup wizard (4 steps)
- Active sessions list with revoke — **wired to API**
- Notification preferences
- Delete account with password + typed DELETE confirmation and full personal-data purge — **wired to API**

---

## Admin Panel (`/admin/*`)

- Admin login
- Admin dashboard
- Merchants list with active/inactive toggle — **wired to API**
- **Map Providers management** (`/admin/map-providers`) — Add/edit/delete providers, API key configuration, enable/disable toggle, regional recommendation display. Supports Google Maps, Mapbox, OpenStreetMap, HERE Maps, Baidu Maps

---

## Shared Components

- `DataTable` — TanStack React Table wrapper with sorting, pagination, search, column toggle, CSV export, row selection, actions
- `MapContainer` — Multi-provider map abstraction with Leaflet/OSM renderer, custom SVG markers, route polylines, provider switching
- `SharedUI` — Container, Section, Heading, Card, Button, Badge
- `CookieConsent` — Cookie banner
- `AIChatBot` — Gemini-powered chat with text + voice modes
- `SplashLoader` — full-screen brand spinner used by the app shell during boot
- `InlineLoader` — compact in-section spinner for list/table fetches (added May 2026)
- `EmptyState` — inline empty-state placeholder with chart-bars icon, optional hint, dark-mode aware (added May 2026)
- `RouteErrorBoundary` — per-section error boundary; one broken view doesn't take down the dashboard shell

---

## Cross-Panel Parity (May 2026)

The merchant Orders / Drivers / Customers pages had pulled ahead on a few design patterns (stats-card header, two-column 80–90rem detail modal, amber edit-mode with EDITING badge + Discard, shared DataTable, loading + empty states). A May-16 consistency pass rolled those patterns across the rest of the surfaces:

| Panel / view | Pattern adopted |
|---|---|
| Customer Orders (`CustomerOrdersView`) | 4-card stats header, two-column detail modal (Track / Reorder / Get help — customer-scoped actions only) |
| Customer Addresses (`CustomerAddressesView`) | Loading + empty, two-column amber edit modal with map preview, DataTable when ≥3 rows |
| Customer Wallet (`CustomerWalletView`) | 4-card stats header, transactions list converted to DataTable, empty + loading branches |
| Customer Profile (`CustomerProfileView`) | Amber edit-mode on Full name / Email / Phone inline fields with Discard + Escape semantics |
| Driver Deliveries (`DriverDeliveriesPane`) | 4-card stats header; **wires the previously-orphan `ProofOfDeliveryModal`** so Mark delivered now captures photo + signature |
| Driver Earnings (`DriverEarningsView`) | 4-card stats header, loading + empty states; also fixed a `useDataVersion` bug where refetches weren't propagating |
| Driver Reviews (`DriverReviewsView`) | 4-card stats header, reviews list converted to DataTable with comment expand/collapse |
| Driver Settings (`DriverSettingsView`) | Amber edit-mode across 6 tab sections (Personal / Emergency / Vehicle / Availability / Notifications / Security) with per-section dirty flags |
| Admin Merchants (`AdminMerchantsView`) | Two-column detail modal with Overview / Activity / Plan tabs (some inner data flagged `TODO(api)`) |
| Admin Payouts (`AdminPayoutsView`) | 4-card stats header (Total paid / Pending / Processing / Rejected); fully wired to real API — approve, reject with reason, confirm paid all call live endpoints; stats from `res.meta.stats`; driver name enriched from `fetchDrivers` roster with fallback to `driver_name` on each request row |

---

## Services Layer

| File | Purpose | API Connected |
|------|---------|--------------|
| `services/auth.ts` | All auth flows, session management, password, profile, sessions | Yes |
| `services/tenant.ts` | Domain detection, tenant auth config | Yes |
| `services/settings.ts` | Merchant auth/OTP settings | Yes |
| `services/orders.ts` | Orders CRUD + customer-facing orders + realtime polling hooks | Yes |
| `services/drivers.ts` | Drivers CRUD scoped to tenant | Yes |
| `services/customers.ts` | Customers CRUD scoped to tenant (search/filter/pagination) | Yes |
| `services/settings.ts` | Merchant profile + tenant warehouse locations | Yes |
| `services/gemini.ts` | Gemini AI chat | Yes |
| `services/publicTracking.ts` | Public `/track/:token` API client (order, driver, brand, refunds, reviews, OTP) | Yes |
| `services/merchantBrand.ts` | Tenant brand fetch (logo, tagline, currency, contact) for theming public-facing surfaces | Yes |
| `services/serviceArea.ts` | Service-area polygons (localStorage-backed pending backend geofencing endpoint) for in/out-of-zone validation overlays | Local |

---

## CSS & Theming

- Tailwind CSS v4 via `@tailwindcss/vite` plugin
- Custom dark mode variant: `@custom-variant dark (&:where(.dark-mode, .dark-mode *))`
- Dashboard theming with CSS custom properties for dynamic accent colors
- Extensive dark mode overrides in `styles/app.css` for dashboard shell
- Gradient classes use Tailwind v4 syntax (`bg-linear-to-br` not `bg-gradient-to-br`)

---

## Mobile readiness

The native customer + driver apps are not yet shipped, but every prerequisite the backend owes them is now in place. See [docs/mobile/](./mobile/) for the full mobile reference — API surface, per-app feature checklists, and operational setup.

### Backend infrastructure shipped (May 2026)

- **FCM push (HTTP v1)** — Real `FcmPushDriver` using a Google service-account JSON for OAuth 2.0 JWT-bearer access tokens (no `kreait/firebase-php` dep — ~20 LOC of `openssl_sign` + `Http::post`). `NullPushDriver` fallback for dev/test. All pushes routed through `PushDispatchService` so payload shaping, by-actor token lookup, and invalid-token GC live in one place. iOS APNs handled by Firebase's relay — no separate Apple p8 cert needed.
- **Device tokens** — `device_tokens` table + 3 routes (`POST, DELETE, GET /auth/device-token(s)`). Actor type (customer / driver / merchant) resolved from the user's tenant binding at registration time. Idempotent on `(user_id, device_id)`.
- **Push wired into 4 hot paths** — order status change → customer, manual driver assignment → driver, support public reply → requester, auto-dispatch offer → driver.
- **Job offer flow (BA2)** — `GET /driver/active-offers` + `POST .../accept` (race-safe conditional UPDATE) + `POST .../decline` (with `too_far|too_busy|vehicle_unsuitable|safety_concern|other` reason enum). Scheduled `offers:expire` command runs every minute. Offer timeout bumped 30s → 60s.
- **Background location batch** — `POST /driver/location-batch` accepts up to 100 pings per request, dedups on `(driver_id, recorded_at)`, snaps `drivers.current_*` forward-only. Each ping carries its own `recorded_at` so server timeline survives delayed flush.
- **Per-delivery `fee_components`** on orders — `base_fee_cents + distance_fee_cents + weight_fee_cents + tip_cents`. `driver_take_cents = sum × 80 / 100`. Surfaces in `DriverDeliveryDetailPanel` as a collapsible breakdown.
- **Mobile-friendly customer features (BA3)** — `PATCH /customer/orders/{id}/tip` (7-day window, $500 cap, single-tip rule, mirrors into `driver_earnings.breakdown.tip`); `POST .../refund-request` (6-reason enum, 409 on existing in-flight); `POST /auth/tenant/forgot-password/sms` + `/verify` (reuses `OtpService`, revokes all Sanctum tokens on reset, writes `ActivityLog`); multi-stop create-order capped at 10.
- **Mobile meta endpoints (BA1)** — `GET /api/app/version-check` (force-update gate, per-actor overrides), `GET /api/app/feature-flags` (scoped + tenant-overridable), `GET, POST /api/links/{shortcode}` (shareable shortlink resolver — universal-link target rendering `routeit://` deep links).
- **Wallet domain** — Customer wallets + transactions + payment methods + promo codes. 7 routes under `/api/customer/wallet` + `/api/customer/payment-methods`. Backs the previously local-state-only `CustomerWalletView`.
- **Driver earnings domain** — Per-delivery ledger + payouts + payout-requests. 5 routes under `/api/driver/earnings` + `/api/driver/payouts` + `/api/driver/payout-requests`. Replaced the local mock store in `views/tenant/driver/earnings/data.ts`.
- **Analytics domain** — 5 metric routes (overview-with-deltas / SLA / drivers / dispatch / refunds) with 5-min `Cache::remember` and honest-null rendering for fabricated metrics. All 9 prior `TODO(api)` markers in `AnalyticsView` resolved.
- **Settings persistence** — 6 routes (notifications / integrations / support — GET + PUT pairs) with encrypted JSON secrets + masked-echo preservation on round-trip.
- **Merchant notification delivery engine** — `NotificationDispatchService` gate reads the tenant's channel × event matrix, always writes the in-app bell, and queues one `SendMerchantChannelNotification` job per enabled channel. Email (`MerchantEventMail` + Blade) and merchant push (`PushDispatchService::sendToMerchantUsers`, by `user_id`) deliver live for all 8 events (order created / status changed / payment received / driver assigned / delivery failed / refund issued / review received / payout processed). WhatsApp (Meta Cloud API) + Telegram (Bot API `sendMessage` + `/start` chat-linking webhook) transports are code-complete and no-op safely until platform credentials are provisioned. Destinations stored encrypted on `tenants.notification_destinations`.
- **MCP server (AI assistants)** — new `Mcp` domain: stateless Streamable-HTTP JSON-RPC 2.0 endpoint (initialize / ping / tools/list / tools/call) with tenant-scoped tools (business profile, orders, order stats, drivers, customers, notification prefs) driven by a single `McpToolRegistry` (add a tool → auto-appears to clients + dashboard). Dual auth: tenant API key + secret (sha256 at rest) or an account authentication token (Sanctum `mcp` ability); enable gate + last-used tracking on `tenants.mcp_settings`; merchant management endpoints for status / enable / generate / rotate / revoke.
- **Activity log** — `ActivityLog` model + 3 routes (profile activity-log, admin merchant detail, admin merchant audit-log). 4 hot paths now write entries (login, signup, profile.updated, merchant.status_changed).
- **Merchant refunds list + merchant payment methods** — 5 routes. Backs the Payments view (no more "Pending backend" / "Preview only" banners).
- **Bulk order import** — `POST /api/platform/merchant/orders/bulk` with all-or-nothing transaction + 1/min/tenant rate limit. Replaced the localStorage stub in `BulkImportView`; per-row rejection table now surfaces real validation errors.

### Frontend mobile-readiness work

- **Multi-stop create-order** — Up to 10 stops with reorder, remove, expand/collapse — `views/tenant/customer/CustomerOrdersView.tsx`.
- **Tip + refund CTAs on customer order detail** — Both inline modals + the route view — `views/tenant/customer/CustomerOrderDetailsView.tsx`.
- **SMS forgot-password flow** — Channel toggle + new dedicated flow at `views/auth/forgotPassword/SmsFlow.tsx`.
- **Driver `fee_components` collapsible breakdown** — `views/tenant/driver/deliveries/DriverDeliveryDetailPanel`.
- **Customer wallet wired** — `mockWalletState` dropped, `walletData.ts` deleted; `CustomerWalletView` now reads from `services/wallet.ts`.
- **Driver earnings wired** — `DriverDashboardHome` + `DriverEarningsView` consume `services/driverApp.ts`.

### Mobile env var checklist (FCM + version gate + deep links)

| Var | Used by | Notes |
|---|---|---|
| `FCM_PROJECT_ID` | `FcmPushDriver` | Unset = `NullPushDriver` (log-only) is used. |
| `FCM_SERVICE_ACCOUNT_JSON` | `FcmPushDriver` | Path to service-account JSON. |
| `FCM_ENDPOINT` | `FcmPushDriver` | Defaults to FCM HTTP v1 send endpoint. |
| `FCM_TIMEOUT_SECONDS` | `FcmPushDriver` | Default 5s. |
| `MOBILE_IOS_CURRENT_VERSION` / `MIN_VERSION` / `DOWNLOAD_URL` | `MobileAppController::versionCheck` | iOS version gate. |
| `MOBILE_ANDROID_CURRENT_VERSION` / `MIN_VERSION` / `DOWNLOAD_URL` | same | Android version gate. |
| `MOBILE_RELEASE_NOTES` | same | Optional changelog string. |
| `MOBILE_DEEP_LINK_SCHEME` | `ShortLinkController` | Defaults to `routeit`. |
| `MOBILE_WEB_BASE_URL` | `ShortLinkController` | Defaults to `https://routeit.live`. |
| `SHORT_LINK_PUBLIC_BASE_URL` | `ShortLinkController` | Defaults to `https://routeit.live/l`. |
| `SHORT_LINK_DEFAULT_EXPIRES_HOURS` | `ShortLinkController` | Unset = never expires by default. |

### Pointers

- Per-endpoint reference: [docs/mobile/MOBILE_API_SURFACE.md](./mobile/MOBILE_API_SURFACE.md)
- Customer-app feature checklist: [docs/mobile/MOBILE_CUSTOMER_APP.md](./mobile/MOBILE_CUSTOMER_APP.md)
- Driver-app feature checklist: [docs/mobile/MOBILE_DRIVER_APP.md](./mobile/MOBILE_DRIVER_APP.md)
- Operational setup (FCM, version gate, deep links, push payloads, idempotency): [docs/mobile/MOBILE_SETUP.md](./mobile/MOBILE_SETUP.md)
- Outstanding mobile-shell items (PWA shell, true background GPS, turn-by-turn handoff) are tracked under item #4 in [docs/WHATS_MISSING.md](./WHATS_MISSING.md).
- Per-item progress tracker: `ProgressReportView.tsx` (gated behind `/admin`).
