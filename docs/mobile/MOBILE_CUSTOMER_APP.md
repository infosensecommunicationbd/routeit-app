# Mobile customer app — feature checklist

> Last updated: May 18, 2026

This document tracks what the native customer app needs to ship and what is already buildable against the live backend. The web counterpart for almost every flow is wired and serves as the reference implementation.

### Status legend

- `done` — Backend ready and the web tenant customer portal is wired against it. The mobile app can ship by consuming the same endpoint.
- `backend-only` — Backend ready, web surface is partial or absent. Mobile build can proceed; no parallel web rework is required.
- `todo` — Not yet built on either side. Blocks shipping the feature on mobile.
- `deferred` — Out of v1 mobile scope. Listed for visibility only.

---

## Onboarding + auth

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Email + password registration | done | `POST /auth/register` | [services/auth.ts](../../services/auth.ts) | When the store has `customer_phone_required` on (merchant Settings → Authentication), the register screen also requires a phone number beside the email — the driver form — with no Email/Phone choice. The number is collected, not verified. |
| Phone + password registration with OTP | done | `POST /auth/register` + `/auth/otp/send`, `/verify` | [SignupView](../../views/auth/SignupView.tsx), [OtpCodeInput](../../views/auth/components/OtpCodeInput.tsx) | |
| Email + password login | done | `POST /auth/login` | [LoginView](../../views/auth/LoginView.tsx) | |
| Phone + password login (when tenant allows) | done | `POST /auth/login` | [TenantLoginView](../../views/auth/TenantLoginView.tsx) | Gated by `tenant.allow_phone_login` from `/auth/tenant-config`. The Flutter sign-in and sign-up phone fields are pinned to the store's dial code (`country_phone_code` from the same response). |
| Forgot password — email | done | `POST /auth/forgot-password` + `/reset-password` | [forgotPassword/](../../views/auth/forgotPassword/) | |
| Forgot password — SMS (new) | done | `POST /auth/tenant/forgot-password/sms` + `/sms/verify` | [forgotPassword/SmsFlow.tsx](../../views/auth/forgotPassword/SmsFlow.tsx) | Always works regardless of tenant config — phone is the customer app's primary identifier. Reuses `OtpService`. Revokes all Sanctum tokens on the underlying user on reset. |
| Two-factor authentication (TOTP) | done | `/auth/2fa/setup`, `/confirm`, `/disable`, `/challenge` | [TwoFactorChallengePrompt](../../views/auth/TwoFactorChallengePrompt.tsx) | App needs a 6-digit code entry on the post-login challenge screen. |
| Email verification | done | `POST /auth/verify-email`, `/resend-verification-public` | [VerifyEmailView](../../views/auth/VerifyEmailView.tsx) | |
| Magic-link / passwordless | todo | n/a | n/a | Not in v1 scope. |

### Mobile app implementation notes

- After every successful login, call `POST /auth/device-token` with the FCM token, `device_id` (vendor-stable UUID), `platform`, `app_version`, `locale`. Re-call on every app foreground to refresh `last_seen_at`.
- Persist the Sanctum token in secure storage (Keychain on iOS, Keystore on Android). Tokens are long-lived.
- On logout call `DELETE /auth/device-token` then `POST /auth/logout`.

---

## Address book

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| List addresses | done | `GET /auth/addresses` | [services/addresses.ts](../../services/addresses.ts), [CustomerAddressesView](../../views/tenant/customer/CustomerAddressesView.tsx) | |
| Add address | done | `POST /auth/addresses` | same | |
| Edit address | done | `PATCH /auth/addresses/{id}` | same | |
| Delete address | done | `DELETE /auth/addresses/{id}` | same | |
| Set default address | done | `POST /auth/addresses/{id}/set-default` | same | |
| Map-pin selector with reverse geocode | done | client only | [CustomerAddressesView](../../views/tenant/customer/CustomerAddressesView.tsx) | Reuse the existing map-pin overlay built for the order route step. |

### Mobile app implementation notes

- The mobile flow should consume the device's location-permission grant only inside the address editor — never request when the app boots.

---

## Order placement

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Single-stop order create | done | `POST /customer/orders` | [services/orders.ts](../../services/orders.ts) | |
| Multi-stop order create (up to 10) | done | `POST /customer/orders` with `stops[]` | [CustomerOrdersView](../../views/tenant/customer/CustomerOrdersView.tsx) | Capped server-side at 10. Web has reorder + remove + expand/collapse UX. |
| Delivery-fee preview | done | `POST /customer/delivery-quote` | [services/orders.ts](../../services/orders.ts) | Resolves rate overrides + zone + time-of-day. |
| Pickup from saved address book | done | `GET /auth/addresses` | [CustomerOrdersView](../../views/tenant/customer/CustomerOrdersView.tsx) | |
| Schedule for later | done | `POST /customer/orders` with `scheduled_at` | same | |
| Cancel before pickup | done | `PATCH /customer/orders/{id}/cancel` | [CustomerOrderDetailsView](../../views/tenant/customer/CustomerOrderDetailsView.tsx) | Allowed while status is `pending` or `assigned`. Reason appended to notes. |

