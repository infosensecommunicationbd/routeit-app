# Mobile API surface

> Last updated: May 18, 2026

Comprehensive reference for the HTTP endpoints the native customer and driver apps consume. Merchant and admin endpoints are listed for completeness but are not part of the v1 mobile scope (web-only).

This document is descriptive, not normative — for the canonical request/response types refer to the matching frontend service file under [services/](../../services/), and for backend implementation refer to the controller named in each section.

---

## 1. Overview

### Base URL

- `VITE_ROUTEIT_API_BASE_URL` on the frontend, `APP_URL/api` on the backend.
- Default development value: `http://routeit-api.test/api`.

### Common headers

| Header | When | Notes |
|---|---|---|
| `Accept: application/json` | Always | Forces JSON over the Laravel HTML error pages. |
| `Authorization: Bearer <sanctum-token>` | Authenticated routes | Long-lived Sanctum personal access token. |
| `X-Tenant-Domain: <tenant-host>` | Any `tenant`-middleware route | Tenant subdomain (e.g. `demo.routeit.live`). Resolved server-side by `ResolveTenant`. |
| `Content-Type: application/json` | Any JSON request body | Multipart uploads use `multipart/form-data` instead. |

### Response envelope

Every JSON response uses the same shape:

```json
{
  "success": true,
  "message": "Human-readable label",
  "data": { ... },
  "meta": { "current_page": 1, "last_page": 4, "per_page": 25, "total": 87 }
}
```

`meta` is only present on paginated list endpoints (Laravel resource collection shape). `data` may be an object, an array, or `{}` (empty object literal) for "no payload" responses.

### Error envelope

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "phone": ["The phone field is required."]
  }
}
```

`errors` is only present on 422 validation responses. 401 / 403 / 404 / 409 / 422 / 500 are the response codes the apps should handle.

### Auth scopes

Every authenticated endpoint runs through Sanctum's `auth:sanctum` middleware. Token actor type is inferred from the user's tenant binding at request time — there is no separate `customer-token` vs `driver-token` scope. Routes under `tenant`-middleware additionally require `X-Tenant-Domain` (the public mobile + public-tracking routes do not).

---

## 2. Auth (Identity domain)

Routes live in [`Identity/Routes/api.php`](../../../routeit-api/app/Domains/Identity/Routes/api.php). Controller: `AuthController`, `OtpController`, `PlatformAuthController`, `PlatformAdminController`, `TenantSmsPasswordResetController`. Frontend service: [`services/auth.ts`](../../services/auth.ts).

### Public — tenant

| Method | Path | Throttle | Body | Notes |
|---|---|---|---|---|
| GET | `/auth/tenant-config` | — | — | Returns the tenant's allow_phone_login + OTP provider config, `customer_phone_required` (customers must give a phone number at sign-up; drivers always do — the register screen then shows email AND phone with no Email/Phone choice), and `country_phone_code` (dial-code digits, no `+`) for pinning phone fields. |
| POST | `/auth/register` | 10/min | `{ name, email, password, phone?, ... }` | Creates a customer; emits OTP if phone provided. |
| POST | `/auth/login` | 10/min | `{ email_or_phone, password }` | Returns `{ token, user, requires_2fa? }`. |
| POST | `/auth/merchant/login` | 10/min | `{ email, password }` | Merchant pin on tenant subdomain. |
| POST | `/auth/forgot-password` | 10/min | `{ email_or_phone }` | Channel determined by tenant config. |
| POST | `/auth/reset-password` | 10/min | `{ token, password, password_confirmation }` | |
| POST | `/auth/otp/send` | 5/min | `{ phone }` | |
| POST | `/auth/otp/verify` | 5/min | `{ phone, code }` | Returns `{ verified: true }`. |
| POST | `/auth/verify-email` | — | `{ token }` | |
| POST | `/auth/resend-verification-public` | — | `{ email }` | |
| POST | `/auth/sso/exchange` | — | `{ provider, code }` | OAuth provider exchange. |
| POST | `/auth/sso/revoke` | — | `{ provider }` | |
| POST | `/auth/tenant/forgot-password/sms` | 5/min | `{ phone }` | SMS-only reset flow — first-class on mobile because phone is the primary identifier on the driver app. Always returns the same opaque message regardless of phone existence to deter enumeration. |
| POST | `/auth/tenant/forgot-password/sms/verify` | 5/min | `{ phone, code, password, password_confirmation }` | Reuses `OtpService` + revokes every Sanctum token on the underlying user on success. `ActivityLog` audit row written. |

### Authenticated — tenant (Sanctum + `tenant` middleware)

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/logout` | — | Revokes the current token. |
| GET | `/auth/me` | — | Returns the actor + tenant binding. |
| PUT | `/auth/password` | `{ current_password, new_password, new_password_confirmation }` | |
| PUT | `/auth/profile` | partial actor fields | Writes `ActivityLog` (`profile.updated`). |
| POST | `/auth/resend-verification` | — | |
| GET | `/auth/sessions` | — | List of active Sanctum tokens (current device flagged). |
| DELETE | `/auth/sessions` | — | Revoke all sessions for this user. |
| DELETE | `/auth/sessions/{tokenId}` | — | Revoke a specific session. |
| DELETE | `/auth/account` | `{ password, confirmation: "DELETE" }` | Store-compliant self-service deletion: verifies the password AND the typed word, then purges the person's data everywhere (customer/driver profile tombstoned + soft-deleted, addresses, payment methods, documents, bank accounts, GPS history, push tokens, login devices, notifications, all sessions). Order history stays with the store, de-identified. 422 with `errors.password` / `errors.confirmation`; workspace owners are refused (delete the workspace from the merchant console instead). |
| GET | `/auth/2fa/status` | — | |
| POST | `/auth/2fa/setup` | — | Returns provisioning URI + recovery codes. |
| POST | `/auth/2fa/confirm` | `{ code }` | Activates TOTP. |
| POST | `/auth/2fa/disable` | `{ password, code }` | |
| POST | `/auth/2fa/challenge` | `{ code }` | Accepts the short-lived `2fa-pending:*` token returned by login when 2FA is enabled. |

