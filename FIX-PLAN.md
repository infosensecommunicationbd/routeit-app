# RouteIT — Consolidated Guarded Fix Plan

**Date:** 2026-06-18
**Sources:** `routeit-api/audit-report.md` + `routeit/audit-report.md` (both read-only audits, 2026-06-18).
**Repos:**
- API: `C:\Users\Administrator\Documents\GitHub\routeit-api` (Laravel 12, domain-modular)
- App: `C:\Users\Administrator\Documents\GitHub\routeit` (Vite/React/TS)

> **Note on location:** intended path `C:\Users\Administrator\Documents\GitHub\routeit-FIX-PLAN.md` was unreachable (parent GitHub folder is not a connected session folder), so this was written to the documented fallback `C:\Users\Administrator\Documents\GitHub\routeit\FIX-PLAN.md`.

> **How to read this.** "Guarded Fixes" are mechanical, single-cause changes safe to auto-apply (broken imports/namespaces, label typos, sentence-case, duplicated-component → shared-component swaps, and one unambiguous happy-path break). Everything else — anything touching business logic, security/authz, Super Admin isolation, mock-vs-real data, dependencies, dead-code removal, or the landing page — is in "Needs Your Call" and must NOT be auto-fixed. The API has **no named routes**; endpoints are matched by method + path + `Controller@action`.

---

## Contract Drift

Diff of every app call (`routeit/services/*`) against every API route (`routeit-api/app/Domains/*/Routes/api.php`). Suspicious mismatches were verified by opening the route files and controllers, not just the inventories.

### (a) App calls to endpoints the API does not expose
**None found.** Every path the app calls resolves to a registered API route with a matching method. Specifically verified the suspicious-looking ones:
- `POST /driver/me/location` (app `services/drivers.ts:331`) → **exists**, `DriverAppController@updateLocation` (`Drivers/Routes/api.php:144`), response `{current_latitude, current_longitude, last_location_at}` matches.
- `POST /driver/location` (app `services/dispatch.ts:137`) → **exists**, `DispatchController@updateMyLocation` (`Dispatch/Routes/api.php:19`). This is a *second, distinct* location endpoint (returns `{latitude, longitude, ...}`); both are real, not a typo of each other.
- `POST /customer/orders/{orderId}/review` (app `services/orders.ts:1206`) → **exists**, `DeliveryReviewController@submit` (`Drivers/Routes/api.php:165`, registered under the `customer` prefix). Lives in the Drivers domain but is correctly mounted.
- `POST /customer/delivery-quote` (app `services/settings.ts:912`) → **exists**, `CustomerOrderController@quoteDeliveryFee` (`Orders/Routes/api.php:118`).
- `POST /customer/covering-branches` (app `services/orders.ts:978`) → **exists**, `CustomerOrderController@coveringBranches` (`Orders/Routes/api.php:120`).

### (b) API endpoints with no app consumer
These routes exist in the API but no audited `routeit/services/*` call targets them. Most are intentional (server-internal, future, or driver/customer-app surfaces the web SPA does not exercise), so this is an inventory note, NOT a guarded fix. Confirm before deleting any (see Needs Your Call → dead-code removal).

- **Dispatch:** `DispatchController@acceptAssignment` / `declineAssignment` (`POST /driver/assignments/{orderId}/accept|decline`) — the app uses the DriverApp **offer** accept/decline (`/driver/orders/{orderId}/accept|decline`, `driverApp.ts:590,598`) instead. The web assignment-accept path has no SPA caller. This duplication is the one real divergence and matches the API audit's Dispatch note ("Confirm intended").
- Spot-checks confirmed most apparent orphans ARE consumed: driver self-service (`driverApp.ts`), `MerchantReferralController@reward` (`referrals.ts:159`), `PlatformAdminController@merchantDetail` (`adminMerchants.ts:98`), `AuthController@securitySummary` (`securityAlerts.ts:61`), merchant driver documents (`drivers.ts:475`). No orphaned endpoint is safe to remove mechanically.