### Mobile app implementation notes

- Lock the multi-stop count to 10 on the client to match the server validation message.
- The pricing-quote response must be re-fetched whenever pickup/dropoff/distance changes — never display a stale quote.

---

## Live tracking

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Read order detail | done | `GET /customer/orders/{id}` | [CustomerOrderDetailsView](../../views/tenant/customer/CustomerOrderDetailsView.tsx) | |
| Live driver position | done | `GET /customer/orders/{id}/driver-position` | [CustomerOrderTrackingView](../../views/tenant/customer/CustomerOrderTrackingView.tsx) | Poll every 3–5s while `status in (assigned, picked_up, in_transit)`. |
| Compact map payload | done | `GET /customer/orders/{id}/map-data` | shared `DeliveryMap` | `viewerRole=customer`. |
| Status timeline | done | derived from `GET /customer/orders/{id}` | same | placed → picked-up → in-transit → delivered. |
| ETA + distance | done | embedded in map-data | same | |
| Proof of delivery surface | done | embedded in order detail | same | Photo + signed-at timestamp. |
| Public tracking via short link | done | `GET /track/{token}` | [PublicTrackView](../../views/tracking/PublicTrackView.tsx) | Works without auth — backs share-link flow. |

### Mobile app implementation notes

- Receive the `order_status` push payload (see [MOBILE_SETUP.md](./MOBILE_SETUP.md)) and immediately re-fetch the order detail rather than trusting the push body. Push is unreliable for state-of-truth.
- Background polling should pause when the app is backgrounded — rely on push for status changes when out of foreground.

---

## Wallet + payments

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Wallet balance + transactions | done | `GET /customer/wallet` | [services/wallet.ts](../../services/wallet.ts), [CustomerWalletView](../../views/tenant/customer/CustomerWalletView.tsx) | Returns major + cents to avoid float drift. |
| Top up wallet | done | `POST /customer/wallet/top-up` | same | |
| Redeem promo code | done | `POST /customer/wallet/redeem-promo` | same | Returns `credited_cents` for an exact toast. |
| List saved cards | done | `GET /customer/payment-methods` | same | |
| Add saved card | done | `POST /customer/payment-methods` | same | Current shape accepts brand + last4 + exp + holder. |
| Delete saved card | done | `DELETE /customer/payment-methods/{id}` | same | |
| Set default card | done | `POST /customer/payment-methods/{id}/set-default` | same | |
| Apple Pay tokenization | deferred | n/a | n/a | See deferred section. |
| Google Pay tokenization | deferred | n/a | n/a | See deferred section. |

### Mobile app implementation notes

- The wallet view is the canonical "top up + see transactions" surface. Mobile can mirror the [CustomerWalletView](../../views/tenant/customer/CustomerWalletView.tsx) layout (4-card stats header + DataTable equivalent).
- Promo redemption emits a `transaction` row in the response; render it inline rather than refetching the whole transaction list.

---

## Order detail post-delivery (tip / refund / review)

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Add tip after delivery | done | `PATCH /customer/orders/{id}/tip` | [CustomerOrderDetailsView](../../views/tenant/customer/CustomerOrderDetailsView.tsx) | 7-day window. $500 cap. Single-tip rule (clearing with `amount_cents=0` allowed within window). Mirrors into driver earnings ledger. |
| Submit driver review | done | `POST /customer/orders/{id}/review` | [services/orders.ts](../../services/orders.ts) | 1–5 stars + comment. |
| Request refund | done | `POST /customer/orders/{id}/refund-request` | [CustomerOrderDetailsView](../../views/tenant/customer/CustomerOrderDetailsView.tsx) | 6-reason enum. 409 if an in-flight refund already exists. Flags row `requested_by_customer=true`. |
| View refund status | done | embedded in `GET /customer/orders/{id}` | same | |
| Fee breakdown (base / distance / weight / tip) | done | `fee_components` on order payload | same | Surfaces on the driver side too (driver gets 80%). |

### Mobile app implementation notes

- The tip + refund CTAs are inline modal flows on web (`CustomerOrderDetailsView`). On mobile they can be sheet-style screens triggered from the post-delivery summary card.

---