### Activity log

| Method | Path | Notes |
|---|---|---|
| GET | `/platform/profile/activity-log` | Own event stream — logins, profile updates, status changes. Always scoped to `$request->user()` server-side. |

### Device tokens (Notifications domain)

Routes live in [`Notifications/Routes/api.php`](../../../routeit-api/app/Domains/Notifications/Routes/api.php). Controller: `DeviceTokenController`.

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/device-token` | `{ platform: 'ios'\|'android', fcm_token, device_id, app_version?, locale? }` | `updateOrCreate` on `(user_id, device_id)`. Resolves actor (driver / customer / merchant) from tenant binding. Idempotent — call on every app foreground. |
| DELETE | `/auth/device-token` | `{ device_id }` | Logout / uninstall. |
| GET | `/auth/device-tokens` | — | All registered devices for the current user. |

---

## 3. Customer endpoints

Frontend: [`services/orders.ts`](../../services/orders.ts), [`services/wallet.ts`](../../services/wallet.ts), [`services/addresses.ts`](../../services/addresses.ts), [`services/notifications.ts`](../../services/notifications.ts), [`services/support.ts`](../../services/support.ts).

### Orders

Routes in [`Orders/Routes/api.php`](../../../routeit-api/app/Domains/Orders/Routes/api.php). Controller: `CustomerOrderController`.

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/customer/orders` | — | Paginated. Filter / status / search query params. |
| POST | `/customer/orders` | order payload | Multi-stop supported (`stops[]` up to 10). Server force-stamps identity from token. Auto-dispatch runs on success. |
| GET | `/customer/orders/{id}` | — | Full order; see `formatPublicOrder()`. Includes `fee_components` (base / distance / weight / tip) and `tip_cents`. |
| GET | `/customer/orders/{id}/map-data` | — | Compact payload for `DeliveryMap` (`viewerRole=customer`). |
| GET | `/customer/orders/{id}/driver-position` | — | Single point. Polled by the live-tracking view. |
| PATCH | `/customer/orders/{id}/cancel` | `{ reason? }` | Only allowed while `status in (pending, assigned)`. |
| PATCH | `/customer/orders/{id}/tip` | `{ amount_cents }` | Cap $500 / 50000 cents. 7-day window post-delivered. Single-tip rule: a second non-zero write returns 422. `amount_cents=0` clears the tip. Mirrors into `driver_earnings.breakdown.tip` + fires driver in-app + push notification. |
| POST | `/customer/orders/{id}/refund-request` | `{ reason: 'wrong_item'\|'damaged'\|'missing_item'\|'late_delivery'\|'quality_issue'\|'other', notes?, amount_cents? }` | Only on `delivered`/`cancelled`/`failed`. 409 when an in-flight refund already exists for this order. Flags row `requested_by_customer=true`. |
| POST | `/customer/orders/{id}/review` | `{ rating: 1-5, comment? }` | Delivery review; routes through `DeliveryReviewController`. |
| POST | `/customer/delivery-quote` | `{ delivery_type?, distance_km?, postcode?, when? }` | Storefront pricing preview. |

