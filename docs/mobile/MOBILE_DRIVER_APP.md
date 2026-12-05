# Mobile driver app — feature checklist

> Last updated: May 18, 2026

This document tracks what the native driver app needs to ship and what is already buildable against the live backend. The web driver portal (`/driver/*` on a tenant subdomain) is the reference implementation for every flow listed here.

### Status legend

- `done` — Backend ready and the web driver portal is wired against it. Mobile app can ship by consuming the same endpoint.
- `backend-only` — Backend ready, web surface is partial or absent. Mobile build can proceed; no parallel web rework is required.
- `todo` — Not yet built on either side. Blocks shipping the feature on mobile.
- `deferred` — Out of v1 mobile scope. Listed for visibility only.

---

## Onboarding + activation

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Driver-initiated registration | todo | n/a | n/a | Drivers are merchant-created today; the merchant invites via `POST /platform/merchant/drivers` + `send-password-reset`. |
| Activation via reset-password link | done | `POST /auth/reset-password` | [ResetPasswordView](../../views/auth/ResetPasswordView.tsx) | Mobile deep-link captures the token from the universal link. |
| Login (email or phone + password) | done | `POST /auth/login` | [TenantLoginView](../../views/auth/TenantLoginView.tsx) | Phone is the driver app's primary identifier. The Flutter login pins the phone field's dial code to the merchant's country and offers a **Resend verification email** button when sign-in is blocked on an unverified email. |
| SMS forgot password | done | `POST /auth/tenant/forgot-password/sms` + `/verify` | [forgotPassword/SmsFlow.tsx](../../views/auth/forgotPassword/SmsFlow.tsx) | Works regardless of tenant config. Revokes every Sanctum token on the underlying user on reset. |
| Two-factor authentication | done | `/auth/2fa/*` | [TwoFactorChallengePrompt](../../views/auth/TwoFactorChallengePrompt.tsx) | |
| Vehicle details on first run | done | `PUT /driver/vehicle` | [DriverSettingsView](../../views/tenant/driver/DriverSettingsView.tsx) | |
| Required documents on first run | done | `POST /driver/documents` | [DriverSettingsView](../../views/tenant/driver/DriverSettingsView.tsx) | License + insurance + vehicle registration. |
| Emergency contact | done | `PUT /driver/emergency-contact` | same | |

### Mobile app implementation notes

