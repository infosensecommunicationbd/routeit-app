# Tenant login (customer/driver)

> Module: `auth` · Source: [views/auth/TenantLoginPage.tsx](../../../views/auth/TenantLoginPage.tsx) · Routes `/customer/login` and `/driver/login` (tenant subdomain) · Documented from current code

## Route(s)
- `/customer/login` — tenant subdomain (`<merchant>.routeit.live`); mounted in [App.tsx](../../../App.tsx) as `<TenantLoginPage tenantDomain={domainInfo.fullHost} role="customer" />` wrapped in `AuthRedirectGuard`.
- `/driver/login` — same subdomain; mounted as `<TenantLoginPage … role="driver" />`, also wrapped in `AuthRedirectGuard`.
- Guard: `AuthRedirectGuard` (in `App.tsx`) reads `getAuthSession()` synchronously; if a session already exists it renders `null` and (tenant branch) navigates to that actor's own portal home via `ACTOR_HOMES[session.actorType]` (falling back to `/dashboard`), so an already-signed-in customer/driver never sees the form and is no longer bounced to the merchant `/dashboard` where `ActorGuard` would force-log them out.

## Purpose
The dedicated sign-in form for a merchant's end users on that merchant's subdomain. One component serves both portals: the `role` prop (`'customer' | 'driver'`) selects copy, hero content, and the role value sent to the backend. Customers sign in to track orders and manage deliveries; drivers sign in to reach their delivery queue, routes, and earnings.

This is the current primary login UX for tenant users — it supersedes the legacy combined `TenantAuthView` / `TenantLoginView`, which still exist in the folder but are not wired to these routes.

## Layout & on-screen sections
Two-column `AuthPageShell` grid (`1.15fr / 0.85fr`, stacks on mobile):

