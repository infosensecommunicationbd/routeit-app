# Merchant login (tenant)

> Module: `auth` · Source: [views/auth/MerchantLoginPage.tsx](../../../views/auth/MerchantLoginPage.tsx) · Route: `/login` on a tenant subdomain · Documented from current code

## Route(s)
- `/login` — tenant subdomain only (e.g. `merchant-name.routeit.live`). Mounted in [App.tsx](../../../App.tsx) inside the `domainInfo.isTenantDomain` branch, wrapped in `<AuthRedirectGuard>` (an already-authenticated actor is bounced to their home before this renders). The page receives `tenantDomain={domainInfo.fullHost}` as a prop. The apex `routeit.live` domain does not expose this page — it uses the platform login at `/login` there instead.

## Purpose
The portal where a merchant owner signs in to manage their own workspace (storefront/dashboard) on their tenant subdomain. It is distinct from the customer/driver tenant login (`/customer/login`, `/driver/login`) and from the platform owner login on the apex domain.

On submit it calls the tenant merchant login endpoint; only a user whose backend `role` resolves to `merchant` is allowed through. After success it persists the tenant session and hard-navigates to `/dashboard`.

## Layout & on-screen sections
Top to bottom, inside a centered `max-w-md` card (`AuthCard`) on a `mesh-gradient` background:

1. **Workspace header** — `TenantWorkspaceLink` (logo or initial + tenant name, links to `/`), heading "Merchant sign in", subtitle "Sign in to manage {tenantName}".
2. **Wrong-workspace banner** (conditional) — amber `WrongWorkspaceBanner` shown when the backend says the owner belongs to a different domain; renders the correct domain as a link plus a "Go to my workspace" button.
3. **Form** (`<form noValidate>`):
   - `ErrorAlert` (dismissible) for submit-level errors.
   - `UnverifiedEmailCard` (conditional) when the email isn't verified, with a resend button.
   - `LockoutBanner` (conditional countdown) and `AttemptsWarning` (conditional, when 0–2 attempts remain).
   - `SegmentedTabs` Email/Phone toggle — only rendered when `tenantConfig.allow_phone_login` is true.
   - Email field (`AuthTextField`, `autoComplete="username"`) **or** phone field (`CountryPhoneInput`) depending on `authMethod`.
   - Password field (`AuthPasswordInput`, show/hide toggle, strips spaces on input).
   - "Forgot password?" link to `/forgot-password`.
   - `SubmitButton` labelled "Sign in" (shows lockout countdown / loading state).
4. **Footer line** — "Not a merchant? Use the customer or driver portal." linking to `/customer/login` and `/driver/login`.
5. **Two-factor modal** — `TwoFactorChallengePrompt` overlay, opened when login returns `requires_2fa`.

## Components used
- [TenantWorkspaceLink](../../../components/common/TenantWorkspaceLink.tsx) — logo/name header linking to portal home `/`.
- [CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx) — phone entry when phone login is allowed.
- [UnverifiedEmailCard](../../../components/common/UnverifiedEmailCard.tsx) — amber card with "Resend verification email" (calls `resendVerificationPublic`).
- [SplashLoader](../../../components/common/SplashLoader.tsx) — full-screen brand spinner shown while tenant config loads.
- [TwoFactorChallengePrompt](../../../views/auth/TwoFactorChallengePrompt.tsx) — 2FA code / recovery-code modal.
- Shared auth primitives from [views/auth/components/index.ts](../../../views/auth/components/index.ts): `AuthCard`, `AuthTextField`, `AuthPasswordInput`, `SegmentedTabs`, `SubmitButton`, and the alert set `ErrorAlert` / `LockoutBanner` / `AttemptsWarning` / `FieldError` ([Alerts.tsx](../../../views/auth/components/Alerts.tsx)).
- Hooks `useLockoutCountdown` and `useTouchedFields` from [views/auth/hooks/authHooks.ts](../../../views/auth/hooks/authHooks.ts).
- Validation helpers from [utils/authValidation.ts](../../../utils/authValidation.ts): `validateEmail`, `validatePhone`, `sanitizeEmailInput`, `focusFirstInvalid`, `describeAuthError`, `AUTH_ERROR_CODES`.
- `WrongWorkspaceBanner` — small banner component defined inline at the bottom of `MerchantLoginPage.tsx`.

This page has no `DataTable` / `MapContainer` / `EmptyState` / `InlineLoader` usage.

## Data & API
All calls go through [services/auth.ts](../../../services/auth.ts) and [services/tenant.ts](../../../services/tenant.ts) against `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`). All live (no mock data). No polling — every call is request/response on user action or mount.

- **On mount** — `fetchTenantAuthConfig(tenantDomain)` → `GET /auth/tenant-config` (header `X-Tenant-Domain`). Returns `{ tenant_name, tenant_domain, allow_phone_login, otp_enabled, logo_url }`. If `allow_phone_login`, the default `authMethod` flips to `phone`.
- **On submit** — `tenantMerchantLogin({ email|phone, password, tenantDomain })` → `POST /auth/merchant/login` (header `X-Tenant-Domain`). Special 403 handling: `needs_verification` → `EmailNotVerifiedError`; `correct_domain` → `WrongWorkspaceError`.
- **Logo resolution** — `resolveMerchantLogoUrl(config.logo_url)` from [services/settings.ts](../../../services/settings.ts) turns a relative storage path into an absolute URL.
- **2FA exchange** (inside the modal) — `challengeTwoFactor(challengeToken, { code | recovery_code }, 'tenant', tenantDomain)` → `POST /auth/2fa/challenge` (Bearer challenge token + `X-Tenant-Domain`).
- **Verification resend** (inside `UnverifiedEmailCard`) — `resendVerificationPublic(email, 'tenant', tenantDomain)` → `POST /auth/resend-verification-public`.