- After login, immediately call `GET /driver/me` and gate availability toggles on the response's `is_active` and document-verification booleans.
- Until the merchant verifies the driver, the Flutter app mirrors the web `/driver/verify` flow: only the verification steps (details, vehicle, payout, review) plus support are reachable — no padlocked tabs — and settings deep links land on the matching step. The web driver panel additionally sends a presence heartbeat every minute (the app's `PresenceCoordinator` does the same) so an on-duty driver who isn't moving doesn't decay to offline.
- Register the FCM device token via `POST /auth/device-token` — actor resolution picks `driver` automatically when the user has a `Driver` row for the resolved tenant.

---

## Job offer flow (CRITICAL)

This is the single most important flow in the driver app. It's race-safe, push-driven, and time-bounded. Backend implementation lives in [`DriverAppController::activeOffers / acceptOffer / declineOffer`](../../../routeit-api/app/Domains/Drivers/Http/Controllers/DriverAppController.php).

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Get active offers | done | `GET /driver/active-offers` | [services/driverApp.ts](../../services/driverApp.ts) | Returns every order with `assignment_status='offered'` not yet expired. Poll on foreground + after every push wake-up. |
| Accept offer | done | `POST /driver/orders/{id}/accept` | same | Race-safe conditional UPDATE: 409 when expired, declined, or claimed by another device. Transitions order to `assigned`. |
| Decline offer | done | `POST /driver/orders/{id}/decline` | same | Body: `{ reason, notes? }`. Reason enum: `too_far`, `too_busy`, `vehicle_unsuitable`, `safety_concern`, `other`. Server increments `drivers.declines_30d` + stamps `last_decline_at` + re-runs `AutoDispatchService` for the next-nearest driver. |
| Offer timeout | done | scheduled `offers:expire` every minute | n/a | Offers carry `assignment_offer_expires_at = assignment_offered_at + 60s` (bumped from 30s). Expired offers revert to `pending` and re-dispatch. |
| Push notification on new offer | done | `job_offer` payload via `PushDispatchService` | n/a (mobile-only) | Wired into `AutoDispatchService` and the merchant manual-assign path. See payload shapes in [MOBILE_SETUP.md](./MOBILE_SETUP.md). |

### Mobile app implementation notes

- Treat the push as a wake-up signal — the source of truth is `GET /driver/active-offers`. Never display the offer from the push body alone.
- The accept/decline buttons should be disabled the moment the user taps either, then re-enabled only on 409 (race lost) — never on a 200 (success means the offer is gone).
- The 60-second countdown should be derived from `assignment_offer_expires_at` on the offer payload, not from a local timer started at push receipt.
- When the user is in any other screen, an offer push must surface as a full-screen / heads-up notification — not the standard notification tray.

---

## Live delivery

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Get my orders | done | `GET /driver/orders` | [services/driverApp.ts](../../services/driverApp.ts), [DriverDeliveriesView](../../views/tenant/driver/DriverDeliveriesView.tsx) | |
| Map data for order | done | `GET /driver/orders/{id}/map-data` | shared `DeliveryMap` (`viewerRole=driver`) | |
| Update order status | done | `PATCH /driver/orders/{id}/status` | [DriverDeliveriesPane](../../views/tenant/driver/deliveries/) | Transitions enforced server-side: assigned → picked_up → in_transit → delivered. |
| Complete one stop (multi-stop) | done | `POST /driver/orders/{id}/stops/complete` | [services/driverApp.ts](../../services/driverApp.ts) | |
| Request customer arrival OTP | done | `POST /driver/orders/{id}/otp/request` | same | Sends a code to the customer for in-person verification. |
| Verify arrival OTP | done | `POST /driver/orders/{id}/otp/verify` | same | |
| Capture proof of delivery (photo + signature) | done | `POST /driver/orders/{id}/proof-of-delivery` | [ProofOfDeliveryModal](../../views/tenant/driver/deliveries/) | Wired into `DriverDeliveriesPane` on web (May 2026 parity pass). |
| Report delivery issue | done | creates support ticket via `POST /auth/support-tickets` with `order_id` | [DriverDeliveriesPane](../../views/tenant/driver/deliveries/) ReportIssueDialog | |
| Cash collection | backend-only | order `payment_method='cash'` + `paid_cents` snapshot | partial on web | Drivers see the cash amount due on the order detail; collection confirmation rolls in with POD currently. Dedicated UX TODO. |
| Per-delivery fee breakdown (collapsible) | done | `fee_components` on order | [DriverDeliveryDetailPanel](../../views/tenant/driver/deliveries/) | `driver_take_cents = (base + distance + weight + tip) × 80 / 100`. |

### Mobile app implementation notes

- The status PATCH should be optimistic — flip the local card immediately, then reconcile on response. A 422 means the server rejected the transition (e.g. trying to skip from `assigned` to `delivered`).
- POD photo upload should compress to <500KB before send. The backend caps file size at the standard Laravel default.
- A failed POD upload must not lose the captured photo — queue it locally and retry on reconnect.

---

## Background location tracking

This is the second-most-complex flow after the job offer. Backend: [`DriverAppController::locationBatch`](../../../routeit-api/app/Domains/Drivers/Http/Controllers/DriverAppController.php), `updateLocation` for live pings. Snaps `drivers.current_latitude/lng/last_location_at` forward-only. Writes to `driver_locations` table for replay.

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Single live ping (foreground) | done | `POST /driver/me/location` | [services/driverLocationTracker.ts](../../services/driverLocationTracker.ts) | Used while the app is foregrounded. |
| Batch ping flush (background / offline) | done | `POST /driver/location-batch` | same | Up to 100 pings per request. Dedup on `(driver_id, recorded_at)`. Each ping carries its own `recorded_at` so the server timeline is accurate even on delayed flush. |
| Snap drivers row forward | done | within `locationBatch` | n/a | The most-recent ping in the batch updates `drivers.current_*`. |
| Server-side route replay | done | `GET /platform/merchant/drivers/{id}/route-history` | merchant Drivers detail | 90-day window — daily prune at 03:10. |
| Background location permission | backend-only | n/a (client OS) | n/a | The app requests "Always Allow" and exposes a per-shift toggle. |
| Battery + accuracy metadata on ping | done | optional fields on batch | [services/driverLocationTracker.ts](../../services/driverLocationTracker.ts) | `accuracy_m`, `speed_mps`, `heading_deg`, `battery_percent`. |

### Mobile app implementation notes

- The app should buffer pings to local storage every 10–15 seconds while a delivery is `picked_up` or `in_transit`, and flush in batches every 60 seconds (or immediately on reconnect after offline).
- The `recorded_at` value MUST come from the device clock at sample time, not at flush time. The server uses it as the dedup key.
- Stop sampling entirely when no delivery is in flight to preserve battery. Auto-start on `job_offer` push + accept.
- The cap of 100 pings per batch translates to ~25 minutes at one ping per 15s — appropriate for a typical offline tunnel/basement window.

---

## Earnings + payouts

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Summary headline (today / week / month) | done | `GET /driver/earnings/summary` | [DriverDashboardHome](../../views/tenant/driver/DriverDashboardHome.tsx), [DriverEarningsView](../../views/tenant/driver/DriverEarningsView.tsx) | Replaced the local mock store in `views/tenant/driver/earnings/data.ts`. |
| Per-delivery breakdown | done | embedded in summary | [DriverDeliveryDetailPanel](../../views/tenant/driver/deliveries/) | `fee_components` on the order drives the breakdown view. |
| Payouts history | done | `GET /driver/payouts` | [DriverEarningsView](../../views/tenant/driver/DriverEarningsView.tsx) | Paginated. |
| Payout requests (driver-initiated cashout) | done | `GET, POST /driver/payout-requests` | same | |
| Cancel pending payout request | done | `POST /driver/payout-requests/{id}/cancel` | same | While still `pending`. |
| Tip notification | done | `driver.tip_received` in-app + push payload | n/a | Customer tip → mirror into driver earnings ledger + bell + push. |

### Mobile app implementation notes

- Cashout flow: validate `amount_cents` against the summary `available_balance_cents` client-side, then post. The server is authoritative.
- The earnings view should match the web 4-card stats header layout (Today / Week / Month / Available).

---

## Vehicle + documents

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Update vehicle details | done | `PUT /driver/vehicle` | [DriverSettingsView](../../views/tenant/driver/DriverSettingsView.tsx) | Vehicle type, model, plate. |
| List documents | done | `GET /driver/documents` | same | |
| Upload document | done | `POST /driver/documents` | same | Multipart. |
| Delete document | done | `DELETE /driver/documents/{id}` | same | |
| Document verification status | done | embedded in `GET /driver/documents` | same | `pending` / `verified` / `rejected`. Set by the merchant via `/platform/merchant/drivers/documents/{id}/review`. |

### Mobile app implementation notes

- Document upload should use the device camera as the primary capture path, and fall back to photo library picker.
- Block the driver from going `online` if any required document is `rejected` — surface the rejection reason inline.

---

## Bank accounts

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| List bank accounts | done | `GET /driver/bank-accounts` | [DriverSettingsView](../../views/tenant/driver/DriverSettingsView.tsx) | |
| Add bank account | done | `POST /driver/bank-accounts` | same | |
| Edit bank account | done | `PATCH /driver/bank-accounts/{id}` | same | |
| Set default | done | `POST /driver/bank-accounts/{id}/set-default` | same | |
| Delete | done | `DELETE /driver/bank-accounts/{id}` | same | |

---

## Reviews

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| List my reviews | done | `GET /driver/reviews` | [DriverReviewsView](../../views/tenant/driver/DriverReviewsView.tsx) | Reviews left by customers on completed deliveries. Web wired with 4-card stats header + DataTable. |

---

## Profile + 2FA + sessions

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| View / edit profile | done | `GET /auth/me`, `PUT /auth/profile` | [DriverSettingsView](../../views/tenant/driver/DriverSettingsView.tsx) | |
| Change password | done | `PUT /auth/password` | same | |
| 2FA setup / disable | done | `/auth/2fa/*` | same | |
| List active sessions | done | `GET /auth/sessions` | same | |
| Revoke session | done | `DELETE /auth/sessions/{id}` | same | |
| Upload avatar | done | `POST /driver/avatar` (multipart) | same | |
| Delete avatar | done | `DELETE /driver/avatar` | same | |
| Activity log | done | `GET /platform/profile/activity-log` | [services/activityLog.ts](../../services/activityLog.ts) | |
| Notification preferences | done | `PUT /driver/notifications` | [DriverSettingsView](../../views/tenant/driver/DriverSettingsView.tsx) | |
| Availability settings (auto-accept, max distance, hours, zones) | done | `PUT /driver/availability` | same | |
| Delete account | done | `DELETE /auth/account` | same | Password + typed `DELETE`; purges profile, documents, payout methods, location history, devices. Also reachable from the More hub → Account. |

---

## Notifications

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| In-app feed | done | `GET /notifications` | [DriverNotificationsView](../../views/tenant/driver/DriverNotificationsView.tsx) | Same routes serve every actor. |
| Mark single read | done | `POST /notifications/{id}/mark-read` | same | |
| Mark all read | done | `POST /notifications/mark-all-read` | same | |
| Push delivery (FCM) | backend-only | `PushDispatchService` wired to: job offers, manual assignment, tip received, support reply | n/a (mobile-only) | |
| Device token register / unregister | done | `POST, DELETE /auth/device-token` | [services/notifications.ts](../../services/notifications.ts) | |

### Mobile app implementation notes

- `job_offer` push has `priority: high` server-side — render as full-screen / heads-up on Android, time-sensitive on iOS.
- All other pushes are `normal` priority — bell update only, no banner takeover.

---

## Support

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Open ticket | done | `POST /auth/support-tickets` | [DriverSupportView](../../views/tenant/driver/DriverSupportView.tsx) | |
| List own tickets | done | `GET /auth/support-tickets` | same | |
| Read thread | done | `GET /auth/support-tickets/{id}` | same | |
| Reply | done | `POST /auth/support-tickets/{id}/reply` | same | |
| Report delivery issue inline | done | same endpoint + `order_id` | [DriverDeliveriesPane](../../views/tenant/driver/deliveries/) | Wired May 2026. |
| Push on staff reply | done | `support_reply` payload | n/a | |

---

## Deferred — not in current scope

These features are intentionally out of v1 mobile scope.

- **Heatmap of demand zones** — would require server-side demand aggregation by H3 / geohash; backend has no demand-prediction service yet.
- **Stacked / batched offers** — multi-order single-tap acceptance. Today each offer is a single order.
- **Instant payout via Stripe Connect** — current payout flow is request → approval → manual bank transfer. Stripe Connect onboarding + Express accounts not built.
- **Scheduled shifts / shift bidding** — `working_hours_start/end` exist as preference flags but there is no shift-scheduling backend.
- **Turn-by-turn navigation** — the app should hand off to Google Maps / Apple Maps / Waze via URL scheme. No in-app turn-by-turn engine planned.
- **Voice-driven status updates** — "Hey Routeit, mark delivered" / hands-free flow. Not on roadmap.
- **Multi-tenant driver mode** — a single driver shifting between multiple tenants in one app session. Today drivers re-login per tenant.
- **Vehicle inspection checklist** — daily pre-shift inspection form (mirrors, lights, tires). Not built.
- **In-app voice/video call with customer** — `/calls/log` records call attempts but no WebRTC signal channel.