- Left: `TenantHeroPanel` — merchant logo + name header (rendered via `TenantWorkspaceLink` "Portal home" link back to `/`), a hero image (`/assets/Images/Services/img036.jpg`), an "Active" status chip, a role badge (`"Driver portal"` / `"Customer portal"`), a heading (`Start delivering with <tenant>.` for drivers, `Welcome back to <tenant>.` for customers), a description, and a green-check feature list (`DRIVER_FEATURES` or `CUSTOMER_FEATURES`).
- Right: `AuthCard` containing the form:
  - Heading (`Driver sign in` / `Customer sign in`) + subtitle.
  - `ErrorAlert` (submit error), `UnverifiedEmailCard` (when email unverified), `LockoutBanner`, `AttemptsWarning` — conditional banners.
  - `SegmentedTabs` toggle between `Email` and `Phone`.
  - Email field (`AuthTextField`) or phone field (`CountryPhoneInput`), depending on the active tab. The phone field's dial code is pinned to the merchant's country (`useLockedPhoneCountryById` on the tenant config's `country_id`), matching sign-up and the merchant's add-driver form; a tenant with no country keeps a free picker.
  - Password field (`AuthPasswordInput`).
  - "Forgot password?" link → `/forgot-password?type=<role>` (role-aware, so the reset flow's back-link returns to the correct portal login).
  - `SubmitButton` labelled `Log in`.
  - Footer: "New here? Create account" → `/<role>/register`, plus a cross-link to the other portal ("Not a driver? Customer sign-in" ⇄ "Not a customer? Driver sign-in").
- A `TwoFactorChallengePrompt` modal renders as a sibling, shown only when a 2FA challenge is pending.

## Components used
- [TenantHeroPanel](../../../views/auth/components/TenantHeroPanel.tsx) — branded left panel with logo, hero image, badge, and feature bullets.
- [AuthCard / AuthPageShell](../../../views/auth/components/AuthCard.tsx) — card chrome and the two-column page shell; `AuthCard` shows an animated top progress bar while `isLoading`.
- [SegmentedTabs](../../../views/auth/components/SegmentedTabs.tsx) — email/phone method toggle.
- [AuthTextField](../../../views/auth/components/AuthTextField.tsx) — email input with inline error/hint/space-warning.
- [AuthPasswordInput](../../../views/auth/components/AuthPasswordInput.tsx) — password input with show/hide.
- [SubmitButton](../../../views/auth/components/SubmitButton.tsx) — brand-gradient submit; auto-disables while loading or locked out, renders `Locked (Ns)` during lockout.
- [Alerts](../../../views/auth/components/Alerts.tsx) — `ErrorAlert`, `LockoutBanner`, `AttemptsWarning`, `FieldError`.
- [TwoFactorChallengePrompt](../../../views/auth/TwoFactorChallengePrompt.tsx) — 2FA modal (see Dialogs).
- [CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx) — phone-login input.
- [UnverifiedEmailCard](../../../components/common/UnverifiedEmailCard.tsx) — unverified-email banner with resend action.
- [TenantWorkspaceLink](../../../components/common/TenantWorkspaceLink.tsx) — logo + "Portal home" link in the hero header slot.
- [SplashLoader](../../../components/common/SplashLoader.tsx) — full-screen loader during config fetch.
- Hooks from [authHooks.ts](../../../views/auth/hooks/authHooks.ts) — `useLockoutCountdown`, `useSpaceWarning`, `useTouchedFields`.

## Data & API
All calls go through [services/auth.ts](../../../services/auth.ts) and [services/tenant.ts](../../../services/tenant.ts). Base URL is `VITE_ROUTEIT_API_BASE_URL` (fallback `http://routeit-api.test/api`). Every tenant request sets the `X-Tenant-Domain: <tenantDomain>` header. Live API — no mock data.

- `GET /auth/tenant-config` — `fetchTenantAuthConfig(tenantDomain)`, fired once on mount; returns `{ tenant_name, tenant_domain, allow_phone_login, otp_enabled, logo_url }` used for branding (logo resolved via `resolveMerchantLogoUrl` from [services/settings.ts](../../../services/settings.ts)).
- `POST /auth/login` — `tenantLogin({ email | phone, password, tenantDomain, role })`. Body carries `role` so the backend rejects when the credential is valid but not a member in that role. On success returns a `TenantAuthPayload` (or `{ requires_2fa, challenge_token }`).
- `POST /auth/2fa/challenge` — `challengeTwoFactor(challengeToken, { code | recovery_code }, 'tenant', tenantDomain)` via `TwoFactorChallengePrompt`, exchanging the challenge token for the real session.
- `POST /auth/resend-verification-public` — `resendVerificationPublic(email, 'tenant', tenantDomain)` via `UnverifiedEmailCard`'s resend button.

No polling. On a verified login the page persists the session (`persistTenantAuthSession` → `localStorage` keys `routeit_auth_token`, `routeit_auth_user`, `routeit_auth_actor_type` = `tenant_<role>`, `routeit_auth_tenant`, `routeit_auth_session_at`) and hard-navigates with `window.location.assign(dashboardTarget)` (`/driver/dashboard` or `/customer/dashboard`).

## State & interactions
- `tenantConfig`, `configLoading`, `configError` — auth-config fetch lifecycle.
- `authMethod` (`'email' | 'phone'`), `loginData` (`{ email, phoneNumber }`), `password`.
- `isLoading`, `submitError` / `submitErrorCode`, `attemptsLeft`, `unverifiedEmail`, `twoFactorChallenge`.
- `lockoutSeconds` (countdown), `touched` (per-field blur tracking), `spaceWarning` (transient "no spaces" hint).
- `role` is the `role` prop with a defence-in-depth fallback: if the prop is missing, it derives from `window.location.pathname` (`/driver/` → driver, else customer).
- Email input runs `sanitizeEmailInput`; password strips whitespace (`replace(/\s/g, '')`); typing a space surfaces a transient space warning. Inline validation uses `validateEmail` / `validatePhone` (min 8-char password).
- Submit: blocks while locked out; client-validates the active method + password, focuses the first invalid field, then calls `tenantLogin`. If `response.role !== role` it refuses to persist and shows `This email is not registered as a <role> on this workspace.` (defence-in-depth on top of the server check).
- Error handling branches on `AuthError.code`: `ACCOUNT_LOCKED` starts the lockout countdown from `retryAfter`; `attempts_remaining` feeds `AttemptsWarning`; `INVALID_CREDENTIALS` re-focuses the password; `EmailNotVerifiedError` shows `UnverifiedEmailCard` instead of an error.
- On mount: `captureRefFromUrl()` stashes a `?ref=` referral code into `sessionStorage` (`routeit_driver_ref`) so a driver who lands on `/driver/login?ref=CODE` keeps the code when clicking through to register. First input auto-focuses on tab/config changes.

## Dialogs & modals
- [TwoFactorChallengePrompt](../../../views/auth/TwoFactorChallengePrompt.tsx) — fixed overlay shown when `tenantLogin` returns `requires_2fa: true` with a `challenge_token`. Captures a 6-digit TOTP code or a one-time recovery code (toggle link switches modes), calls `challengeTwoFactor` against `/auth/2fa/challenge`, and on success the page persists the returned payload and navigates to the dashboard. Cancel clears the challenge and returns to the form.

## Empty, loading & error states
- Loading config: returns `<SplashLoader />` (full screen) while `configLoading`.
- Config error: returns a centered card — `{configError}` plus "This merchant portal may not be configured yet. Contact your merchant administrator." (no form rendered).
- Submitting: `AuthCard` shows a pulsing top progress bar; `SubmitButton` reads `Processing...` and is disabled.
- Locked out: `LockoutBanner` shows a `M:SS` countdown; submit is blocked and the button reads `Locked (Ns)`.
- Unverified email: `UnverifiedEmailCard` replaces the generic error and offers "Resend verification email".

## File map
This page lives directly in `views/auth/` and composes shared pieces from `views/auth/components/`, `views/auth/hooks/`, and `components/common/`.

- `views/auth/TenantLoginPage.tsx` — this page (the form + role logic).
- `views/auth/TwoFactorChallengePrompt.tsx` — 2FA modal (shared with merchant + platform login).
- `views/auth/components/` — `TenantHeroPanel`, `AuthCard` (+`AuthPageShell`, `AuthCenteredShell`), `SegmentedTabs`, `AuthTextField`, `AuthPasswordInput`, `SubmitButton`, `Alerts`, `icons`, re-exported via `components/index.ts`.
- `views/auth/hooks/authHooks.ts` — `useLockoutCountdown`, `useSpaceWarning`, `useTouchedFields` (and `useOtpCountdown`, used elsewhere).
- `components/common/` — `CountryPhoneInput`, `UnverifiedEmailCard`, `TenantWorkspaceLink`, `SplashLoader`.
- Related (not used by this page but in the same folder): `TenantSignupPage.tsx` (the register target), `MerchantLoginPage.tsx` (merchant `/login`), and the legacy `TenantAuthView.tsx` / `TenantLoginView.tsx`.

## Notes
- Single component, two routes: behavior is fully driven by the `role` prop; there is no separate driver vs customer file.
- Sign-up is intentionally a separate route (`/<role>/register` → `TenantSignupPage`); this page only links to it.
- Although the `tenant-config` response carries `allow_phone_login` / `otp_enabled`, this page always renders both the Email and Phone tabs unconditionally (it does not gate the phone tab on `allow_phone_login` the way `TenantAuthView` does). The server still enforces what's actually permitted.
- The role re-check (`response.role !== role`) is deliberately redundant with the backend's role filter — a guard against a stale cached bundle dropping the `role` field and landing a user in the wrong portal.
- Successful login uses a hard `window.location.assign` (not React Router `navigate`) so the dashboard mounts with a fresh app shell after the session is written to `localStorage`.
