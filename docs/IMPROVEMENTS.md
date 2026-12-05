# RouteIT — Improvement Options

> Ideas and enhancements beyond core feature gaps. These improve UX, performance, and code quality.
>
> Last reviewed: June 8, 2026. The DONE markers tagged "(March 2026)" remain accurate but most have received April–June polish; treat them as "shipped in March, refined since." See the closeout sections near the end for the latest batches of shipped items.

---

## UI/UX Improvements

### Dashboard
- **Draggable/reorderable widgets** on dashboard home
- **Command palette** (Ctrl+K) for quick navigation and actions
- **Loading skeletons** for all data areas (currently missing in some views)
- ~~**Bulk actions** — Orders: bulk assign, cancel, export. Drivers: bulk message, status change~~ **DONE** (March 2026)
- ~~**Toast notification system** — Unified toast component~~ **DONE** — Orders, Drivers, Customers all have toast (March 2026)

### Orders
- ~~**Inline order editing** without opening slide-over~~ **DONE** — Full edit mode with amber treatment in detail modal (March 2026)
- ~~**Order timeline/history** view showing all status changes~~ **DONE** — Activity timeline in detail modal left column (March 2026)
- ~~**Drag-and-drop** for CSV import~~ **DONE** — Drag-and-drop + file picker (March 2026)
- **Order templates** for recurring deliveries
- **Print-friendly invoice layout** improvements