### (c) Signature / param / response-shape mismatches
- **`PATCH /customer/orders/{orderId}/cancel` — param-name drift.** App (`services/orders.ts:330`) sends `{reason_code, reason}`; the merchant status path (`orders.ts:308`) sends `cancel_reason`. Two cancel surfaces, different field names. Verify `CustomerOrderController@cancel` validation before relying on either. → validation/business-logic, Needs Your Call.
- **`GET /platform/merchant/analytics/overview` — response-doc drift.** `overviewWithDeltas` returns `{value, prior_value, percent_change}` but its class docblock documents `{value, percent_change}`; app `analytics.ts:472` reads `delta{...}`. → Needs Your Call.
- **Refund request shapes diverge across three surfaces** (customer/merchant/public) on cap, status gate, and dedup — policy, not wire-format. → Needs Your Call.
- No mismatch found where the app would receive a field-shape it cannot parse on the happy path; divergences above are policy/validation, not wire breaks.

### (d) Pagination-shape inconsistency (top-level `meta` vs nested `data.pagination`)
**Confirmed at source.** Two coexisting envelopes:
- **Top-level `meta` (with `data` as a bare array):** verified in `DriverPayoutController.php:77-82,105-110,132-137` (`'data' => $paginator->items(), 'meta' => [...]`). Also (per API audit) `MerchantPayoutController`, `MerchantReferralController`, `OrderRefundController@merchantIndex`, `PlatformAdminController@merchantAuditLog`, `PlatformAuthController@activityLog`. App correctly special-cases these: `driverApp.ts:826,840,855`, `refunds.ts:142`, `driverPayouts.ts:101`, `referrals.ts:135`, `activityLog.ts:129,139` all read `meta`.
- **Nested `data.pagination`:** Customers, Inventory, Invoices, Labels, Support, Orders list, product/category lists — app reads `data.pagination` (`orders.ts:600`, `customers.ts:204`, `inventory.ts:330`, `invoices.ts:178`, `labels.ts:194`, `support.ts:183`).

App and API **agree per-endpoint** today (no live break), but placement is split — the frontend has to special-case the `meta` endpoints. Picking one canonical placement and migrating the `meta` endpoints plus their ~6 app consumers is a cross-cutting response-contract refactor → **Needs Your Call** (not guarded). Documented here so the decision isn't lost.

---

## Guarded Fixes — routeit-api

> Each item is mechanical and single-cause. Apply exactly as written; no re-investigation required.

1. **Add missing `Tenant` import — `DriverController` (fatal, breaks password-reset route).**
   - File: `app/Domains/Drivers/Http/Controllers/DriverController.php`
   - Area: import block (after line 5, `use App\Domains\Drivers\Models\Driver;`). The class calls `Tenant::find($tenantId)` at **line 635** (`sendPasswordResetEmail`) but `Tenant` is not imported, resolving to the non-existent `App\Domains\Drivers\Http\Controllers\Tenant` → fatal `Error`. Route `POST /platform/merchant/drivers/{driverId}/send-password-reset` dies on first call.
   - Change: add `use App\Domains\Tenancy\Models\Tenant;` to the `use` block.
   - Why unambiguous: identical sibling `DriverFlagController.php:7` already imports `use App\Domains\Tenancy\Models\Tenant;`; the fully-qualified class exists and is the only `Tenant` model. Single clear cause, single line, no behavior change beyond making existing code resolve.

2. **Add missing `Tenant` import — `CustomerController` (fatal, breaks password-reset route).**
   - File: `app/Domains/Customers/Http/Controllers/CustomerController.php`
   - Area: import block (after line 8, `use App\Models\User;`). Class calls `Tenant::find($tenantId)` at **line 940** (`sendPasswordResetEmail`); `Tenant` not imported → fatal 500. Route `POST /platform/merchant/customers/{customerId}/send-password-reset` fully broken.
   - Change: add `use App\Domains\Tenancy\Models\Tenant;` to the `use` block.
   - Why unambiguous: same root cause and same fix as #1; namespace verified against `DriverFlagController.php:7`. Copy/paste-without-import miss.

