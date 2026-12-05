# Mobile setup

> Last updated: May 18, 2026

Operational reference for the mobile-specific configuration shipped with the API. Every section maps to a config file or env var on the backend and a corresponding call on the mobile client.

---

## 1. FCM setup

The backend uses Firebase Cloud Messaging HTTP v1 (the legacy server-key API is sunset). Implementation lives in [`FcmPushDriver`](../../../routeit-api/app/Domains/Notifications/Push/FcmPushDriver.php) and is fronted by [`PushDispatchService`](../../../routeit-api/app/Domains/Notifications/Services/PushDispatchService.php).

### Steps

1. Create a Firebase project at https://console.firebase.google.com.
2. Add an iOS app (bundle id `live.routeit.app` or your tenant's) and an Android app (package name `live.routeit.app`).
3. Generate a service-account JSON: project settings → service accounts → "Generate new private key". Save the file to a path readable by the API user.
4. Set the env vars listed below.
5. In dev, leave `FCM_PROJECT_ID` unset — the container resolves [`NullPushDriver`](../../../routeit-api/app/Domains/Notifications/Push/NullPushDriver.php) and pushes become log-only. Contributors do not need Google credentials to run the suite.

### Env vars

| Var | Default | Notes |
|---|---|---|
| `FCM_PROJECT_ID` | (unset) | Set this to enable the real FCM driver. When unset, `NullPushDriver` is used. |
| `FCM_SERVICE_ACCOUNT_JSON` | (unset) | Absolute path to the downloaded service-account JSON. Read at request time, not at boot. |
| `FCM_ENDPOINT` | `https://fcm.googleapis.com/v1/projects/{project_id}/messages:send` | Pinned in config so a Google-side host change is a 1-line env override. |
| `FCM_TIMEOUT_SECONDS` | `5` | Timeout for the HTTP call to FCM. Push must be fast or it shouldn't be tried inline. |

### iOS / APNs

iOS push is handled by Firebase's APNs relay — FCM sends to APNs for you. No separate Apple p8 key or APNs cert needs to live on the API server for v1. The mobile app just needs the standard Firebase iOS SDK with `GoogleService-Info.plist` configured for the bundle id.

### Token lifecycle

- FCM tokens that come back with `UNREGISTERED`, `INVALID_ARGUMENT`, `NOT_FOUND`, `NotRegistered`, or `INVALID_REGISTRATION_TOKEN` are auto-deleted from the `device_tokens` table by `PushDispatchService` after a failed send. The next foreground call to `POST /auth/device-token` re-registers a fresh token.
- A push failure never throws — every error path logs + swallows so a user-facing order-status update is not blocked on a 502 from Google.

---

## 2. App version gate

The apps call [`GET /api/app/version-check`](../../../routeit-api/app/Domains/Platform/Http/Controllers/MobileAppController.php) at startup and render a force-update screen when `force_update=true`. Implementation: `MobileAppController::versionCheck`.

### Env vars

| Var | Default | Notes |
|---|---|---|
| `MOBILE_IOS_CURRENT_VERSION` | `1.0.0` | The latest published iOS version. Drives the "update available" hint. |
| `MOBILE_IOS_MIN_VERSION` | `1.0.0` | Versions below this get the force-update screen. |
| `MOBILE_IOS_DOWNLOAD_URL` | App Store URL | Surfaced in the force-update screen CTA. |
| `MOBILE_ANDROID_CURRENT_VERSION` | `1.0.0` | |
| `MOBILE_ANDROID_MIN_VERSION` | `1.0.0` | |
| `MOBILE_ANDROID_DOWNLOAD_URL` | Play Store URL | |
| `MOBILE_RELEASE_NOTES` | (unset) | Optional human-readable changelog returned alongside version-check. |

Per-actor overrides live under `config/mobile.php` → `version.actor.{customer,driver,merchant}` — rarely needed but available when one app builds on a different cadence than the others.

### Client call

```
GET /api/app/version-check?platform=ios&version=1.2.3&actor=driver
```

Response:

```json
{
  "success": true,
  "data": {
    "current_version": "1.3.0",
    "minimum_required_version": "1.1.0",
    "force_update": false,
    "recommended_update": true,
    "download_url": "https://apps.apple.com/app/routeit/id000000000",
    "release_notes": null
  }
}
```

App MUST call this before the login screen renders.

### APK releases & in-app updates

Since 2026-08-28 the version gate is fed by the **release pipeline** rather than env vars alone: publishing an APK creates an `app_releases` row (central DB) and `version-check` prefers the newest published release for `platform=android` + `actor=customer|driver` (env vars remain the floor for `minimum_required` / force-update and the only source for iOS).

Release flow, per app repo (`routeit_customer_app` / `routeit_driver_app`):

1. Bump `version:` in `pubspec.yaml` (the `+N` build number is what the in-app update compares).
2. `flutter build apk --release`
3. `.\tool\publish-release.ps1 -Email <platform admin> -Password ... [-Notes "changelog"]`

The script uploads the APK to the backend in 512 KB chunks (server body-size limits), the server reassembles + verifies the sha256, registers the release, and keeps the last 3 binaries per app. From that moment:

- the website's download buttons (`/download-app` page + footer) serve the new build — they point at the stable `GET /api/app/releases/{app}/download` URL;
- both apps' "Update available" banner appears on next check (`GET /api/app/releases/latest?app=...`), and "Update now" downloads the APK and launches the Android installer (`REQUEST_INSTALL_PACKAGES`).

Uploading a `version_code` that already exists (or is lower than the newest) is rejected with a 409 — always bump the build number.

---

## 3. Feature flags

Backend: [`FeatureFlagService`](../../../routeit-api/app/Domains/Platform/Services/FeatureFlagService.php). Flags are scoped (`customer` / `driver` / `merchant` / `all`) and can be tenant-overridden via the `tenant_id` FK on the `feature_flags` table.

Client call:

```
GET /api/app/feature-flags?actor=driver
X-Tenant-Domain: demo.routeit.live
```

Response:

```json
{
  "success": true,
  "data": {
    "flags": {
      "wallet_top_up_enabled": true,
      "background_location_enabled": true,
      "tip_after_delivery": true
    },
    "scope": "driver",
    "tenant_id": 42
  }
}
```

App MUST call once per session and cache in memory. Never gate a feature on a client-only flag — server flags are authoritative.

---

## 4. Deep links

Universal / app-link scheme: `routeit://` (override with `MOBILE_DEEP_LINK_SCHEME`). Universal-link host: `routeit.live` (override with `MOBILE_WEB_BASE_URL`).

Backend exposes [`GET /api/links/{shortcode}`](../../../routeit-api/app/Domains/Platform/Http/Controllers/ShortLinkController.php) to resolve a shortcode to a payload:

```json
{
  "shortcode": "ab12cd34",
  "type": "order",
  "target_id": 1234,
  "tenant_id": 42,
  "deep_link": "routeit://order/1234",
  "web_url": "https://routeit.live/order/1234",
  "full_url": "https://routeit.live/l/ab12cd34",
  "expires_at": null,
  "metadata": { "created_at": "2026-05-18T09:00:00Z" }
}
```

### Env vars

| Var | Default | Notes |
|---|---|---|
| `MOBILE_DEEP_LINK_SCHEME` | `routeit` | Custom URL scheme for in-app links. |
| `MOBILE_WEB_BASE_URL` | `https://routeit.live` | Web host that backs universal links. |
| `SHORT_LINK_DEFAULT_EXPIRES_HOURS` | (unset = never) | Default expiry when create-shortlink omits it. |
| `SHORT_LINK_PUBLIC_BASE_URL` | `https://routeit.live/l` | URL prefix the apps + templates use for shortcodes. |

### App registration

- Register `routeit://` as a custom URL scheme in both apps.
- Register universal links / app links for `routeit.live`, every tenant subdomain (`*.routeit.live`), and any custom domains a tenant brings.
- On link receipt, the app should always re-resolve via `GET /api/links/{shortcode}` rather than trusting the URL path — it lets the backend rewrite link targets server-side (e.g. promoting old `/order/{id}` paths to `/orders/{id}`) without breaking previously-issued links.

### Supported link types

- `order` — opens the order detail screen.
- `tracking` — opens the public tracking view (no auth required).
- `support` — opens the support ticket detail.
- `profile` — opens the profile screen.

---

## 5. Background location

The driver app calls [`POST /api/driver/location-batch`](../../../routeit-api/app/Domains/Drivers/Http/Controllers/DriverAppController.php) with up to 100 pings per request. Backend dedupes on `(driver_id, recorded_at)`. The most-recent ping in the batch snaps `drivers.current_latitude/longitude/last_location_at` forward (never backward).

### Request body

```json
{
  "pings": [
    {
      "lat": 40.7128,
      "lng": -74.0060,
      "accuracy_m": 12.5,
      "speed_mps": 8.3,
      "heading_deg": 95,
      "battery_percent": 73,
      "recorded_at": "2026-05-18T09:00:15.000Z"
    }
  ]
}
```

### Validation

| Field | Rules |
|---|---|
| `pings` | required, array, 1–100 items |
| `lat` | required, numeric, -90..90 |
| `lng` | required, numeric, -180..180 |
| `accuracy_m` | optional, numeric, ≥ 0 |
| `speed_mps` | optional, numeric, ≥ 0 |
| `heading_deg` | optional, numeric, 0..360 |
| `battery_percent` | optional, integer, 0..100 |
| `recorded_at` | required, parseable date |

### App buffering policy

- Sample every 10–15s while any assigned delivery is `picked_up` or `in_transit`.
- Flush every 60s when online; immediately on reconnect when offline-cached.
- Stop sampling entirely between deliveries to save battery. Restart on `job_offer` push → accept.

---

## 6. Push payload shapes

All payloads share the v1 envelope (see [`FcmPushDriver::buildMessage`](../../../routeit-api/app/Domains/Notifications/Push/FcmPushDriver.php)). The mobile app routes on `data.type`.

### `job_offer` (driver, priority high)

```json
{
  "title": "New delivery offer",
  "body": "$8.50 — 2.4 mi to pickup",
  "data": {
    "type": "job_offer",
    "order_id": "1234",
    "expires_at": "2026-05-18T09:01:00Z"
  },
  "priority": "high",
  "sound": "default"
}
```

### `order_assigned` (driver, priority high)

```json
{
  "title": "New delivery assigned",
  "body": "Pick up at Joe's Pizza",
  "data": {
    "type": "order_assigned",
    "order_id": "1234"
  },
  "priority": "high"
}
```

### `order_status` (customer, priority normal)

```json
{
  "title": "Your order is on the way",
  "body": "Marcus is heading to you now",
  "data": {
    "type": "order_status",
    "order_id": "1234",
    "status": "in_transit"
  }
}
```

### `tip_received` (driver, priority normal)

```json
{
  "title": "You got a tip!",
  "body": "USD 5.00 tip on delivery RTE-1234",
  "data": {
    "type": "tip_received",
    "order_id": "1234",
    "tip_cents": "500",
    "currency": "USD"
  }
}
```

### `refund_requested` (merchant, priority normal)

```json
{
  "title": "Refund requested",
  "body": "RTE-1234 — wrong item",
  "data": {
    "type": "refund_requested",
    "order_id": "1234",
    "reason": "wrong_item"
  }
}
```

### `support_reply` (any actor, priority normal)

```json
{
  "title": "Support replied",
  "body": "Your ticket #4567 has a new reply",
  "data": {
    "type": "support_reply",
    "ticket_id": "4567"
  }
}
```

### Per-data-field notes

- Every `data.*` value is delivered as a string — that is an FCM HTTP v1 hard requirement. The driver stringifies non-string values via `json_encode` (see `FcmPushDriver::buildMessage`).
- `data.type` is the routing primitive. The app dispatcher should switch on it before touching any other field.
- The notification title + body are localized server-side from the actor's tenant locale at send time. The app should not re-translate.

---

## 7. Sanctum tokens

- Tokens are long-lived (no expiry by default). The mobile apps persist them in secure storage (Keychain on iOS, Keystore on Android).
- Revocation paths:
  - User logout (`POST /auth/logout`) — revokes the current token.
  - Device unregister (`DELETE /auth/device-token`) — removes the FCM token; does NOT revoke the Sanctum token.
  - Password reset (email or SMS) — revokes every Sanctum token on the user (see `TenantSmsPasswordResetController::verify`).
  - Session revoke from the profile screen (`DELETE /auth/sessions/{id}` or `DELETE /auth/sessions`) — explicit per-device or full revoke.
  - Account delete (`DELETE /auth/account`) — all tokens gone.
- Token rotation policy: the app can rotate a token by re-logging in. No automatic refresh-token flow is implemented; if a request returns 401, the app should drop the local token and surface the login screen.

---

## 8. Idempotency

The endpoints below are safe to call multiple times with the same body — the result is the same as a single call. Useful for retries on flaky mobile connections.

| Endpoint | Idempotency key | Notes |
|---|---|---|
| `POST /auth/device-token` | `(user_id, device_id)` | `updateOrCreate` — re-call on every foreground. |
| `DELETE /auth/device-token` | `(user_id, device_id)` | No-op on repeat call. |
| `PUT /auth/profile` | full replace | |
| `PUT /auth/password` | rejects on second call when password already matches | |
| `PUT /driver/preferences` / `/vehicle` / `/emergency-contact` / `/notifications` / `/availability` | full replace | |
| `PUT /customer/notification-preferences` | full replace | |
| `PUT /platform/merchant/settings/notifications` / `/integrations` / `/support` | full replace; encrypted JSON secrets round-trip with masking | |
| `PATCH /customer/orders/{id}/tip` | absolute `amount_cents` — `0` clears | 7-day window, single non-zero write rule. |
| `POST /customer/orders/{id}/refund-request` | per-order unique-in-flight | 409 on second call while previous is pending. |
| `POST /driver/orders/{id}/accept` / `/decline` | race-guard via conditional UPDATE | 409 on second call when offer is already gone. |
| `POST /driver/location-batch` | `(driver_id, recorded_at)` per ping | Whole batch is replay-safe — dupes silently skipped. |
| `POST /auth/otp/verify` / `/sms/verify` | code is single-use | Consumes the OTP on first success. |

Non-idempotent endpoints to watch:

- `POST /customer/orders` — every call mints a new order. The app should guard with a client-side submission-in-flight flag.
- `POST /customer/wallet/top-up` — every call mints a new transaction. Same guard.
- `POST /auth/login` — every call mints a new Sanctum token. The previous token is NOT revoked.