### Addresses

Routes in [`Identity/Routes/api.php`](../../../routeit-api/app/Domains/Identity/Routes/api.php) (delegates to `Customers/AddressController`).

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/auth/addresses` | — | |
| POST | `/auth/addresses` | address fields | |
| PATCH | `/auth/addresses/{id}` | partial | |
| DELETE | `/auth/addresses/{id}` | — | |
| POST | `/auth/addresses/{id}/set-default` | — | |

### Wallet + payment methods

Routes in [`Wallet/Routes/api.php`](../../../routeit-api/app/Domains/Wallet/Routes/api.php). Controllers: `CustomerWalletController`, `CustomerPaymentMethodController`.

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/customer/wallet` | — | Returns `{ wallet }` (state + transactions). |
| POST | `/customer/wallet/top-up` | `{ amount, payment_method_id? }` | Major units on the wire. |
| POST | `/customer/wallet/redeem-promo` | `{ code }` | Returns `{ wallet, transaction, promo, credited_cents }`. |
| GET | `/customer/payment-methods` | — | Saved cards. |
| POST | `/customer/payment-methods` | `{ brand, last4, exp_month, exp_year, holder_name, is_default? }` | |
| DELETE | `/customer/payment-methods/{id}` | — | |
| POST | `/customer/payment-methods/{id}/set-default` | — | |

### Notifications

Routes in [`Notifications/Routes/api.php`](../../../routeit-api/app/Domains/Notifications/Routes/api.php). Same routes serve every actor.

