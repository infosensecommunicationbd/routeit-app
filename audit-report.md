# routeit app — read-only audit report

Scope: `views/admin`, `views/auth`, `views/dashboard`, `views/tenant/customer`, `views/tenant/driver`, `views/tracking`, `services/`, `components/common`, `utils/`, `data/`. Excluded: `views/landing`, `components/landing`.

Method: module-by-module sweep (grep + read verification), five parallel audit passes, plus `npx tsc --noEmit` (result: **exit 0, no type errors**). Every finding below was confirmed by reading the actual source lines; false positives were discarded.

## Summary

- **Type check:** clean (`tsc --noEmit` exit 0, zero errors).
- **Total findings:** 15 (1 high, 3 medium, 11 low).
- **SAFE-guarded fixes:** 9.
- **NEEDS-YOUR-CALL:** 6.
- Happy-path flows traced end to end (login, password reset, public tracking, customer create-order, driver delivery) — **all wired correctly, no breaks** except the login lockout-countdown bug below. Customer create-order invariant grep **PASSES** (only the two allowed display sites).

---

## views/auth

### `views/auth/hooks/authHooks.ts:5-9` — HIGH — bug — SAFE-FIX
`useLockoutCountdown`'s `useEffect` reads `lockoutSeconds` but declares an empty dependency array `[]`. Lockout is set *after* mount (on a failed login → `setLockoutSeconds(retryAfter)`), so the effect never re-runs and the interval is never created — the countdown stays frozen and the "try again in N seconds" disable never releases. The sibling `useOtpCountdown` (line 33) correctly uses `[otpCountdown]`.
Fix: change the deps on line 9 from `[]` to `[lockoutSeconds]`.

Happy-path traces (login, password-reset OTP/SMS/link) otherwise verified sound — imports resolve, service signatures match, error branches handled.

---

## views/tracking + services/publicTracking.ts

Public tracking flow verified end to end (`TrackOrderView` → `lookupTrackingToken` → `PublicTrackView` → `fetchPublicTracking` + polling; 410/429/invalid-token handled). No breaks.

### `services/publicTracking.ts:207-212` — LOW — dead-code — SAFE-FIX (or wire up)
`reportPublicIssue()` exported with zero consumers; docs confirm it is not wired into the view.

### `services/publicTracking.ts:214-216` — LOW — dead-code — SAFE-FIX (or wire up)
`verifyPublicDeliveryOtp()` exported with zero consumers; the public view shows only an informational OTP banner and never submits.

Note: swallowed errors in `PublicTrackView` poll/refresh/receipt handlers are intentional (explanatory comments, keep-last-good fallback) — not defects.

---

## views/admin (+ super-admin isolation)

### `views/admin/AdminPayoutsView.tsx:12,229-242` — MEDIUM — wiring/isolation — NEEDS-CALL
Super-admin payouts view imports and calls `fetchDrivers` from the **tenant-scoped** `services/drivers.ts`, which derives `tenant_id` from `getSessionInfo()` and hits the merchant driver endpoint with the current (admin) token. In a `platform_admin` session there is no tenant, so this is a genuine cross-scope call from the admin surface. It fails soft (`.catch` with a `driver_name` fallback), so it does not crash. Whether admin should read the full driver roster via a dedicated platform endpoint is an authz decision.

### `services/driverApp.ts:606` — LOW — dead-code — NEEDS-CALL
`completeDriverStop(...)` exported with zero consumers (verified repo-wide). Possibly a not-yet-wired multi-stop feature — removal is a judgment call.

### `views/admin/AdminDeliveryPricingView.tsx:2-3` — informational — wiring — NEEDS-CALL (likely no action)
Reuses the merchant `DeliveryTab` component but injects platform-level service functions (documented, non-tenant-scoped). No auth leak; noted for completeness.

Admin sentence-case, RequiredMark, error-handling, imports: **clean** (brand renders as "Routeit"; no `Sign In`/`Two-Factor`/`Ceo`/`Api` violations).

---

## views/dashboard (merchant)

