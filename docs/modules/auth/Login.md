# Login

> Module: `auth` · Source: [views/auth/LoginView.tsx](../../../views/auth/LoginView.tsx) · Routes `/login` + `/admin/login` · Documented from current code

## Route(s)
- `/login` — apex domain (`routeit.live`), partner/merchant-owner login. Mounted as `<LoginView type="merchant" />` and wrapped in `<AuthRedirectGuard>` (see [App.tsx](../../../App.tsx) ~L537). On success it `window.location.assign(platformPostLoginDestination())` — a merchant-owner with a tenant domain is sent to `https://<tenant.domain>/dashboard`, otherwise `/profile`.
- `/admin/login` — apex domain, SaaS-admin login. Mounted as `<LoginView type="merchant" mode="admin" />`, also wrapped in `<AuthRedirectGuard>`; on success it `window.location.assign('/admin')` (see [App.tsx](../../../App.tsx) ~L547).
- Guard: `<AuthRedirectGuard>` (in [App.tsx](../../../App.tsx) ~L314) renders `null` and redirects away if a session already exists, so a logged-in user never sees this page.

Note: this page is the **platform/apex** login only. Tenant-subdomain logins use different components — merchant-on-subdomain is [MerchantLoginPage.tsx](../../../views/auth/MerchantLoginPage.tsx), customer/driver are [TenantLoginView.tsx](../../../views/auth/TenantLoginView.tsx) / [TenantAuthView.tsx](../../../views/auth/TenantAuthView.tsx).

## Purpose
`LoginView` is the apex sign-in screen for the two non-tenant actor types: the partner / merchant-owner account (the company that owns a Routeit workspace) and the platform SaaS admin. It authenticates an email-or-phone + password credential, handles a 2FA challenge step, surfaces lockout / remaining-attempt warnings, and routes the user onward to their workspace dashboard, `/profile`, or `/admin`. A merchant whose business has no running free trial or paid plan — a brand-new account, or one whose trial or subscription ended — is taken to the **Choose a plan** page instead of the dashboard.

The same component renders two visually distinct layouts off the `mode` prop: a full marketing split-panel (`merchant`) and a centered minimal card (`admin`).

## Layout & on-screen sections

### Merchant mode (`/login`)
Renders inside `AuthPageShell` (mesh-gradient full-screen, `max-w-6xl`, 2-column grid):
- **Left — `BrandHeroPanel`**: Routeit logo (links to `/`), a hero image with a "Delivery network / Always active" caption, an "Routeit access" pill, the heading "Fast login for every delivery journey.", three feature bullets, three stat tiles (`5K+ Active teams`, `96% On-time rate`, `30+ Languages`), and a "Trusted by 5,000+ delivery teams" avatar/star strip. Static marketing copy.
- **Right — `AuthCard`**: a thin animated brand-gradient progress bar shows along the top while `isLoading`. Inside:
  - Eyebrow `{accountLabel} account` (`Partner` for merchant, `User` for `type='user'`), heading "Welcome back", subtitle "Sign in to continue with Routeit."
  - The form: dismissible `ErrorAlert`, `UnverifiedEmailCard` (when email is unverified), `LockoutBanner`, `AttemptsWarning`.
  - `SegmentedTabs` toggling **Email / Phone** input.
  - Email field (`AuthTextField`) or phone field (`CountryPhoneInput`), then password (`AuthPasswordInput`).
  - Right-aligned "Forgot password?" link → `/forgot-password?type=<type>`.
  - `SubmitButton` ("Sign in").
  - Footer: "New here? Create account" → `/signup`.
- `TwoFactorChallengePrompt` modal (rendered as a sibling, only visible when a challenge token is set).

### Admin mode (`/admin/login`)
Renders inside `AuthCenteredShell` (centered, `max-w-md`). A single `AuthCard` with a centered Routeit logo (→ `/`), "Admin login" heading, "Sign in to the admin dashboard." subtitle, then the form: `ErrorAlert` + `LockoutBanner` + `AttemptsWarning`, an **email-only** `AuthTextField` (no Email/Phone tabs, no phone option), `AuthPasswordInput`, a "Forgot password?" link → `/forgot-password?type=admin`, and the `SubmitButton`. No `BrandHeroPanel`, no `SegmentedTabs`, no signup footer, no `UnverifiedEmailCard`, and **no 2FA prompt** (admin login uses `platformAdminLogin`, which does not branch on `requires_2fa`).