---

## Guarded Fixes — routeit app

> Sentence-case fixes apply only to user-facing display labels (not code identifiers, enum keys, or printable-document bodies opted out via `data-no-sentence-case`). Each is a single, mechanical edit.

1. **Sentence-case: "Disable 2fa" → "Disable 2FA".**
   - File: `views/dashboard/profile/dialogs/Disable2faModal.tsx`
   - Area: line ~23, the user-facing label string `"Disable 2fa"`.
   - Change: render `"Disable 2FA"` (acronym uppercased).
   - Why unambiguous: "2FA" is an acronym; "2fa" is a casing typo in a visible label.

2. **Sentence-case / acronym: "otp" → "OTP" (Authentication tab).**
   - File: `views/dashboard/settings/AuthenticationTab.tsx`
   - Area: line ~101, user-facing label string `"otp"`.
   - Change: `"OTP"`.
   - Why unambiguous: visible acronym label; lowercase is a typo.

3. **Sentence-case / acronym: "otp" → "OTP" (Integrations tab).**
   - File: `views/dashboard/settings/IntegrationsTab.tsx`
   - Area: line ~380, user-facing label string `"otp"`.
   - Change: `"OTP"`.
   - Why unambiguous: same as #2, different file/line.

4. **Sentence-case / acronym: "Escalation sla" → "Escalation SLA".**
   - File: `views/dashboard/settings/SupportTab.tsx`
   - Area: line ~498, label `'Escalation sla'`.
   - Change: `'Escalation SLA'`.
   - Why unambiguous: "SLA" is an acronym in a visible label.

5. **Sentence-case: "2-Step" → "2-step".**
   - File: `views/dashboard/settings/SecurityTab.tsx`
   - Area: line ~95, label `"2-Step"`.
   - Change: `"2-step"`.
   - Why unambiguous: sentence-case violation on a non-acronym user-facing label.

6. **Sentence-case: hour labels "1 Hour".."24 Hours" → lowercase "hour(s)".**
   - File: `views/dashboard/settings/SecurityTab.tsx`
   - Area: lines ~262-265, option labels `"1 Hour" … "24 Hours"`.
   - Change: lowercase the unit word → `"1 hour" … "24 hours"` (keep leading numerals; only "Hour(s)" → "hour(s)").
   - Why unambiguous: sentence-case of a unit word in display labels; no logic/enum value involved.

7. **Sentence-case: "Place Order" → "Place order".**
   - File: `views/dashboard/customers/filters/BulkActionsBar.tsx`
   - Area: line ~118, button label `"Place Order"`.
   - Change: `"Place order"`.
   - Why unambiguous: Title-Case CTA label → sentence case; visible text only.

8. **Sentence-case: "Send Email" → "Send email".**
   - File: `views/dashboard/customers/filters/BulkActionsBar.tsx`
   - Area: line ~127, button label `"Send Email"`.
   - Change: `"Send email"`.
   - Why unambiguous: same as #7, different line.

9. **Sentence-case: scanner timeline labels "Picked Up"/"In Transit" → "Picked up"/"In transit".**
   - File: `views/dashboard/scanner/.../types.ts`
   - Area: lines ~150-151, `TIMELINE_STEPS` values `"Picked Up"` and `"In Transit"`.
   - Change: `"Picked up"` and `"In transit"`.
   - Why unambiguous: the parallel `STATUS_LABELS` (`:120-127`) in the SAME file already uses correct sentence case — a self-inconsistent Title-Case display label. The Invoice/ShippingLabel printable bodies are correctly `data-no-sentence-case` and are NOT touched.

