# RouteIT Domain-Based Multi-Tenant Architecture

> Last updated: 2026-02-25

---

## Table of Contents

1. [Overview](#overview)
2. [Domain Model](#domain-model)
3. [Domain Detection (Frontend)](#domain-detection-frontend)
4. [Tenant Resolution (Backend)](#tenant-resolution-backend)
5. [Authentication Flows](#authentication-flows)
6. [Session Management](#session-management)
7. [OTP Phone Verification](#otp-phone-verification)
8. [Merchant Settings](#merchant-settings)
9. [CORS Configuration](#cors-configuration)
10. [API Endpoints Reference](#api-endpoints-reference)
11. [File Map](#file-map)
12. [Testing Guide](#testing-guide)
13. [Future: Enterprise Custom Domains](#future-enterprise-custom-domains)

---

## Overview

RouteIT is a multi-tenant SaaS delivery platform. Each merchant (tenant) gets a subdomain under `routeit.live`. The same frontend application serves both the main platform and all tenant subdomains, using domain detection to determine which experience to render.

**Key principle**: One codebase, two experiences — the domain you visit determines what you see.

```
routeit.live           → Platform (landing pages, merchant login/signup, merchant dashboard)
fastdelivery.routeit.live  → Tenant (customer/driver login, tenant dashboard)
```

---

## Domain Model

### Domain Types

| Domain Type | Example | Purpose |
|-------------|---------|---------|
| **Main domain** | `routeit.live`, `www.routeit.live` | Platform landing pages, merchant auth, merchant dashboard |
| **Tenant subdomain** | `fastdelivery.routeit.live` | Customer/driver auth and dashboard for a specific merchant |
| **Custom domain** | `orders.theirbrand.com` | Enterprise tenant — same as subdomain but white-label |
| **Local dev** | `localhost`, `127.0.0.1` | Treated as main domain |
| **Vercel preview** | `routeit-main.vercel.app`, `routeit-staging.vercel.app`, `routeit-two.vercel.app` | Treated as main domain (testing/staging) |

### User Roles by Domain

| Domain | Who logs in | Roles |
|--------|-------------|-------|
| Main domain (`/login`) | Merchant owners | `merchant` (actorType: `merchant`) |
| Main domain (`/admin/login`) | Platform admins | `admin` (actorType: `platform_admin`) |
| Tenant subdomain (`/login`) | Customers, Drivers | `customer`, `driver` (actorType: `tenant_customer`, `tenant_driver`) |

---

## Domain Detection (Frontend)

**File**: `services/tenant.ts`

The `detectDomain()` function runs once at app startup and returns a `DomainInfo` object that determines routing behavior for the entire session.

```typescript
interface DomainInfo {
  isMainDomain: boolean;       // true = platform experience
  isTenantDomain: boolean;     // true = tenant experience
  tenantSubdomain: string | null;  // e.g., "fastdelivery" or null for custom domains
  fullHost: string;            // full hostname for API headers
}
```

### Detection Logic (in order)

1. **Local/Preview domains** → Main domain (`localhost`, `127.0.0.1`, Vercel preview URLs)
2. **Exact main domain** → Main domain (`routeit.live`, `www.routeit.live`)
3. **Subdomain of main domain** → Tenant domain (e.g., `fastdelivery.routeit.live` → subdomain = `fastdelivery`)
4. **Anything else** → Tenant domain with custom domain (subdomain = `null`, fullHost = hostname)

### Platform Domains (treated as main)

```typescript
const PLATFORM_DOMAINS = [
  'routeit-main.vercel.app',     // main branch preview
  'routeit-staging.vercel.app',  // staging branch preview
  'routeit-two.vercel.app',      // additional preview
];
```

### How Detection Affects Routing

In `App.tsx`, the `/login` route conditionally renders:

```
domainInfo.isTenantDomain === true  → TenantAuthView (customer/driver login)
domainInfo.isTenantDomain === false → AuthView (merchant login)
```

---

## Tenant Resolution (Backend)

**Middleware**: `ResolveTenant`

The backend resolves which tenant a request belongs to using the `X-Tenant-Domain` header (sent by the frontend) or the request's `Host` header.

```
Frontend request → X-Tenant-Domain: fastdelivery.routeit.live
                → Backend middleware looks up tenant where domain = "fastdelivery"
                → Sets app('tenant') for the request lifecycle
```

### How Tenants Are Stored

```
tenants table:
  id          UUID
  name        "Fast Delivery Co"
  domain      "fastdelivery"          ← matches subdomain
  is_active   true
  allow_phone_login  false            ← merchant setting (phone-verification on/off)
```

> Verification credentials are **platform-level**, not per-tenant. They live on
> the `platform_settings` singleton (`verification_config`, encrypted) — see
> "Verification credentials" below. The old per-tenant `otp_provider` /
> `otp_credentials` columns were dropped.

---

## Authentication Flows

### Flow 1: Merchant Login (Main Domain)

```
User visits: routeit.live/login
         ↓
AuthRedirectGuard checks: has session? → YES → redirect to /profile
                                       → NO  → show AuthView
         ↓
AuthView: email + password form
         ↓
API call: POST /platform/auth/login
         ↓
Response: { token, user, actor_type: "merchant", tenant: { id, name, domain } }
         ↓
persistAuthSession() → localStorage
         ↓
Redirect to: /dashboard
```

### Flow 2: Merchant Registration (Main Domain)

```
User visits: routeit.live/get-started
         ↓
Registration form: name, email, phone (optional), password, company name
         ↓
API call: POST /platform/auth/register
         ↓
Response: { token, user, actor_type: "merchant", tenant: { id, name, domain } }
         ↓
persistAuthSession() → localStorage
         ↓
Redirect to: /dashboard
```

### Flow 3: Customer/Driver Login (Tenant Subdomain)

```
User visits: fastdelivery.routeit.live/login
         ↓
detectDomain() → isTenantDomain = true
         ↓
AuthRedirectGuard checks: has session? → YES → redirect to /dashboard
                                       → NO  → show TenantAuthView
         ↓
TenantAuthView fetches: GET /auth/tenant-config (X-Tenant-Domain: fastdelivery.routeit.live)
         ↓
Response: { tenant_name, allow_phone_login, otp_enabled }
         ↓
Dynamic form based on merchant config:
  - allow_phone_login = false → email + password only
  - allow_phone_login = true  → email (optional) + phone (required) + password
         ↓
API call: POST /auth/login (X-Tenant-Domain header)
         ↓
Response: { token, user, role: "customer", tenant: { id, name, domain } }
         ↓
persistTenantAuthSession() → localStorage (actorType = "tenant_customer")
         ↓
Redirect to: /dashboard
```

### Flow 4: Customer/Driver Registration (Tenant Subdomain)

```
User visits: fastdelivery.routeit.live/login → clicks "Sign up"
         ↓
Role selector: Customer / Driver
         ↓
Form fields (based on merchant's allow_phone_login):
  - Name (always required)
  - Email (required if phone login disabled, optional otherwise)
  - Phone (required if phone login enabled, optional otherwise)
  - Password + confirmation
         ↓
If phone provided AND merchant has OTP enabled:
  → Inline phone verification (see OTP section below)
  → Must verify before registration proceeds
         ↓
API call: POST /auth/register (X-Tenant-Domain header)
  Body: { name, email?, phone?, password, role: "customer"|"driver" }
         ↓
Response: { token, user, role, tenant }
         ↓
persistTenantAuthSession() → localStorage
         ↓
Redirect to: /dashboard
```

### Flow 5: Admin Login

```
User visits: routeit.live/admin/login
         ↓
AuthView with mode="admin"
         ↓
API call: POST /platform/admin/auth/login
         ↓
Redirect to: /admin
```

### AuthRedirectGuard (Preventing Double Login Screens)

Wraps all `/login` and `/admin/login` routes. If an `AuthSession` exists in localStorage:

- **On tenant domain** → redirect to `/dashboard`
- **On main domain** → redirect to `/profile`

This ensures authenticated users never see a login form again until they explicitly log out.

---

## Session Management

### localStorage Keys

| Key | Value | Set by |
|-----|-------|--------|
| `routeit_auth_token` | Bearer token string | Both auth flows |
| `routeit_auth_user` | JSON `{ id, name, email, phone }` | Both auth flows |
| `routeit_auth_actor_type` | `merchant`, `platform_admin`, `tenant_customer`, `tenant_driver` | Both auth flows |
| `routeit_auth_tenant` | JSON `{ id, name, domain, role? }` | Both auth flows (when tenant context exists) |

### Actor Types

| actorType | Meaning | Login source |
|-----------|---------|-------------|
| `merchant` | Merchant owner | Main domain `/login` |
| `platform_admin` | RouteIT platform admin | Main domain `/admin/login` |
| `tenant_customer` | Customer of a merchant | Tenant subdomain `/login` |
| `tenant_driver` | Driver of a merchant | Tenant subdomain `/login` |

### Token Scoping (Backend)

- Platform tokens have the `platform` ability
- Tenant tokens have the `tenant:{tenant_id}` ability
- This prevents cross-tenant access

### Dashboard Role Labels

The `DashboardLayout` reads `actorType` from the session and displays:

| actorType | Label shown |
|-----------|-------------|
| `tenant_customer` | Customer |
| `tenant_driver` | Driver |
| `platform_admin` | Admin |
| default | Merchant |

---

## OTP Phone Verification

### How It Works

OTP verification is an **inline step during registration** on tenant subdomains. It is NOT a standalone login method — it verifies the phone number before the user completes signup.

### Prerequisites

1. Merchant has `allow_phone_login` enabled (so phone field appears in registration)
2. Merchant has configured an OTP provider with valid credentials
3. Both conditions met → `otp_enabled = true` in tenant auth config

### Verification Flow

```
Registration form → User enters phone number
         ↓
User clicks "Verify" button next to phone field
         ↓
Frontend: POST /auth/otp/send { phone } (X-Tenant-Domain header)
         ↓
Backend:
  1. Generate 6-digit OTP
  2. Store in cache: otp:{tenant_id}:{phone} (5-min TTL)
  3. Increment rate limit: otp_rate:{tenant_id}:{phone} (max 5/hour)
  4. Send via the requested channel (WhatsApp / Telegram)
         ↓
Frontend: Show 6-digit OTP input with 60s countdown timer
         ↓
User enters OTP code
         ↓
Frontend: POST /auth/otp/verify { phone, code } (X-Tenant-Domain header)
         ↓
Backend: Compare code against cache, delete on success
         ↓
Frontend: Show green checkmark "Confirmed", enable registration button
         ↓
User clicks "Create Account" → normal registration proceeds
```

### Rate Limiting

- Maximum **5 OTP requests per phone number per hour** per tenant
- Enforced via Laravel Cache with 1-hour TTL counter
- Exceeding limit returns: "Too many OTP requests. Please try again later."

### Verification channels

| Channel | API Used | Credentials Required |
|---------|----------|---------------------|
| **WhatsApp** | WhatsApp Cloud API (Meta), template message | Access token, Phone number ID, Template name, Language |
| **Telegram** | Telegram Gateway API (`sendVerificationMessage`) | Access token, (optional) Sender username |

Both channels deliver our own 6-digit code to the recipient's phone number, so the "enter phone → receive a code → type it back" flow is identical to the old SMS one. Providers use Laravel's `Http` client (no SDKs).

Credentials are **platform-level**: the super-admin configures WhatsApp + Telegram once (stored encrypted in `platform_settings.verification_config`, `encrypted:array`), and every merchant uses them. Merchants no longer bring their own provider — they just toggle phone login on. When both channels are configured the client lets the user pick; otherwise the sole configured channel is auto-selected.

---

## Merchant Settings

### Authentication Settings

Accessible at: `/dashboard/settings` → "Authentication" tab

| Setting | Description | Default |
|---------|-------------|---------|
| `allow_phone_login` | Whether customers/drivers can use phone + password to register/login | `false` |

When enabled:
- Phone becomes a required field in tenant registration
- Email becomes optional
- Phone + password login is available alongside email + password

When disabled:
- Email is required for tenant registration
- Phone field is hidden from login forms

### Verification credentials (platform-level)

Accessible at: `/admin/verification` (super-admin console only).

Routeit configures the WhatsApp Cloud API + Telegram Gateway accounts once for the whole platform:

**WhatsApp Cloud API**:
- Access token
- Phone number ID
- Template name
- Template language

**Telegram Gateway**:
- Access token
- Sender username (optional)

Credentials are:
- Transmitted over HTTPS
- Stored encrypted at rest (`platform_settings.verification_config`, Laravel `encrypted:array`)
- Never returned in raw form via API (the admin read endpoint exposes only `configured` / `has_access_token` flags)
- Write-preserving: leaving an access-token field blank on save keeps the stored value

Merchants no longer enter any verification credentials. Their Authentication tab shows a read-only status (which channels are available) and the phone-login toggle.

---

## CORS Configuration

**File**: `routeit-api/app/Http/Middleware/ApiCors.php`

### Static Origins (default, no env config needed)

```
https://routeit-two.vercel.app
https://routeit-main.vercel.app
https://routeit-staging.vercel.app
https://www.routeit.live
http://localhost:5173
http://127.0.0.1:5173
http://localhost:3000
http://127.0.0.1:3000
```

### Dynamic Origins

Any `*.routeit.live` subdomain is automatically allowed via regex matching:

```php
preg_match('/^https?:\/\/[a-z0-9]([a-z0-9-]*[a-z0-9])?\.routeit\.live$/i', $origin)
```

This means new tenant subdomains work immediately without CORS configuration.

### Custom Domains

For enterprise custom domains, add them to the `CORS_ALLOWED_ORIGINS` env variable (comma-separated) or extend the dynamic matching logic.

---

## API Endpoints Reference

### Public Endpoints (no auth required)

| Method | Path | Headers | Description |
|--------|------|---------|-------------|
| `GET` | `/auth/tenant-config` | `X-Tenant-Domain` | Get tenant's public auth config (name, allow_phone_login, otp_enabled) |
| `POST` | `/auth/login` | `X-Tenant-Domain` | Tenant customer/driver login |
| `POST` | `/auth/register` | `X-Tenant-Domain` | Tenant customer/driver registration |
| `POST` | `/auth/otp/send` | `X-Tenant-Domain` | Send OTP to phone number |
| `POST` | `/auth/otp/verify` | `X-Tenant-Domain` | Verify OTP code |
| `POST` | `/platform/auth/login` | — | Merchant owner login |
| `POST` | `/platform/auth/register` | — | Merchant owner registration |
| `POST` | `/platform/admin/auth/login` | — | Platform admin login |

### Authenticated Endpoints (Bearer token required)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/platform/merchant/auth-settings` | Get merchant's auth settings |
| `PUT` | `/platform/merchant/auth-settings` | Update allow_phone_login toggle |
| `PUT` | `/platform/merchant/otp-settings` | Legacy alias — returns current auth settings (verification is platform-level now) |
| `GET`/`PUT` | `/platform/admin/verification-credentials` | Super-admin: read (masked) / update platform WhatsApp + Telegram credentials |
| `GET` | `/platform/admin/merchants` | List all merchants (admin only) |
| `PATCH` | `/platform/admin/merchants/{id}/status` | Toggle merchant active status (admin only) |

### Common Headers

| Header | When used | Example |
|--------|-----------|---------|
| `X-Tenant-Domain` | All tenant-scoped requests | `fastdelivery.routeit.live` |
| `Authorization` | Authenticated requests | `Bearer eyJ0eXAi...` |
| `Content-Type` | POST/PUT/PATCH requests | `application/json` |
| `Accept` | All requests | `application/json` |

---

## File Map

### Frontend (`routeit/`)

```
services/
  auth.ts              ← All auth API calls (platform + tenant), session helpers
  tenant.ts            ← Domain detection, tenant auth config fetcher
  settings.ts          ← Merchant auth/OTP settings API client
  orders.ts            ← Orders API client

views/
  auth/
    AuthView.tsx       ← Merchant login/register (main domain)
    TenantAuthView.tsx ← Customer/driver login/register with OTP (tenant subdomain)
  dashboard/
    DashboardLayout.tsx ← Sidebar layout, role-based labels
    DashboardHome.tsx   ← Dashboard home
    SettingsView.tsx    ← Merchant settings (auth toggle, OTP provider config)
    OrdersView.tsx
    DeliveriesView.tsx
    DriversView.tsx
    CustomersView.tsx
    AnalyticsView.tsx
    PaymentsView.tsx
  admin/
    AdminLayout.tsx
    AdminDashboardView.tsx
    AdminMerchantsView.tsx
  landing/
    HomeView.tsx, PricingView.tsx, ... (landing pages)

App.tsx                ← Router with domain-aware routing + AuthRedirectGuard
```

### Backend (`routeit-api/`)

```
app/Domains/Identity/
  Http/Controllers/
    AuthController.php       ← Tenant login/register + public tenant config
    OtpController.php        ← OTP send/verify endpoints
  Services/
    TenantAuthService.php    ← Tenant auth logic (phone + email support)
    PlatformAuthService.php  ← Merchant/admin auth logic
    Otp/
      OtpProviderInterface.php     ← Channel contract
      WhatsAppOtpProvider.php      ← WhatsApp Cloud API implementation
      TelegramOtpProvider.php      ← Telegram Gateway implementation
      OtpNotConfiguredException.php← Thrown when the requested channel has no platform creds (→ 422)
      OtpService.php               ← Orchestration (generate, store, rate-limit, send, verify); reads platform creds
  Routes/
    api.php                  ← Tenant auth + OTP routes

app/Domains/Tenancy/
  Models/
    Tenant.php               ← Tenant model with encrypted OTP casts
  Http/Controllers/
    MerchantSettingsController.php ← Auth settings + OTP settings endpoints
  Services/
    MerchantSettingsService.php    ← Settings business logic
  Routes/
    api.php                  ← Merchant settings routes

app/Http/Middleware/
  ApiCors.php                ← CORS with dynamic *.routeit.live support
  ResolveTenant.php          ← Tenant resolution from X-Tenant-Domain header

database/migrations/
  2026_02_25_100000_add_auth_and_otp_settings_to_tenants_table.php
```

---

## Testing Guide

### Local Development

1. **Main domain experience**: Visit `http://localhost:5173` — detected as main domain
2. **Tenant subdomain**: You cannot test real subdomains locally without hosts file entries. Options:
   - Add `127.0.0.1 fastdelivery.localhost` to your hosts file
   - Use the Vercel preview URLs for testing

### Vercel Previews

| URL | Branch | Treated as |
|-----|--------|-----------|
| `routeit-main.vercel.app` | `main` | Main domain |
| `routeit-staging.vercel.app` | `staging` | Main domain |
| `routeit-two.vercel.app` | — | Main domain |

### Testing Tenant Auth Locally

Since localhost is treated as the main domain, to test tenant auth locally:

1. Add to your hosts file (`C:\Windows\System32\drivers\etc\hosts`):
   ```
   127.0.0.1  testmerchant.routeit.live
   ```
2. Visit `http://testmerchant.routeit.live:5173`
3. Domain detection will resolve this as a tenant subdomain
4. Ensure the API has a tenant with `domain = "testmerchant"`

### Testing OTP

1. As super-admin, go to `/admin/verification` and configure WhatsApp and/or Telegram credentials
2. In the merchant dashboard → Settings → Authentication, enable phone login
3. Visit the tenant subdomain `/login`, switch to signup
4. Enter a phone number, pick a channel (if both are configured), and click "Verify"
5. Check WhatsApp / Telegram on that phone for the code

### API Testing (curl examples)

```bash
# Get tenant auth config
curl -H "X-Tenant-Domain: fastdelivery.routeit.live" \
     -H "Accept: application/json" \
     http://routeit-api.test/api/auth/tenant-config

# Tenant customer registration
curl -X POST \
     -H "Content-Type: application/json" \
     -H "Accept: application/json" \
     -H "X-Tenant-Domain: fastdelivery.routeit.live" \
     -d '{"name":"John","email":"john@example.com","password":"secret123","role":"customer"}' \
     http://routeit-api.test/api/auth/register

# Tenant login (phone)
curl -X POST \
     -H "Content-Type: application/json" \
     -H "Accept: application/json" \
     -H "X-Tenant-Domain: fastdelivery.routeit.live" \
     -d '{"phone":"+1234567890","password":"secret123"}' \
     http://routeit-api.test/api/auth/login

# Send OTP
curl -X POST \
     -H "Content-Type: application/json" \
     -H "Accept: application/json" \
     -H "X-Tenant-Domain: fastdelivery.routeit.live" \
     -d '{"phone":"+1234567890"}' \
     http://routeit-api.test/api/auth/otp/send

# Verify OTP
curl -X POST \
     -H "Content-Type: application/json" \
     -H "Accept: application/json" \
     -H "X-Tenant-Domain: fastdelivery.routeit.live" \
     -d '{"phone":"+1234567890","code":"123456"}' \
     http://routeit-api.test/api/auth/otp/verify
```

---

## Future: Enterprise Custom Domains

The architecture already supports custom domains. Here's what's needed to productize it:

### Database Changes

```sql
ALTER TABLE tenants ADD COLUMN custom_domain VARCHAR(255) NULLABLE;
ALTER TABLE tenants ADD COLUMN plan ENUM('standard', 'enterprise') DEFAULT 'standard';
```

### Backend Changes

- Update `ResolveTenant` middleware to also look up tenants by `custom_domain`
- Add domain verification endpoint (DNS TXT record check)
- Add CORS entry for verified custom domains (or use env variable)

### Frontend Changes

- Domain detection already handles custom domains (the fallback case)
- Add "Custom Domain" settings section in merchant dashboard (enterprise plan only)
- DNS instruction UI for merchants

### Infrastructure

- Vercel: Add custom domains via API or dashboard
- SSL: Vercel handles this automatically for added domains
- DNS: Merchant creates CNAME record pointing to `cname.routeit.live`

### Differentiation

Custom domains don't change the authentication or feature set. The tenant's `plan` column controls feature access:

```php
// Backend feature gating
if ($tenant->plan === 'enterprise') {
    // Allow custom branding, remove RouteIT branding, higher limits, etc.
}
```

---

## Architecture Diagram

```
                    ┌─────────────────────────────────────────┐
                    │            User's Browser               │
                    └────────────────┬────────────────────────┘
                                     │
                    ┌────────────────┼────────────────────────┐
                    │                │                         │
              routeit.live    *.routeit.live        custom-domain.com
              (Main domain)   (Tenant subdomain)   (Enterprise tenant)
                    │                │                         │
                    └────────────────┼────────────────────────┘
                                     │
                         ┌───────────┴───────────┐
                         │  Frontend (React SPA)  │
                         │                        │
                         │  detectDomain()        │
                         │    ├─ isMainDomain?    │
                         │    │   → Landing +     │
                         │    │     AuthView      │
                         │    └─ isTenantDomain?  │
                         │        → TenantAuthView│
                         └───────────┬────────────┘
                                     │
                              API Requests
                         (X-Tenant-Domain header)
                                     │
                         ┌───────────┴────────────┐
                         │  Backend (Laravel API)  │
                         │                         │
                         │  ApiCors middleware      │
                         │       ↓                  │
                         │  ResolveTenant middleware│
                         │       ↓                  │
                         │  ┌─────────┬──────────┐ │
                         │  │Platform │  Tenant  │ │
                         │  │Auth     │  Auth    │ │
                         │  │(merchant│  (cust/  │ │
                         │  │ /admin) │  driver) │ │
                         │  └─────────┴──────────┘ │
                         │       ↓                  │
                         │  Sanctum Token           │
                         │  (scoped to tenant)      │
                         └──────────────────────────┘
```