## Components used
- [BrandHeroPanel](../../../views/auth/components/BrandHeroPanel.tsx) — merchant-mode marketing left panel.
- [AuthCard, AuthPageShell, AuthCenteredShell](../../../views/auth/components/AuthCard.tsx) — card chrome + page shells.
- [SegmentedTabs](../../../views/auth/components/SegmentedTabs.tsx) — Email/Phone toggle (merchant mode only).
- [AuthTextField](../../../views/auth/components/AuthTextField.tsx) — labeled email input with inline error/hint/space-warning.
- [AuthPasswordInput](../../../views/auth/components/AuthPasswordInput.tsx) — password field with show/hide.
- [SubmitButton](../../../views/auth/components/SubmitButton.tsx) — gradient submit; auto-disables while loading or locked, and renders `Locked (Ns)` during lockout.
- [Alerts](../../../views/auth/components/Alerts.tsx) — `ErrorAlert`, `LockoutBanner`, `AttemptsWarning`, `FieldError`.
- [CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx) — phone input with country picker (merchant phone tab).
- [UnverifiedEmailCard](../../../components/common/UnverifiedEmailCard.tsx) — amber "verify your email" card with a resend button.
- [TwoFactorChallengePrompt](../../../views/auth/TwoFactorChallengePrompt.tsx) — 2FA modal.
- Hooks from [authHooks.ts](../../../views/auth/hooks/authHooks.ts) — `useLockoutCountdown`, `useTouchedFields`, `useSpaceWarning`.
- Validation helpers from [utils/authValidation](../../../utils/authValidation.ts) — `validateEmail`, `validatePhone`, `sanitizeEmailInput`, `focusFirstInvalid`, `describeAuthError`, `AUTH_ERROR_CODES`.

## Data & API
All calls go through [services/auth.ts](../../../services/auth.ts) against `API_BASE_URL` (`VITE_ROUTEIT_API_BASE_URL`, default `http://routeit-api.test/api`). This is a live REST API, not mock data. Every response is unwrapped through the standard `{ success, data, message, error_code }` envelope; failures throw an `AuthError` carrying a stable `error_code`.

- **Merchant login** → `platformLogin()` → `POST /platform/auth/login` (body: `email` | `phone`, `password`). Uses `requestWithVerificationCheck`, so a `403` with `data.needs_verification` is thrown as `EmailNotVerifiedError`.
- **Admin login** → `platformAdminLogin()` → `POST /platform/admin/auth/login` (body: `email` | `phone`, `password`).
- **2FA challenge** (merchant only) → `challengeTwoFactor()` → `POST /platform/auth/2fa/challenge` with `Authorization: Bearer <challenge_token>` and body `{ code }` or `{ recovery_code }`. Returns the full session payload.
- **Resend verification** (from `UnverifiedEmailCard`) → `resendVerificationPublic()` → `POST /platform/auth/resend-verification-public` (body: `email`).

Session persistence: `persistAuthSession(payload)` writes `routeit_auth_token` / `_user` / `_actor_type` / `_session_at` (+ optional `routeit_auth_tenant`) to `localStorage`, and writes the cross-subdomain SSO cookie (`routeit_sso`, scoped to `.routeit.live`) when `payload.sso_token` is present.

No polling — these are one-shot request/response calls.

## State & interactions
- `authMethod: 'email' | 'phone'` — driven by `SegmentedTabs` (merchant only; admin is email-only). Switching it (or toggling admin mode) re-focuses the first input via a `useEffect`.
- `loginData { email, phoneNumber }`, `password` — controlled fields. `sanitizeEmailInput` strips email input; password change strips all whitespace; a space in either triggers a 3s `spaceWarning`.
- `touched` (via `useTouchedFields`) gates when inline field errors render; live validation comes from `validateEmail` / `validatePhone` and a client-side `password.length < 8` check.
- `handleSubmit`: blocks while `lockoutSeconds > 0`; client-validates the active field + password, calls `focusFirstInvalid` and shows "Please fix the highlighted fields and try again." if invalid; otherwise sets `isLoading` and calls the appropriate login service.
- On `requires_2fa` + `challenge_token` in the response → opens `TwoFactorChallengePrompt` (does **not** persist a session yet). Otherwise `persistAuthSession` + `onSuccess()`.
- Error branching:
  - `EmailNotVerifiedError` → renders `UnverifiedEmailCard` (no generic error alert).
  - `AuthError` with `ACCOUNT_LOCKED` + `retryAfter` → starts the `useLockoutCountdown` timer (drives `LockoutBanner` + disabled `SubmitButton`).
  - `extra.attempts_remaining` → drives `AttemptsWarning` (shows only when `0–2` remaining and not locked).
  - `INVALID_CREDENTIALS` → focuses the password field.