> **Excluded "near-fixes" (escalated to Needs Your Call, not auto-applied):** the customer-status badge `toUpperCase()` "NEW"/"REGULAR" drift, the order status-vocabulary drift ("In transit" vs "On the way"), and the auth password-requirement label sets are inconsistency-of-meaning across surfaces requiring a canonical-wording decision, not single mechanical typos. The "duplicated component should call an existing shared one" guarded category was reviewed: every candidate (hand-rolled `ConfirmDialog`/`EmptyState`/`ToggleSwitch`/`PasswordField`/`DataTable` replacements, the duplicate 2FA modals, duplicate `Lightbox`/`Toast`/`PodPhotoBlock`/`AddressRow`) carries divergent props, validation, or persistence per the app audit, so swapping is NOT a safe drop-in — escalated rather than auto-applied.

---

## Needs Your Call

Grouped by repo. Severity in brackets. Auto-fixing any of these risks shipping wrong behavior to main.

### routeit-api

**Security / authorization**
- **[HIGH]** Wallet `topUp` mints balance from a client-supplied amount with no payment capture. Decision: how to gate/authorize the charge.
- **[HIGH]** Conversations: public routes unthrottled **and** `ConversationController@show` customer-branch IDOR (any same-tenant order's chat). Decision: throttle policy + customer ownership scoping.
- **[HIGH]** Notifications: `resolveRecipientTenant` accepts tenant via `X-Tenant-Domain`/single-membership without token-belongs-to-tenant check → cross-tenant read. Decision: adopt Support's `tokenBelongsToTenant`.
- **[HIGH]** Platform `ProgressReportController@upsert`/`destroy` fully public (anonymous write/delete; `updated_by` spoofable). Decision: auth model for the board.
- **[HIGH]** Orders `/track/{token}` group unthrottled — brute-forceable 6-digit delivery OTP. Decision: throttle limits per public tracking action.
- **[MEDIUM]** `OtpService::verify` no per-code lockout; tenant + platform `2fa/challenge` carry no throttle. Decision: lockout/throttle policy.
- **[MEDIUM]** `MerchantSsoService` 30-day reusable non-rotating bearers (no revoke on consume). Decision: rotation policy.
- **[MEDIUM]** Notifications: merchant device tokens register with `actor_id = null` → merchant push undeliverable. Decision: how to address merchant push.
- **[MEDIUM]** `MobileAppController@featureFlags` / `ShortLinkController@resolve` leak `tenant_id` from unauthenticated `X-Tenant-Domain`. Decision: expose tenant id publicly or not.
- **[MEDIUM]** `ResolvesAuthorizedTenant::resolveAuthorizedTenantId()` platform branch trusts request `tenant_id` without ownership check. Decision: harden the id-only path.

**Super Admin isolation**
- **[NOTE]** API audit confirms Super-Admin isolation is currently sound. No backend change unless the app-side AdminPayouts wiring decision forces a new admin-scoped contract.

**Business logic (ambiguous correct behavior)**
- **[HIGH]** RBAC drift: `TenantRoles::PERMISSIONS`/`can()` stale vs `TenantRoleSeeder` (spatie); MANAGER/STAFF missing from `isStaff()`. Decision: regenerate vs delete the constant map.
- **[HIGH]** `TeamService::acceptInvitation()`/`restoreMember()` have no consumer — invitation acceptance unreachable. Decision: entry point elsewhere, or dead feature half?
- **[HIGH]** Labels `syncLabelsFromOrders` ignores soft-deletes (re-creates trashed labels, burns numbers); `nextLabelNumber` lacks `withTrashed()`. Invoices is the reference. Decision: align Labels to Invoices (touches numbering/audit).
- **[MEDIUM]** Three divergent refund rule sets (merchant/customer/public). Decision: one canonical policy.
- **[MEDIUM]** `OrderController@updateStatus`/`DriverOrderService` have no state machine (any status from any state; driverless "assigned"; cancel doesn't revoke broadcast offers). Decision: define transition graph.
- **[MEDIUM]** `CustomerService::recordOrder` upgrades `new → regular` at `>= 1` order ("new" tier unreachable). Decision: intended threshold.
- **[MEDIUM]** Two coexisting driver earnings models (70/20/10 vs 80% flat); `delivered_at` vs `delivery_time` split; contradictory no-review rating default (5.0 vs 0.0). Decision: canonical earnings + rating model.
- **[MEDIUM]** `DriverEarningsService::markRequestPaid` not idempotent under concurrency (no lock) → possible double payout. Decision: locking strategy (money path).
- **[MEDIUM]** Inventory `StockController@adjust` accepts `sold`/`transferred` types directly (audit-trail spoof). Decision: restrict the type allow-list.
- **[MEDIUM]** Support: `TenantSupportTicketController@resolveContext` allows only customer/driver but route grants tenant_merchant → 403 on all four endpoints. Decision: align route actor-list vs controller check.
- **[MEDIUM]** Calls: no state-machine guard on `accept`/`decline` (re-stamp `answered_at` on terminal call). Decision: terminal-state guard.
- **[MEDIUM]** Analytics `DateRange::previous()` spurious `startOfDay()` skews period-over-period deltas; SLA populations don't complement. Decision: correct windowing/denominator.
- **[MEDIUM]** Dispatch distance mislabel ("mi" on km values); `RouteOptimizationService` `PHP_FLOAT_MAX - 1` sentinel bug. Decision: confirm unit + sentinel (affects emitted distances).
- **[MEDIUM]** `CustomerOrderController@driverPosition` reads non-existent `default_latitude/longitude` (always-null fallback). Decision: correct column or remove.

**Dependency / dead-code / mock-vs-real**
- **[MEDIUM]** Wallet `recordOrderPayment`/`issueRefund` have zero callers → percent promo codes effectively non-functional. Decision: wire vs remove (possible hidden/cross-repo consumer).
- **[MEDIUM]** Multiple "no consumer" items (`TeamService::acceptInvitation`, `WalletService` methods, `MerchantReview` model, `OrderTrackingTokenService` helpers, `DriverService::getOwnDriverRecord`, `Product::activeVariants`, etc.). Decision: confirm before deleting.
- **[NOTE]** `$guarded = []` on every model — latent mass-assignment risk. Decision: whether to tighten.
- **[NOTE]** Systemic: pagination placement split; tenant-resolution duplicated 5-6× instead of `ResolvesAuthorizedTenant`; role auth split between `TenantRoles` and hardcoded strings; no shared response/serializer helper. Cross-cutting refactors — decide scope.

### routeit app

**Super Admin isolation**
- **[HIGH]** `AdminPayoutsView.tsx` drives Super Admin payouts through tenant-scoped services (inject `tenant_id`+`X-Tenant-Domain`); platform_admin has no tenant → undefined scoping; header says "across all merchants" but endpoints are merchant-scoped. Decision: admin-scoped endpoint / explicit cross-merchant contract (backend + frontend).
- **[HIGH]** Same view imports tenant-scoped `fetchDrivers` → degrades to IDs for platform_admin. Decision: admin-scoped driver lookup.

**Security / mock-vs-real data (decisions, not typos)**
- **[HIGH]** Profile 2FA is a non-functional placeholder (QR is `Math.random()`, verify only checks length≥6, static backup codes shown as real; disable requires nothing). Decision: wire to real `/auth/2fa/*` + guard disable. (Distinct from the Guarded label fix.)
- **[HIGH]** Mock/fake data presented as real across many surfaces (header search, support contact/AI-reply/event-logs, home sparklines/badges, analytics zone/fleet/store filters, payments refund/invoices-always-paid/spending-breakdown, profile sessions, admin map providers, seeded "QuickDeliver Co." brand in localStorage, customer header search). Decision per surface: wire real vs remove.
- **[HIGH]** Profile renders `dummySessions` to real users (fabricated security info). Decision: real sessions or remove.

**Business-logic / wiring (ambiguous)**
- **[HIGH]** Orders cancel reason silently dropped in OrdersView flow (kept local; status update omits `cancel_reason`; `apiOrderToDummy.ts:191` hardcodes null) while `OrderDetailPage` sends it. Decision: canonical path + restore field (ties to API cancel param-name drift).
- **[HIGH]** `DriverPayoutsView.tsx:126` "Approve & pay" on a Pending row calls `confirm-paid`, skipping Pending→approve→Processing→paid (Admin view gates correctly). Decision: enforce state machine.
- **[HIGH]** Payments: refund submit calls no API (optimistic only); invoice Pay/Send/Delete visual-only; `adaptApiInvoice` hardcodes `status:'paid'`. Decision: wire persistence vs hide.
- **[HIGH]** Analytics export: "Excel (xlsx)"/"PDF" all call `downloadCsv` (renamed extension; won't open). Decision: real exporters vs honest labels.
- **[HIGH]** Support: forward ticket no-op; private notes discarded (API supports `internal`); "Generate AI reply" canned. Decision: wire vs remove.
- **[MEDIUM]** UI state-machine gaps (`RefundManagementPanel` any-status→any-status). Decision: align to backend rules once defined.
- **[MEDIUM]** Numerous swallowed-error / missing-catch handlers (drivers VehicleCard, customers detail/edit, analytics, customer addresses, driver dashboard). Decision: error-handling policy.

**Inconsistency-of-meaning across surfaces (need canonical wording/behavior, NOT a mechanical typo)**
- **[MEDIUM]** Status-vocabulary drift: "In transit" vs "On the way" vs "Out for delivery"; cancelled→"Failed" in deliveries; badge `toUpperCase()` "NEW"/"REGULAR" vs "New/Regular". Decision: canonical labels in `services/orderStatus.ts`, then converge.
- **[MEDIUM]** Auth password-requirement labels: three different sets across `PasswordStrength`/`OtpStep`/`ResetPasswordView`; reset view reimplements the input. Decision: canonical copy + reuse shared component.
- **[MEDIUM]** Shared-component non-reuse (~9 hand-rolled confirms; hand-rolled tables/loaders/toggles/avatars/password fields; three parallel 2FA modals; duplicate `Lightbox`/`Toast`/`PodPhotoBlock`/`AddressRow`). Each carries divergent props/validation/persistence → swap is behavioral. Decision: per-component migration.
- **[MEDIUM]** Settings `LocationsTab` success allow-list (`'Location added./updated./deleted.'`) mismatches handler messages (`'created./cloned./removed.'`) → successes render as errors; location delete has no confirmation. Decision: align messages + add confirm (behavioral).

**Dead-code (removal could hide consumers — confirm first)**
- **[MEDIUM]** Large dead/duplicate subtrees: ~1,300 lines unreachable auth views (`AuthView`, `TenantAuthView`, legacy tenant login/register/welcome); `DriverDetailModal`+`dialogs/driverDetail/` (~12 files); `CustomerDetailModal`+`dialogs/customerDetail/` (13 files); four `home/dialogs/*` modals; orphaned scanner scan-flow subtree; driver `earnings/data.ts` (316 lines); customer `CustomerLayout.tsx`; various unused cards/exports. Decision: confirm no router/lazy/cross-repo consumer before deletion.

**Landing page**
- **[NOTE]** `views/landing/**` was excluded from the audit per instructions and is **off-limits** for any auto-fix. `TrackOrderView` (landing) handles 429 differently from `PublicTrackView` — awareness only; do not touch landing.

---

*Planning artifact only. No source files were modified in producing this plan.*