| Method | Path | Notes |
|---|---|---|
| GET | `/notifications` | Newest first. `limit` (default 50, max 200) and an optional `before_id` cursor for the next, older page. Returns `notifications`, `unread_count` (over all of the person's notifications, not the page), `total`, `has_more`, `next_before_id`. |
| POST | `/notifications/{id}/mark-read` | |
| POST | `/notifications/mark-all-read` | |

Customer notification preferences (push / email / SMS / WhatsApp toggles) live under the Customers domain:

| Method | Path | Notes |
|---|---|---|
| GET | `/customer/notification-preferences` | |
| PUT | `/customer/notification-preferences` | Idempotent — full replace. |
| POST | `/customer/avatar` | Multipart. |
| DELETE | `/customer/avatar` | |

### Support tickets

Routes in [`Support/Routes/api.php`](../../../routeit-api/app/Domains/Support/Routes/api.php). Controller: `TenantSupportTicketController` (shared customer + driver).

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/auth/support-tickets` | — | Own tickets only. |
| POST | `/auth/support-tickets` | `{ subject, message, category?, priority?, order_id? }` | |
| GET | `/auth/support-tickets/{id}` | — | Includes message thread. |
| POST | `/auth/support-tickets/{id}/reply` | `{ message, attachments? }` | |

### Public tracking + reviews

Routes in [`Orders/Routes/api.php`](../../../routeit-api/app/Domains/Orders/Routes/api.php). Controller: `PublicTrackingController`. No `auth:sanctum` — the signed token *is* the capability. Service: [`services/publicTracking.ts`](../../services/publicTracking.ts).

| Method | Path | Throttle | Notes |
|---|---|---|---|
| GET | `/track/{token}` | — | Order + driver + brand bundle. Rotates / expires 7 days after delivery. |
| GET | `/track/{token}/driver-position` | — | Single point. |
| GET | `/track/{token}/receipt` | — | Printable receipt payload. |
| POST | `/track/{token}/verify-otp` | — | Customer arrival OTP. |
| POST | `/track/{token}/rate-driver` | — | `{ rating, comment? }`. |
| POST | `/track/{token}/rate-merchant` | — | `{ rating, comment? }`. |
| POST | `/track/{token}/request-refund` | — | Anonymous refund. |
| POST | `/track/{token}/report-issue` | — | |
| POST | `/track/lookup` | 10/min/IP | `{ order_number, contact }` → `{ tracking_token }`. |

### Conversations (in-app messaging)

Routes in [`Conversations/Routes/api.php`](../../../routeit-api/app/Domains/Conversations/Routes/api.php).

| Method | Path | Notes |
|---|---|---|
| GET | `/conversations` | List. |
| GET | `/conversations/{orderId}` | Single thread; also available at `/public/conversations/{orderId}` via tracking token. |
| POST | `/conversations/{orderId}/messages` | Send. |
| PATCH | `/conversations/{orderId}/messages/read` | |
| POST | `/calls/log` | Persist a call attempt (audio not transmitted server-side). |

---

## 4. Driver endpoints

Frontend: [`services/driverApp.ts`](../../services/driverApp.ts), [`services/driverLocationTracker.ts`](../../services/driverLocationTracker.ts), [`services/dispatch.ts`](../../services/dispatch.ts).

### Profile + preferences

Routes in [`Drivers/Routes/api.php`](../../../routeit-api/app/Domains/Drivers/Routes/api.php). Controller: `DriverAppController`.

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/driver/me` | — | Full profile. |
| PUT | `/driver/preferences` | partial | |
| PUT | `/driver/vehicle` | vehicle fields | |
| PUT | `/driver/emergency-contact` | contact fields | |
| PUT | `/driver/notifications` | notification toggles | Idempotent. |
| PUT | `/driver/availability` | `{ auto_accept, max_distance_km, working_hours_*, preferred_zones, ... }` | |
| POST | `/driver/avatar` | multipart | |
| DELETE | `/driver/avatar` | — | |

### Job offer flow (CRITICAL)

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/driver/active-offers` | — | Returns every order with `assignment_status='offered'` not yet expired. Polled on app foreground + after a push wake-up. |
| POST | `/driver/orders/{id}/accept` | — | Race-safe conditional UPDATE — 409 if expired, declined, or already claimed by another device. Transitions `pending → assigned`. |
| POST | `/driver/orders/{id}/decline` | `{ reason: 'too_far'\|'too_busy'\|'vehicle_unsuitable'\|'safety_concern'\|'other', notes? }` | Increments `drivers.declines_30d`, clears the assignment, re-runs `AutoDispatchService` for the next-nearest driver. |
| POST | `/driver/assignments/{id}/accept` | — | Legacy dispatch-level accept (Dispatch domain). |
| POST | `/driver/assignments/{id}/decline` | — | Legacy. |

Offers carry a `assignment_offer_expires_at` of `assignment_offered_at + 60s` (bumped from 30s). Scheduled command `offers:expire` runs every minute to revert lapsed offers and re-dispatch.

### Live delivery + POD

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/driver/orders` | — | Active + recent. |
| GET | `/driver/orders/{id}/map-data` | — | DeliveryMap payload (`viewerRole=driver`). |
| PATCH | `/driver/orders/{id}/status` | `{ status, notes? }` | Allowed transitions enforced server-side. |
| POST | `/driver/orders/{id}/stops/complete` | `{ stop_id }` | Multi-stop sequencing. |
| POST | `/driver/orders/{id}/otp/request` | — | Triggers customer arrival OTP. |
| POST | `/driver/orders/{id}/otp/verify` | `{ code }` | |
| POST | `/driver/orders/{id}/proof-of-delivery` | `{ photo_url, signature_data_url?, recipient_name?, notes? }` | |

### Background location tracking

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/driver/me/location` | `{ lat, lng, accuracy_m?, ... }` | Single live ping. |
| POST | `/driver/location` | same | Dispatch-domain alias. |
| POST | `/driver/location-batch` | `{ pings: [{ lat, lng, accuracy_m?, speed_mps?, heading_deg?, battery_percent?, recorded_at }] }` (max 100) | Bulk flush for offline-cached pings. Idempotent on `(driver_id, recorded_at)`. Snaps `drivers.current_*` forward-only. |
| GET | `/driver/route` | — | Server-optimized route for assigned orders. |

### Earnings + payouts

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/driver/earnings/summary` | `?range=7d\|30d\|90d` | Headline numbers + per-delivery breakdown. Replaced the local mock store in `views/tenant/driver/earnings/data.ts`. |
| GET | `/driver/payouts` | — | Paginated payout history. |
| GET | `/driver/payout-requests` | — | Driver-initiated cashout requests. |
| POST | `/driver/payout-requests` | `{ amount_cents, bank_account_id }` | |
| POST | `/driver/payout-requests/{id}/cancel` | — | While still `pending`. |

Per-delivery payouts derive from `fee_components` on the order — `driver_take_cents = (base + distance + weight + tip) × 80 / 100`. Surfaces in [`DriverDeliveryDetailPanel`](../../views/tenant/driver/deliveries/) as a collapsible breakdown.

### Bank accounts

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/driver/bank-accounts` | — | |
| POST | `/driver/bank-accounts` | bank fields | |
| PATCH | `/driver/bank-accounts/{id}` | partial | |
| POST | `/driver/bank-accounts/{id}/set-default` | — | |
| DELETE | `/driver/bank-accounts/{id}` | — | |

### Documents

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/driver/documents` | — | License / insurance / vehicle registration. |
| POST | `/driver/documents` | multipart | |
| DELETE | `/driver/documents/{id}` | — | |

### Reviews

| Method | Path | Notes |
|---|---|---|
| GET | `/driver/reviews` | Reviews left by customers on completed deliveries. |

---

## 5. Merchant endpoints

Out of v1 mobile scope — listed for completeness. Frontend: [`services/orders.ts`](../../services/orders.ts), [`services/drivers.ts`](../../services/drivers.ts), [`services/customers.ts`](../../services/customers.ts), [`services/analytics.ts`](../../services/analytics.ts), [`services/settings.ts`](../../services/settings.ts).

### Orders

| Method | Path |
|---|---|
| GET, POST | `/platform/merchant/orders` |
| POST | `/platform/merchant/orders/bulk` — all-or-nothing import; one in flight per tenant (409), max 5 successful imports/min/tenant (429) |
| GET | `/platform/merchant/orders/next-number` |
| POST | `/platform/merchant/orders/optimize-route` |
| GET, PATCH, DELETE | `/platform/merchant/orders/{id}` |
| GET | `/platform/merchant/orders/{id}/map-data` |
| PATCH | `/platform/merchant/orders/{id}/status` |
| POST | `/platform/merchant/orders/{id}/restore`, `/force` (and `/bulk-*` variants) |
| GET, POST | `/platform/merchant/orders/{id}/refunds` |
| PATCH | `/platform/merchant/orders/refunds/{id}` |
| GET | `/platform/merchant/refunds` (cross-order rollup) |

### Drivers

| Method | Path |
|---|---|
| GET, POST | `/platform/merchant/drivers` |
| POST | `/platform/merchant/drivers/import` |
| GET | `/platform/merchant/drivers/stats` |
| GET, PUT | `/platform/merchant/drivers/dispatch-settings` |
| GET | `/platform/merchant/drivers/documents` |
| GET, POST | `/platform/merchant/drivers/{id}/documents` |
| POST | `/platform/merchant/drivers/documents/{id}/review` |
| POST | `/platform/merchant/drivers/{id}/clear-flag`, `/suspend`, `/reinstate` |
| GET, PATCH, DELETE | `/platform/merchant/drivers/{id}` |
| GET | `/platform/merchant/drivers/{id}/activity`, `/earnings`, `/deliveries`, `/route-history` |
| PATCH | `/platform/merchant/drivers/{id}/status` |
| POST, DELETE | `/platform/merchant/drivers/{id}/avatar` |
| POST | `/platform/merchant/drivers/{id}/send-password-reset` |

### Customers

| Method | Path |
|---|---|
| GET, POST | `/platform/merchant/customers` |
| GET | `/platform/merchant/customers/stats` |
| POST | `/platform/merchant/customers/import` |
| GET, PATCH, DELETE | `/platform/merchant/customers/{id}` |
| GET | `/platform/merchant/customers/{id}/orders`, `/activity`, `/feedback` |
| POST | `/platform/merchant/customers/{id}/feedback` |
| PUT | `/platform/merchant/customers/{id}/notification-preferences` |
| GET, POST, DELETE | `/platform/merchant/customers/{id}/notes` |
| GET, POST, PATCH, DELETE | `/platform/merchant/customers/{id}/addresses` (and `/set-default`) |

### Dispatch + driver-positions

| Method | Path |
|---|---|
| POST | `/platform/merchant/dispatch/auto-assign/{id}` |
| GET | `/platform/merchant/dispatch/candidates/{id}` |
| GET | `/platform/merchant/dispatch/driver-positions` (delta polling via `?since=`) |

### Analytics

5-minute `Cache::remember` per `(tenant, endpoint, range)`. Honest-null rendering for metrics that have no real data yet.

| Method | Path |
|---|---|
| GET | `/platform/merchant/analytics/overview` (with deltas) |
| GET | `/platform/merchant/analytics/sla` |
| GET | `/platform/merchant/analytics/drivers` |
| GET | `/platform/merchant/analytics/dispatch` |
| GET | `/platform/merchant/analytics/refunds` |

### Settings + payment methods + team

| Method | Path |
|---|---|
| GET | `/platform/merchant/settings` |
| PUT, POST, DELETE | `/platform/merchant/profile`, `/locations` |
| GET, PUT | `/platform/merchant/auth-settings`, `/delivery-fees`, `/delivery-pricing`, `/otp-settings`, `/map-settings` |
| POST | `/platform/merchant/delivery-pricing/quote` |
| GET, PUT | `/platform/merchant/settings/notifications`, `/integrations`, `/support` — encrypted JSON secrets with masked-echo round-trip |
| GET, POST, DELETE | `/platform/merchant/team`, `/team/invitations`, `/team/members/{id}` |
| GET, POST, PATCH, DELETE | `/platform/merchant/roles` |
| GET, POST, DELETE | `/platform/merchant/payment-methods` (and `/set-default`) |
| GET | `/platform/merchant/invoices` (and full CRUD + bulk + trash) |
| GET | `/platform/merchant/labels` (similar shape to invoices) |

### Support (merchant side)

| Method | Path |
|---|---|
| GET, POST | `/platform/merchant/support-tickets` |
| GET, PATCH, DELETE | `/platform/merchant/support-tickets/{id}` |
| PATCH | `/platform/merchant/support-tickets/{id}/status` |
| POST | `/platform/merchant/support-tickets/{id}/reply` |

---

## 6. Admin endpoints

Out of mobile scope. Frontend: [`services/adminMerchants.ts`](../../services/adminMerchants.ts), [`services/mapProviderStore.ts`](../../services/mapProviderStore.ts).

| Method | Path | Notes |
|---|---|---|
| POST | `/platform/admin/auth/login` | 10/min |
| POST | `/platform/admin/auth/logout` | |
| GET | `/platform/admin/auth/me` | |
| GET | `/platform/admin/merchants` | |
| PATCH | `/platform/admin/merchants/{tenantId}/status` | |
| GET | `/platform/admin/merchants/{id}/detail` | Backed by ActivityLog and OrderStats |
| GET | `/platform/admin/merchants/{id}/audit-log` | |

Map providers CRUD is admin-scoped and lives under the merchant settings tree.

---

## 7. Public (mobile infra)

Routes in [`Platform/Routes/api.php`](../../../routeit-api/app/Domains/Platform/Routes/api.php). All public — the apps hit these before sign-in.

| Method | Path | Throttle | Query / body | Notes |
|---|---|---|---|---|
| GET | `/app/version-check` | 120/min | `?platform=ios\|android&version=X.Y.Z&actor=customer\|driver\|merchant` | Returns `{ current_version, minimum_required_version, force_update, recommended_update, download_url, release_notes }`. App MUST call on startup and render a force-update screen when `force_update=true`. Per-actor overrides win over platform defaults. |
| GET | `/app/feature-flags` | 120/min | `?actor=customer\|driver\|merchant` (default `all`) | Returns `{ flags: { key: bool }, scope, tenant_id }`. Tenant-scoped overrides win when the request resolves a tenant via `X-Tenant-Domain`. Cache in-app for the session. |
| GET | `/app/releases/latest` | 120/min | `?app=customer\|driver` | Newest published APK build: `{ release: null \| { version_name, version_code, file_size, sha256, release_notes, download_url, published_at } }`. The apps compare `version_code` against their installed build number and show the in-app "Update available" prompt. |
| GET | `/app/releases/{app}/download` | 30/min | — | Streams the newest APK (`application/vnd.android.package-archive`) with a friendly filename. Stable URL — the website download buttons and the in-app updater both point here; publishing a new build updates every consumer at once. |
| GET | `/links/{shortcode}` | 120/min | — | Resolves a shortlink to `{ shortcode, type, target_id, tenant_id, deep_link, web_url, full_url, expires_at, metadata }`. 404 on missing / expired. Universal-link target — the apps capture `https://routeit.live/l/{shortcode}` and dispatch by `type`. |
| POST | `/links` | 60/min (auth) | `{ type: 'order'\|'tracking'\|'support'\|'profile', target_id, expires_in_hours? }` | Authenticated mint endpoint. |
| GET | `/track/{token}` etc. | — | See Customer → Public tracking above. |