On success the session is stored via `persistTenantAuthSession(response)` (writes `routeit_auth_token`, `routeit_auth_user`, `routeit_auth_actor_type = tenant_merchant`, `routeit_auth_tenant`, plus the SSO cookie/token for `role === 'merchant'`), then `window.location.assign('/dashboard')`.

## State & interactions
- `tenantConfig` / `configLoading` / `configError` — loaded once per `tenantDomain`.
- `authMethod` (`'email' | 'phone'`), `loginData` (`{ email, phoneNumber }`), `password` (spaces stripped on change).
- `isLoading`, `submitError` (+ hidden `submitErrorCode`), `attemptsLeft`, `lockoutSeconds` (1s countdown via `useLockoutCountdown`).
- `wrongWorkspace`, `unverifiedEmail`, `twoFactorChallenge` — each gates a conditional UI block.
- `touched` field-tracking (`useTouchedFields`) so inline errors only show after blur/submit; `firstInputRef` auto-focuses the active field after config load and on tab switch.
- **Submit guard** — blocked while `lockoutSeconds > 0`; client-side required-field validation runs first and `focusFirstInvalid` jumps to the first bad field.
- **Role enforcement** — the response `role` is trusted; anything other than `merchant` is rejected with an "not a merchant on this workspace" error rather than persisting the session (see the load-bearing comment at lines 126–137 — previously this hard-coded `role: 'merchant'`, which let non-merchant tokens briefly into a broken dashboard).
- **Error branching** — `EmailNotVerifiedError` → unverified card; `WrongWorkspaceError` → workspace banner; `ACCOUNT_LOCKED` `AuthError` → start lockout countdown from `retryAfter`; `INVALID_CREDENTIALS` → refocus the password field; `attempts_remaining` populates `attemptsLeft`.

## Dialogs & modals
- **`TwoFactorChallengePrompt`** ([source](../../../views/auth/TwoFactorChallengePrompt.tsx)) — full-screen modal opened when `tenantMerchantLogin` returns `requires_2fa` + `challenge_token`. Captures a 6-digit TOTP code or a one-time recovery code, calls `challengeTwoFactor` to exchange the challenge token for a session. On `onVerified` the page persists with `role: 'merchant'` forced and navigates to `/dashboard`; on cancel it clears the challenge and returns to the form.
- **`WrongWorkspaceBanner`** — not a modal; an inline amber panel (defined in this file) shown above the form when the owner is on the wrong subdomain.

## Empty, loading & error states
- **Loading config** — returns `<SplashLoader />` (full-screen brand spinner) while `configLoading`.
- **Config error** — returns a standalone centered card: red `{configError}` message plus "This merchant portal may not be configured yet." (no form rendered).
- **Submitting** — `AuthCard` shows a top progress bar (`isLoading`), and `SubmitButton` switches to its loading/locked label and disables.
- **Auth failures** — surfaced through `ErrorAlert`, `LockoutBanner`, `AttemptsWarning`, `UnverifiedEmailCard`, or `WrongWorkspaceBanner` depending on the error class (see State & interactions).

## File map
This is a single-file page composing shared auth primitives; it owns no `dialogs/` or `filters/` subfolder of its own. Relevant siblings under `views/auth/`:

- `MerchantLoginPage.tsx` — this page (+ inline `WrongWorkspaceBanner`).
- `TwoFactorChallengePrompt.tsx` — shared 2FA modal (also used by tenant customer/driver and platform login).
- `hooks/authHooks.ts` — `useLockoutCountdown`, `useTouchedFields` (and `useOtpCountdown`, `useSpaceWarning` used elsewhere).
- `components/` — shared building blocks: `AuthCard.tsx`, `AuthTextField.tsx`, `AuthPasswordInput.tsx`, `SegmentedTabs.tsx`, `SubmitButton.tsx`, `Alerts.tsx`, `icons.tsx`, re-exported via `components/index.ts`.

Cross-folder dependencies live in `components/common/` (`TenantWorkspaceLink`, `CountryPhoneInput`, `UnverifiedEmailCard`, `SplashLoader`) and `services/` (`auth.ts`, `tenant.ts`, `settings.ts`), with shared validation in `utils/authValidation.ts`.

## Notes
- Current design trusts the backend `role`; do not reintroduce a hard-coded `role: 'merchant'` on the initial login persist path (the 2FA `onVerified` path intentionally forces `role: 'merchant'` since the tenant 2FA challenge returns the owner payload).
- The Email/Phone segmented toggle only appears when `tenant-config` returns `allow_phone_login: true`; otherwise the page is email-only.
- Session persistence is wrapped against private-mode `localStorage` quota errors inside `persistAuthSession`, but `persistTenantAuthSession` (used here) writes directly — a private-mode quota failure on tenant login would surface as an unhandled write.
- No TODO(api) gaps: every endpoint this page references exists in `services/auth.ts` / `services/tenant.ts`.