Dashboard UI text is in very good shape: **zero sentence-case findings, zero RequiredMark findings** (the one `text-destructive` overlay `*` in the order wizard's custom-item field is the documented known-OK deviation).

### `views/dashboard/drivers/detail/badges.tsx:4-16` — MEDIUM — inconsistency — NEEDS-CALL
`DeliveryStatusBadge` hand-rolls a local `status → color` map and derives wording via `status.replace('_',' ')`, so `in_transit` renders as "in transit" instead of the canonical **"On the way"** from `services/orderStatus.ts` (`ORDER_STATUS_LABELS`). Same backend status reads differently here than elsewhere — the exact drift `orderStatus.ts` exists to prevent. Rendered in `drivers/detail/tabs/DeliveriesTab.tsx:43`. NEEDS-CALL because the corrected wording/tone (delivered/cancelled/failed) is user-visible and should be owner-confirmed.

### `views/dashboard/driver-payouts/components/helpers.tsx:10-11` — LOW — inconsistency — SAFE-FIX
`money(cents, currency)` reinvents `new Intl.NumberFormat('en-US', { style:'currency', currency })` instead of using `utils/money.ts`. `formatCentsAsCurrency(cents, currency)` is a behavior-equivalent cents-based match (same `en-US` locale, same signature). Swap to it.

### `views/dashboard/scanner/components/BarcodeUtils.tsx:59` — LOW — bug — SAFE-FIX
Empty `.catch(() => {})` on `QRCode.toCanvas(...)` swallows render errors silently (no fallback, no log).

### `views/dashboard/scanner/components/shippingLabel/components/LabelPreview.tsx:24` — LOW — bug — SAFE-FIX
Same empty `.catch(() => {})` on QR rendering. (`data-no-sentence-case` opt-out does not excuse a swallowed error.)

No dead exports confirmed in dashboard. Hand-rolled empty-state `<p>` blocks and thin `formatCurrency = formatUsd` re-exports are convention-compliant and not flagged (EmptyState migration is forward-only per docs/DEVELOPMENT_RULES.md).

---

## views/tenant/customer

Customer create-order flow verified end to end. **Invarian
---

## App ↔ API contract diff (this run)

Method: extracted ~330 app path literals from `services/*.ts` and reconciled against 446 backend endpoints from `app/Domains/*/Routes/api.php`. 274/276 real app calls resolve.

- **`services/auth.ts:1047,1057,1067,1077` — high — bug/wiring (NEEDS-YOUR-CALL).** When `context === 'platform'`, `ContactInfoSection` (reached from `views/dashboard/profile/ProfileView.tsx:476` on the platform/non-tenant domain) calls `POST /platform/auth/email-change/send-code`, `/email-change/verify`, `/phone-change/send-code`, `/phone-change/verify`. The backend registers these only under the tenant `auth/` prefix (`Identity/Routes/api.php:59-62`), NOT under `platform/auth` — so a platform admin changing their own email/phone hits 404. Not a typo; it's a missing backend feature. Fix (owner's call): either add the 4 routes to the `platform/auth` authenticated group wired to `PlatformAuthController` (only if the handler methods exist), or gate the UI so `context='platform'` doesn't expose these actions. The sibling `platform/auth/2fa/*` calls are fine.
- Direction 2 (backend endpoints with no app consumer): no orphaned shipped merchant/customer web feature found; unmatched set is driver/public/webhook surfaces plus false-negatives from variable-built paths.

## Guarded fixes applied this run

- `data/mockDashboardData.ts` — sentence-case: driver names `alex/maria/david` → `Alex/Maria/David` (proper nouns); package descriptions Title Case → sentence case (10 strings); `03:20 utc` → `03:20 UTC` (acronym).
- `views/dashboard/driver-payouts/components/helpers.tsx` — dedup: local `money()` now delegates to `formatCentsAsCurrency` from `utils/money.ts` (byte-identical; single source of currency formatting per docs/DEVELOPMENT_RULES.md). Consumers unchanged.

Verification: `tsc --noEmit` clean (0 errors) after fixes.

## Deferred to "Needs your call" (not auto-fixed)

- `views/auth/hooks/authHooks.ts:9` — HIGH bug — `useLockoutCountdown` effect deps `[]` omit `lockoutSeconds`, so the login-lockout countdown never ticks. One-line fix (`[lockoutSeconds]`), but it alters login **throttling** behavior — held back per the no-auto-fix-on-throttling rule.
- Empty `.catch(() => {})` on QR render (`scanner/components/BarcodeUtils.tsx:59`, `shippingLabel/components/LabelPreview.tsx:24`) — swallowed errors; error-handling strategy decision.
- Dead exports (`utils/regional.ts:91 cityFromIana`, `utils/routeGradient.ts:69 lerpColor`, `services/publicTracking.ts reportPublicIssue/verifyPublicDeliveryOtp`, `services/driverApp.ts:606 completeDriverStop`) — dead-code removal held per rules.
- `views/admin/AdminPayoutsView.tsx` — super-admin view calls tenant-scoped `fetchDrivers`; isolation-boundary decision.
- `views/dashboard/drivers/detail/badges.tsx` — local status wording vs canonical `services/orderStatus.ts`; owner sign-off on user-facing wording.
- Ad-hoc `$${x.toFixed(2)}` currency formatting across customer/driver views — forward-only migration, not a bulk rewrite.