## Notifications

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| In-app notification feed | done | `GET /notifications` | [services/notifications.ts](../../services/notifications.ts), [CustomerNotificationsView](../../views/tenant/customer/CustomerNotificationsView.tsx) | Same routes serve every actor. |
| Mark single read | done | `POST /notifications/{id}/mark-read` | same | |
| Mark all read | done | `POST /notifications/mark-all-read` | same | |
| Notification preferences (email/SMS/push/WhatsApp toggles) | done | `GET, PUT /customer/notification-preferences` | [CustomerNotificationsView](../../views/tenant/customer/CustomerNotificationsView.tsx) | Idempotent — full replace. |
| Push delivery (FCM) | backend-only | `PushDispatchService` wired to 4 hot paths | n/a (mobile-only) | See [MOBILE_SETUP.md](./MOBILE_SETUP.md) for payload shapes. |
| Device token registration | done | `POST, DELETE, GET /auth/device-token(s)` | [services/notifications.ts](../../services/notifications.ts) | App registers per `(user_id, device_id)`. |

### Mobile app implementation notes

- Push is best-effort — the API never throws on a downstream FCM failure. Always rely on the in-app feed as the canonical state.
- The data payload on every push includes a `type` field for routing inside the app — see [MOBILE_SETUP.md](./MOBILE_SETUP.md).

---

## Support

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| Open ticket | done | `POST /auth/support-tickets` | [CustomerSupportView](../../views/tenant/customer/CustomerSupportView.tsx) | |
| List own tickets | done | `GET /auth/support-tickets` | same | |
| Read ticket thread | done | `GET /auth/support-tickets/{id}` | same | |
| Reply to ticket | done | `POST /auth/support-tickets/{id}/reply` | same | |
| Report issue from public tracking | done | `POST /track/{token}/report-issue` | [PublicTrackView](../../views/tracking/PublicTrackView.tsx) | |
| Push on staff reply | done | `support_reply` payload via `PushDispatchService` | n/a | |

### Mobile app implementation notes

- Tap-into-ticket flow: a `support_reply` push opens the ticket detail directly via the `type=support_reply` + `ticket_id` data payload.

---

## Profile + account

| Feature | Status | Backend endpoint | Frontend reference | Notes |
|---|---|---|---|---|
| View / edit profile | done | `GET /auth/me`, `PUT /auth/profile` | [CustomerProfileView](../../views/tenant/customer/CustomerProfileView.tsx) | Writes `ActivityLog`. |
| Change password | done | `PUT /auth/password` | same | |
| List active sessions | done | `GET /auth/sessions` | same | |
| Revoke single session | done | `DELETE /auth/sessions/{id}` | same | |
| Revoke all sessions | done | `DELETE /auth/sessions` | same | |
| Activity log | done | `GET /platform/profile/activity-log` | [services/activityLog.ts](../../services/activityLog.ts) | Login + profile edit + status change rows. |
| Upload avatar | done | `POST /customer/avatar` (multipart) | [CustomerProfileView](../../views/tenant/customer/CustomerProfileView.tsx) | |
| Delete avatar | done | `DELETE /customer/avatar` | same | |
| Two-factor setup / disable | done | `/auth/2fa/*` | [TwoFactorChallengePrompt](../../views/auth/TwoFactorChallengePrompt.tsx) | |
| Delete account | done | `DELETE /auth/account` | [CustomerProfileView](../../views/tenant/customer/CustomerProfileView.tsx) | Password + typed `DELETE` confirmation; server purges all personal data (Google Play / App Store requirement). |

---

## Deferred — not in current scope

These features are intentionally out of v1 mobile scope. They are listed so the team can recognise them when they reappear on the roadmap.

- **Apple Pay** — would require Stripe (or equivalent) merchant-of-record integration; the backend currently stores card metadata only (brand + last4), no real tokenisation pipeline.
- **Google Pay** — same constraint as Apple Pay.
- **Social login** (Google, Apple, Facebook) — `POST /auth/sso/exchange` exists but only stub providers are wired; SDK integration on mobile and provider keys on backend are missing.
- **Biometric unlock** for app re-open — purely a mobile concern; recommend layering on top of Sanctum token in secure storage rather than minting a separate biometric token.
- **Saved cards with PCI vaulting** — current saved-card endpoints store brand + last4 + holder only. Real PCI-compliant vaulting (Stripe Customer + PaymentMethod IDs) deferred.
- **Wallet auto-recharge thresholds** — UI hook exists for "recharge when below $X"; backend cron + Stripe charge flow not built.
- **Group order / shared checkout** — multi-recipient single payment, not on roadmap.
- **Scheduled recurring orders** — one-off scheduling works; recurring (every Monday 9am) not built.
- **In-app voice/video call with driver** — `/calls/log` records call attempts but no WebRTC signal channel is provisioned for mobile.