- Deep-links out: "Forgot password?" → `/forgot-password?type=<type|admin>`; "Sign up" → `/signup`; logos → `/`.
- No view-mode toggles, bulk actions, or amber edit-mode on this page.

## Dialogs & modals
- **`TwoFactorChallengePrompt`** ([TwoFactorChallengePrompt.tsx](../../../views/auth/TwoFactorChallengePrompt.tsx)) — full-screen overlay shown after a `requires_2fa` login response (merchant mode only here; the component is shared with the tenant login pages). Captures a 6-digit TOTP code, with a toggle to enter a one-time recovery code instead. On verify it calls `challengeTwoFactor(...)` (`context='platform'`), and the parent's `onVerified` persists the returned session and calls `onSuccess()`. Cancel clears the challenge token and returns to the form.

## Empty, loading & error states
- **Loading**: `isLoading` disables the `SubmitButton` (shows "Processing..."), and `AuthCard` shows a thin animated brand-gradient bar at its top edge.
- **Lockout**: when `lockoutSeconds > 0`, `LockoutBanner` shows "Account temporarily locked" with an `m:ss` countdown, and the submit button reads `Locked (Ns)` and is disabled.
- **Attempts warning**: `AttemptsWarning` shows "N attempt(s) remaining…" (or "No attempts remaining…") when the API returns `attempts_remaining` between 0 and 2.
- **Unverified email**: `UnverifiedEmailCard` replaces the generic error path, offering "Resend verification email".
- **Generic error**: any other `AuthError` / network failure renders a dismissible `ErrorAlert` with a humanized message from `describeAuthError`.
- No empty-data state — this is a credential form, not a data view.

## File map
This page lives in the shared `views/auth/` folder and composes the common auth kit:

- `views/auth/`
  - `LoginView.tsx` — this page (merchant + admin login).
  - `MerchantLoginPage.tsx` — separate tenant-subdomain merchant login (not this route).
  - `TenantLoginView.tsx` / `TenantAuthView.tsx` / `TenantLoginPage.tsx` — tenant customer/driver auth.
  - `AuthView.tsx` — older combined login+signup variant (still imported in `App.tsx` for some routes).
  - `TwoFactorChallengePrompt.tsx` — 2FA modal shared by all login surfaces.
  - `hooks/authHooks.ts` — `useLockoutCountdown`, `useTouchedFields`, `useSpaceWarning`, `useOtpCountdown`.
  - `components/` — `AuthCard.tsx`, `AuthTextField.tsx`, `AuthPasswordInput.tsx`, `SegmentedTabs.tsx`, `SubmitButton.tsx`, `BrandHeroPanel.tsx`, `Alerts.tsx`, `icons.tsx`, `index.ts` (barrel), plus signup-only pieces (`PasswordStrength.tsx`, `TermsCheckbox.tsx`, `OtpCodeInput.tsx`, `PhoneVerificationField.tsx`, `VerificationSentCard.tsx`, `TenantHeroPanel.tsx`).
  - `forgotPassword/` — steps for the separate `/forgot-password` flow (not launched from this page).

## Notes
- One component, two layouts: the `mode` prop forks the whole render (`AuthCenteredShell` admin card vs `AuthPageShell` split panel). The `type` prop only changes the eyebrow label (`Partner` vs `User`) and the `?type=` query on the forgot-password link.
- The admin path deliberately omits the Email/Phone tabs (email-only) and the 2FA prompt; `platformAdminLogin` does not return/handle `requires_2fa` in this view.
- `AuthView.tsx` contains a near-identical login form merged with signup; `LoginView.tsx` is the trimmed login-only screen actually wired to `/login` and `/admin/login` in `App.tsx`. Treat `LoginView` as the source of truth for these two routes.
- The SSO cookie + `persistAuthSession` mean a successful apex login can carry a merchant-owner straight to their tenant subdomain dashboard via `platformPostLoginDestination()`.
- No `TODO(api)` gaps in this view — all four endpoints it touches are implemented in `services/auth.ts`.