### Drivers
- ~~**Page header with stats**~~ **DONE** — 6 stats cards (Total, Online, Available, Busy, Avg Rating, Today's Earnings) (March 2026)
- ~~**Full-page detail modal**~~ **DONE** — Two-column modal with tabs (Deliveries, Earnings, Activity) (March 2026)
- ~~**Edit mode**~~ **DONE** — Amber treatment matching Orders/Customers pattern (March 2026)

### Customers
- ~~**Page header with stats**~~ **DONE** — 5 stats cards with trend indicators (March 2026)
- ~~**Full-page detail modal**~~ **DONE** — Two-column modal with tabs (Orders, Activity, Feedback) (March 2026)
- ~~**Customer status management**~~ **DONE** — Active/Inactive/Blocked with badges (March 2026)
- ~~**Address book management**~~ **DONE** — Add/edit/delete/set-default UI (March 2026)
- ~~**WhatsApp notification channel**~~ **DONE** — Added to notification toggles (March 2026)
- ~~**Order history per customer**~~ **DONE** — Mock order list with status badges (March 2026)
- ~~**Communication/activity log**~~ **DONE** — Timeline with event types (March 2026)

### Support
- **Saved reply templates** (canned responses)
- **Ticket tags/labels** for better organization
- **Ticket merge** functionality
- **SLA countdown timer** showing time remaining
- **Rich text editor** for replies (bold, lists, links)
- **Attachment preview modal** (view images inline)
- **Bulk ticket actions** (select multiple → forward/close)
- **Real Gemini AI integration** for "AI Reply" (currently mock)
- **Email notifications** for forwarded tickets

### Profile
- **Profile image upload to server** (currently local preview only)
- **Login activity map** showing session locations
- **Account export** (download all personal data)

### Settings
- **Live preview** for branding changes
- **Webhook testing** UI (send test payload)
- **Role permission matrix** editor
- ~~**Notification preferences persistence**~~ **DONE** (May 18, 2026) — `fe-set-notif-prefs` + `be-settings-persistence`; 6 routes with encrypted secrets + masked-echo preservation across notifications / integrations / support tabs

### Profile
- ~~**Activity log surfaced in ProfileView**~~ **DONE** (May 18, 2026) — `be-activity-log` ships `activity_log` table + 3 routes + 4 hot paths writing entries; ProfileView reads the feed

### Payments
- ~~**Invoices + refunds + payment methods wired**~~ **DONE** (May 18, 2026) — `fe-pay-api` + `be-merchant-refunds-list` + `be-merchant-payment-methods`; PaymentsView fully wired (plan/subscription still pending Stripe billing)

### Analytics
- ~~**Real aggregated data + 5-min cache + honest nulls**~~ **DONE** (May 18, 2026) — `fe-an-real-data` + `be-analytics-domain`; AnalyticsView wired (all 9 TODO(api) markers gone), 5-route analytics domain with 5-min cache, period-over-period deltas, SLA buckets, driver perf, dispatch, refunds

### Customer
- ~~**Customer wallet wired**~~ **DONE** (May 18, 2026) — `fe-c-wallet` + `be-wallet-domain`; `walletData.ts` deleted; wallet + payment-methods + promo-codes domain (4 models, 4 migrations, 7 routes, 3 seeded promo codes)
- ~~**Customer tip after delivery**~~ **DONE** (May 18, 2026) — `be-customer-tip`; `PATCH /customer/orders/{id}/tip` with 7-day window + single-tip enforcement
- ~~**Customer-initiated refund**~~ **DONE** (May 18, 2026) — `be-customer-refund`; `POST /customer/orders/{id}/refund-request` with 6-reason enum
- ~~**Multi-stop create-order**~~ **DONE** (May 18, 2026) — `be-orders-multi-stop`; UI ships up to 10 stops; endpoint accepts `dropoffs[]` with `max:10` cap
- ~~**SMS forgot-password flow**~~ **DONE** (May 18, 2026) — `be-tenant-sms-reset`; tenant SMS forgot-password + verify endpoints

### Driver
- ~~**Driver earnings wired**~~ **DONE** (May 18, 2026) — DriverDashboardHome + DriverEarningsView wired to live earnings domain (3 models, 3 migrations, 5 routes)
- ~~**Per-delivery fee components surfaced**~~ **DONE** (May 18, 2026) — `be-order-fee-components`; `fee_components` on orders (base + distance + weight + tip; `driver_take = sum × 80 / 100`); `DriverDeliveryDetailPanel` renders the breakdown
- ~~**POD modal wired**~~ **DONE** (May 18, 2026) — `fe-d-pod`; ProofOfDeliveryModal opens via DriverDeliveriesPane on status="delivered" intercept
- ~~**Job offer accept/decline flow**~~ **DONE** (May 18, 2026) — `be-driver-offers`; GET active-offers, POST accept (atomic), POST decline (reason enum), Schedule::command offers:expire every minute
- ~~**Background location batch upload**~~ **DONE** (May 18, 2026) — `be-driver-location-batch`; `POST /api/driver/location-batch` with monotonic snap, ≤100 pings/batch
- ~~**ReportIssueDialog wired**~~ **DONE** (May 18, 2026) — `DriverDeliveriesPane` wires both ProofOfDeliveryModal and ReportIssueDialog

### Admin
- ~~**AdminMerchants Overview/Activity/Plan tabs use real data**~~ **DONE** (May 18, 2026) — `be-admin-merchant-detail`; usage aggregations + audit log
- ~~**AdminPayoutsView uses real merchant Drivers roster**~~ **DONE** (May 18, 2026) — wired to `fetchDrivers`
- ~~**AdminPayoutsView payout actions wired to real API**~~ **DONE** (June 8, 2026) — approve / reject / confirm-paid call `services/driverPayouts`; stats from `res.meta.stats`; toast on success/error; refetch after each action; mock store fully removed

### Bulk import
- ~~**Bulk order import endpoint + UI**~~ **DONE** (May 18, 2026) — `be-orders-bulk-import`; `POST /platform/merchant/orders/bulk` with all-or-nothing transaction + 1/min rate limit; `BulkImportView` wired

---

## Performance Optimizations

- **Code splitting** — Dynamic `import()` for dashboard views (currently one large bundle ~1.7MB)
- **Virtualized lists** for 1000+ rows in DataTable, ticket lists, driver lists
- **Debounced search inputs** across all search bars
- **Image compression** before upload
- **Lazy-load modals** — Don't render until opened
- **Memoize expensive computations** in analytics view
- **Service worker** for offline dashboard access

---

## Code Quality

- ~~**Extract common patterns** — Break large view files into constants/types/components/dialogs~~ **DONE** — Orders (375 lines), Drivers (317 lines), Customers decomposed per DEVELOPMENT_RULES.md (March 2026)
- **Form library** — Replace manual form state management with React Hook Form or similar
- **Error boundary components** — Graceful error handling for individual dashboard sections
- **Unit tests** — Currently zero test coverage
- **Storybook** — Component documentation and visual testing
- **API response types** — Generate TypeScript types from Laravel API (OpenAPI spec)
- ~~**Consistent modal pattern** — Full-page two-column modals~~ **DONE** — Orders, Drivers, Customers all use the same pattern (centered, max-w-[80-90rem], two-column, edit mode with amber treatment) (March 2026)

---

## Dark Mode Polish

- **Metric card gradients** — Some gradient cards lose their color personality in dark mode
- **Chart/graph colors** — Analytics charts need dark-mode-aware color palettes
- ~~**Map placeholder** — Deliveries view map area needs dark mode styling~~ *(Done — live map with dark-themed floating detail panel)*
- **Print styles** — Invoices should always print in light mode regardless of theme

---

## Accessibility

- **Keyboard navigation** — Tab order through sidebar, tables, modals
- **ARIA labels** — Screen reader support for icons, badges, status indicators
- **Focus trapping** in modals
- **Color contrast** — Some light text on colored backgrounds may not meet WCAG AA
- **Reduced motion** — Respect `prefers-reduced-motion` for animations

---

## Infrastructure

- **CI/CD pipeline** — Automated build + deploy on push (GitHub Actions exists but minimal)
- **Preview deployments** — PR-based preview URLs
- **Error tracking** — Sentry or similar for production error monitoring
- **Analytics** — User behavior tracking (PostHog, Mixpanel)
- ~~**Feature flags** — Gradual rollout of new features per tenant~~ **PARTIAL** (May 18, 2026) — backend `feature_flags` table + `GET /api/app/feature-flags` shipped (`be-mob-feature-flags`); FE / mobile gating not yet wired

---

## May 18, 2026 closeout (second-pass shipped items)

This pass closed out the long tail of mock-data surfaces and stood up the mobile-readiness backplane. Highlights:

### Map consolidation + perf
- **21 → 7 mandatory live maps + 2 shared modal singletons + MapRenderer parity contract** (May 18, 2026) — `infra-osrm-prod` (related: parity contract codifies "no straight-line fallback ever")
- **Live driver location route-cache fix: 6000 OSRM calls/hour → ~20 for 5 active deliveries** (May 18, 2026) — sharing the route cache across map instances closed a hot-path leak

### Backend domains (mobile + tenant)
- **FCM push transport** (May 18, 2026) — `be-mob-push`; `PushDispatchService` + `FcmPushDriver` (FCM HTTP v1) + `NullPushDriver` fallback
- **Device tokens** (May 18, 2026) — `fe-mob-fcm-token` + `device_tokens` table + 3 routes
- **Feature flags** (May 18, 2026) — `be-mob-feature-flags`; `feature_flags` table + `GET /api/app/feature-flags`
- **Short links resolver** (May 18, 2026) — `be-mob-shortlinks`; `short_links` table + 2 routes under `/api/links`
- **App version check** (May 18, 2026) — `be-mob-version-check`; `/api/app/version-check` + `config/mobile.php`
- **Driver job offer flow** (May 18, 2026) — `be-driver-offers`; GET active-offers, POST accept (atomic), POST decline (reason enum), `Schedule::command offers:expire` every minute
- **Driver location batch** (May 18, 2026) — `be-driver-location-batch`; `POST /api/driver/location-batch` with ≤100 pings/batch + monotonic snap
- **Customer tip + refund** (May 18, 2026) — `be-customer-tip` + `be-customer-refund`
- **Tenant SMS reset** (May 18, 2026) — `be-tenant-sms-reset`
- **Merchant refunds list + payment methods** (May 18, 2026) — `be-merchant-refunds-list` + `be-merchant-payment-methods`
- **Activity log domain** (May 18, 2026) — `be-activity-log`; table + 3 routes + 4 hot paths
- **Admin merchant detail / audit** (May 18, 2026) — `be-admin-merchant-detail`; usage aggregations + audit log
- **Analytics domain** (May 18, 2026) — `be-analytics-domain`; 5 routes, 5-min cache, honest nulls
- **Settings persistence** (May 18, 2026) — `be-settings-persistence`; 6 routes with encrypted secrets + masked-echo preservation
- **Wallet domain** (May 18, 2026) — `be-wallet-domain`; 4 models, 4 migrations, 7 routes, 3 seeded promo codes
- **Per-delivery fee components** (May 18, 2026) — `be-order-fee-components`; base + distance + weight + tip; `driver_take = sum × 80 / 100`
- **Bulk order import** (May 18, 2026) — `be-orders-bulk-import`; `POST /platform/merchant/orders/bulk` with all-or-nothing transaction + 1/min rate limit

### Frontend wiring
- **PaymentsView fully wired** (May 18, 2026) — `fe-pay-api`; invoices + refunds + payment methods
- **AnalyticsView wired** (May 18, 2026) — `fe-an-real-data`; all 9 TODO(api) markers gone
- **SettingsView 3 tabs persistence** (May 18, 2026) — `fe-set-notif-prefs`; notifications + integrations + support
- **AdminMerchantsView Overview/Activity/Plan tabs** (May 18, 2026) — real data
- **ProfileView activity log** (May 18, 2026)

---

## May 19, 2026 closeout (cross-portal isolation)

This pass closed every known path that allowed a session for one actor to render UI or call endpoints belonging to another. Five commits across both repos (routeit `432b087`, `bec1213`, `98203b3`; routeit-api `43e1585`, `d422ba2`).

### Frontend (routeit)
- **`ActorGuard` route-level gate** (May 19, 2026) — `components/common/ActorGuard.tsx`; wraps every portal's `<Route>` group. Render-phase `<Navigate>` so the wrong-actor layout is never mounted. On mismatch: `clearAuthSession()` + redirect to that portal's login form. `<Outlet key={user.id:actor}>` force-remounts the subtree on actor change.
- **Filter table multi-select sweep** (May 19, 2026) — 13 merchant tables + 2 admin/wizard filters converted from `singleSelect` to true multi-select to match the Orders table pattern; `string[]` state, `length === 0 || includes()` logic, no `singleSelect` prop. Plus duplicated `ClearAllButton` removed where it rendered both in the toolbar and inside the panel.
- **Login-form role enforcement** (May 19, 2026) — `MerchantLoginPage` no longer hard-codes `role: 'merchant'`; uses `response.role`. `TenantLoginPage` sends the intended role to the backend + re-checks on response with a URL-derived fallback so a stale bundle still picks the right value.
- **Layout-level belt-and-suspenders** (May 19, 2026) — `DashboardLayout` / `CustomerDashboardLayout` / `DriverDashboardLayout` each gained an actor-type check in their session `useEffect` for the case where a layout is rendered outside the route tree (tests, storybook).
- **`clearAuthSession()` sweeps layout/brand keys** (May 19, 2026) — `routeit_*_sidebar_collapsed`, `routeit_driver_card_view`, `routeit_company_logo_url`, `routeit_company_name` are removed alongside the four auth keys so a second actor on the same browser inherits no visual residue.
- **`NotificationsDropdown` / `UserMenu` defaulted-prop footguns removed** (May 19, 2026) — `viewAllPath` / `profilePath` / `billingPath` are now required props (no merchant-scoped fallbacks); TypeScript catches any caller that forgets to pass a portal-scoped path.

### Backend (routeit-api)
- **`EnsureActorType` middleware** (May 19, 2026) — `app/Http/Middleware/EnsureActorType.php` + `actor` alias in `bootstrap/app.php`. Reads Sanctum token abilities; aborts 403 if no `actor:<type>` scope or if the actor isn't in the allow-list.
- **Tokens tagged at issue time** (May 19, 2026) — `PlatformAuthService` adds `actor:merchant_owner` / `actor:platform_admin` on every token; `TenantAuthService::issueTenantToken` adds `actor:tenant_{role}` where pivot `owner` is normalised to `merchant`.
- **Every domain route file declares its actor allow-list** (May 19, 2026) — `platform/merchant/*` → `actor:merchant_owner,tenant_merchant`; `customer/*` → `actor:tenant_customer`; `driver/*` → `actor:tenant_driver`; `platform/admin/*` → `actor:platform_admin`. Multi-actor endpoints (notifications, conversations, calls, profile activity log) accept all five but still require the token to carry SOME actor scope.
- **`TenantAuthService::login()` requires `$expectedRole`** (May 19, 2026) — filters via `wherePivot('role', $expectedRole)->exists()`; a credential valid for the wrong role returns null.
- **`merchantLogin()` passes `'owner'` explicitly to `issueTenantToken`** (May 19, 2026) — defeats the edge case where a user has multiple pivot rows on the same tenant.
- **`AuthController::login` validates `role` as required `in:customer,driver`** (May 19, 2026) — backend can no longer issue a session without knowing what role was intended.

### Verification
- `npx tsc --noEmit` clean in routeit.
- `php artisan test` in routeit-api: 3 pre-existing failures (unrelated infra issues — `MissingAppKeyException` on Example test, `MerchantOrdersTest` baseline failures) and zero new regressions from the actor work.
- Manual repro paths now closed:
  - Logged-in customer → `/dashboard/orders` → session cleared → `/login` form (must re-auth as merchant).
  - Customer credentials at merchant login → "This email is not a merchant on this workspace."
  - Customer credentials at driver login → "The email/phone or password you entered is incorrect."
  - Customer token at `/platform/merchant/orders` via curl → 403 `Wrong actor type (tenant_customer) for this endpoint.`
- **CustomerWalletView wired** (May 18, 2026) — `fe-c-wallet`; `walletData.ts` deleted
- **DriverDashboardHome + DriverEarningsView wired** (May 18, 2026)
- **DriverDeliveriesPane wires POD + ReportIssueDialog** (May 18, 2026) — `fe-d-pod`
- **BulkImportView wired** (May 18, 2026)
- **Multi-stop create-order UI (≤10 stops)** (May 18, 2026)
- **Tip + refund CTAs on customer order detail** (May 18, 2026)
- **SMS forgot-password flow** (May 18, 2026)
- **DriverDeliveryDetailPanel fee_components breakdown** (May 18, 2026)

---

## June 8, 2026 closeout (payout flow audit + driver vehicle fuel_type)

Full end-to-end audit of the driver earnings → merchant approval → payout flow. Every gap found was closed in the same session.

### Driver earnings (routeit frontend)
- **`'Cancelled'` status added to `DriverPayoutStatus`** — backend returns Cancelled when a driver cancels a Pending request; type was missing so the badge rendered nothing. Added to the type, `PAYOUT_STATUS_STYLES`, `RequestAdvancedFilters` options, and the requests table cancel-action guard.
- **Pending tab filter bug fixed** — `DriverEarningsView` was showing Rejected payouts on the "Pending" tab (filter excluded only `Paid`, not `Rejected`). Fixed to show only `Pending | Processing`.
- **Rejection reason visible to driver** — When a merchant rejects a payout request with a reason, the reason now appears inline under the status badge in the driver's Payout requests table. Previously the `reason` field was fetched but never rendered.
- **Dead modal files deleted** — `PayoutDetailsModal.tsx`, `RequestPayoutModal.tsx`, `CancelPayoutDialog.tsx` were unused files still importing from the retired local mock store. Removed.

### Admin payout management (routeit frontend)
- **`AdminPayoutsView` fully wired to real API** — previously approve / reject / confirm-paid called mock functions from `views/tenant/driver/earnings/data.ts` (local in-memory store). All three actions now call `services/driverPayouts` (`approveMerchantPayoutRequest`, `rejectMerchantPayoutRequest`, `confirmMerchantPayoutPaid`). Stats come from `res.meta.stats` instead of local computation. Async loading / error / toast handling added. Refetch fires after every action.
- **Destination column replaces bank-account mock lookup** — used the `destination` snapshot from the API response (same pattern as `DriverPayoutsView`).
- **Cancelled badge + rejection reason** — consistent with the driver-side changes; rejection reason and decided_by name shown in the status cell.

### Driver vehicle (routeit + routeit-api)
- **`vehicle_fuel_type` field** — new column on the `drivers` table (migration `2026_06_08_110000_add_vehicle_fuel_type_to_drivers.php`); exposed in `/driver/me` + `/driver/vehicle`; accepted in merchant `PATCH /drivers/:id`; included in `formatDriver()` and `minimalDriverRow()` vehicle sub-objects alongside the previously missing `make`, `year`, `color` fields.
