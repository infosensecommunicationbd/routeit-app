# Forgot password

> Module: `auth` · Source: [views/auth/ForgotPasswordView.tsx](../../../views/auth/ForgotPasswordView.tsx) · Route `/forgot-password` (apex + tenant subdomain) · Documented from current code

## Route(s)
- `/forgot-password` — apex routeit.live (`App.tsx:552`, rendered as `<ForgotPasswordView />` with no `tenantDomain`). Public, unguarded.
- `/forgot-password` — tenant subdomain (`App.tsx:395`, rendered as `<ForgotPasswordView tenantDomain={domainInfo.fullHost} />`). Public, unguarded.
- `?type=admin` query param flips the page into admin mode (back-link `/admin/login`, email-only, no channel toggle). Any other/absent `type` is treated as `merchant` (back-link `/login`).

## Purpose
Self-service password recovery for every Routeit actor. Merchants and platform admins reach it from the apex login screens; customers, drivers and tenant-side merchants reach it from a tenant subdomain. The page decides which reset endpoint family to call based on where it is hosted (`tenantDomain`), the `?type` param, and the tenant's auth config, then walks the user through request → verify → confirm without ever revealing whether the supplied email/phone is registered.

## Layout & on-screen sections
Rendered inside `AuthCenteredShell` → `AuthCard` (the centered, single-column auth card; `AuthCard` shows a top loading bar while `isLoading`). Top to bottom:

1. **Logo** — `/assets/Main_logo.png` linking to `/`.
2. **Channel toggle** (`SegmentedTabs`, Email / SMS) — only on a tenant subdomain for non-admin visitors, and only on the `input` step. Defaults to **SMS** on tenant subdomains (customers/drivers usually have only a phone); defaults to **Email** on apex and for admin.
3. **Flow body** — one of two branches:
   - **SMS branch** (`channel === 'sms'` on a tenant subdomain): the self-contained `SmsFlow` component (phone → OTP + new password → success).
   - **Email/phone branch** (everything else): a step machine (`InputStep` → either `EmailSentStep` or `OtpStep` → `SuccessStep`).

The email/phone branch is driven by `FlowStep = 'input' | 'otp' | 'email_sent' | 'success'`:
- `input` — `InputStep`: heading "Forgot password?", optional Email/Phone `SegmentedTabs` (apex/main-domain only — hidden for admin and for every tenant subdomain, where the channel toggle's SMS tab owns the phone path), an email field (`AuthTextField`) or `CountryPhoneInput`, and a submit button labelled "Send reset link" / "Send verification code".
- `otp` — `OtpStep`: "Reset password", a 6-digit `OtpCodeInput` with resend countdown, new + confirm `AuthPasswordInput` fields with an inline 5-item requirements grid, "Reset password" submit.
- `email_sent` — `EmailSentStep`: "Check your email" confirmation card, "Try a different email", "Back to login".
- `success` — `SuccessStep`: "Password reset!" card, "Back to login".

## Components used
Page-local steps (under [views/auth/forgotPassword/](../../../views/auth/forgotPassword)):
- [InputStep.tsx](../../../views/auth/forgotPassword/InputStep.tsx) — request form (email or phone).
- [OtpStep.tsx](../../../views/auth/forgotPassword/OtpStep.tsx) — phone-OTP verify + new password.
- [EmailSentStep.tsx](../../../views/auth/forgotPassword/EmailSentStep.tsx) — email-reset confirmation.
- [SuccessStep.tsx](../../../views/auth/forgotPassword/SuccessStep.tsx) — phone-reset success.
- [SmsFlow.tsx](../../../views/auth/forgotPassword/SmsFlow.tsx) — full tenant-only SMS reset flow (its own `phone | otp | success` state machine).

Shared auth primitives (from [views/auth/components/index.ts](../../../views/auth/components/index.ts)):
- `AuthCenteredShell`, `AuthCard` ([components/AuthCard.tsx](../../../views/auth/components/AuthCard.tsx)) — page shell + card with loading bar.
- `SegmentedTabs` ([components/SegmentedTabs.tsx](../../../views/auth/components/SegmentedTabs.tsx)) — channel and method toggles.
- `AuthTextField`, `AuthPasswordInput`, `OtpCodeInput`, `SubmitButton`, `ErrorAlert`, `CheckCircleIcon`, `PasswordStrengthBar`, `PasswordRequirementsList`.
- [components/common/CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx) — country-code phone entry.

Hooks ([views/auth/hooks/authHooks.ts](../../../views/auth/hooks/authHooks.ts)): `useOtpCountdown`, `useSpaceWarning`, `useTouchedFields`.

Validation helpers ([utils/authValidation.ts](../../../utils/authValidation.ts)): `validateEmail`, `validatePhone`, `evaluatePasswordStrength`, `sanitizeEmailInput`, `describeAuthError`, `AUTH_ERROR_CODES`.

## Data & API
All endpoints are `POST`, JSON, against `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`). Calls live in [services/auth.ts](../../../services/auth.ts); tenant calls send `X-Tenant-Domain`. This page has no polling — the only timer is the 60-second OTP resend countdown (client-side).

Config (on tenant subdomains only):
- `fetchTenantAuthConfig(tenantDomain)` → `GET /auth/tenant-config` ([services/tenant.ts](../../../services/tenant.ts)) — returns `tenant_name`, `allow_phone_login`, `otp_enabled`. Used to set the tenant display name and decide whether the email/phone method toggle is shown.

Email/phone branch:
- Request: `tenantForgotPassword` → `POST /auth/forgot-password` (tenant) or `platformForgotPassword` → `POST /platform/auth/forgot-password` (apex). Response `{ method: 'email' | 'phone', expires_in? }` decides the next step (`phone` → `otp`, else → `email_sent`).
- Confirm (phone path): `tenantResetPassword` → `POST /auth/reset-password` or `platformResetPassword` → `POST /platform/auth/reset-password`, posting `{ phone, code, password }`.
- Resend: re-calls the same forgot-password endpoint with just `{ phone }`.

SMS branch (tenant-only, `SmsFlow`):
- Request: `requestTenantPasswordResetSms(phone)` → `POST /auth/tenant/forgot-password/sms`. Always returns an opaque success (never reveals registration); rate-limited 5/hour/phone server-side, a 429 surfaces the server message.
- Verify/confirm: `verifyTenantPasswordResetSms({ phone, code, new_password })` → `POST /auth/tenant/forgot-password/sms/verify`. On success the backend revokes all other sessions for the user.

The page imports `tenantForgotPassword`, `tenantResetPassword`, `platformForgotPassword`, `platformResetPassword`; `SmsFlow` imports `requestTenantPasswordResetSms`, `verifyTenantPasswordResetSms`. All live against the real API (no mock data).

## State & interactions
Page-level state: `channel` (`email`/`sms`), `method` (`email`/`phone`), `email`, `phone`, `step`, `isLoading`, `error`, `otpCode`, `otpCountdown`, `newPassword`, `confirmPassword`, plus `tenantConfig`/`configLoading`, `touched` and `spaceWarning`.

- **Channel toggle** (`showChannelToggle = tenantDomain && !isAdmin`): swaps the entire body between `SmsFlow` and the email/phone step machine; only visible on the `input` step.
- **Method toggle** (`InputStep`, `showMethodToggle = !isAdmin && !isTenant`): apex/main-domain only — switches the request field between email and phone. On tenant subdomains it is hidden (the channel toggle's SMS tab owns the phone path), so the Email channel always submits email. The request copy is driven off the visible `method`, not the tenant's phone capability.
- **Input sanitation**: emails run through `sanitizeEmailInput`; password fields strip spaces and raise a transient `spaceWarning`; live `emailError`/`emailHint`/`phoneError` derive from `validateEmail`/`validatePhone`.
- **OTP step**: submit is disabled until the code is 6 digits, the password passes `evaluatePasswordStrength`, and confirm matches. A 60s resend countdown blocks re-sends.
- **Errors**: `AuthError` codes are humanized via `describeAuthError`; `SmsFlow` specially surfaces 429 / rate-limit / too-many-attempts messages and otherwise shows a generic failure.
- **Back navigation**: every step links back to `backLink` (`/admin/login` when `?type=admin`, else `/login`); the OTP step also has an inline "Back" that resets the code/password fields.

This page has no edit-mode (amber), bulk actions, view-mode toggles, table, or map.

## Dialogs & modals
None. Every state is rendered inline inside the single auth card — there are no launched dialogs or modals.

## Empty, loading & error states
- **Config loading** (tenant subdomain only): while `fetchTenantAuthConfig` resolves, the whole page renders a centered spinner on a `mesh-gradient` background (apex skips this — `configLoading` starts `false` with no `tenantDomain`).
- **Submitting**: `AuthCard` shows a loading bar; submit buttons show their `loadingLabel` ("Sending..." / "Resetting...") and are disabled.
- **Errors**: shown via `ErrorAlert` at the top of each form; dismissible. Network failures map to `NETWORK_ERROR`; a failed tenant-config fetch is swallowed (`.catch(() => {})`) and the page falls back to the `tenant_name` default `"Routeit"` and email-only behavior.
- No "empty list" concept applies (single form, not a data view).

## File map
```
views/auth/
  ForgotPasswordView.tsx        # page: channel/method routing + email/phone step machine
  forgotPassword/
    InputStep.tsx               # step 'input' — request reset (email or phone)
    OtpStep.tsx                 # step 'otp' — verify code + set new password
    EmailSentStep.tsx           # step 'email_sent' — email confirmation card
    SuccessStep.tsx             # step 'success' — phone-reset success card
    SmsFlow.tsx                 # tenant-only SMS flow (own phone/otp/success states)
  components/                   # shared auth primitives (AuthCard, SegmentedTabs, OtpCodeInput, ...)
  hooks/authHooks.ts            # useOtpCountdown, useSpaceWarning, useTouchedFields
```
There are no `dialogs/`, `filters/`, `main/`, or `tabs/` subfolders for this page.

## Notes
- The default reset channel is intentionally **SMS** on tenant subdomains (non-admin) — most customers/drivers have only a phone. Admin and apex visitors stay on the email flow with no channel toggle.
- The SMS request endpoint deliberately returns the same opaque success regardless of whether the phone exists; the UI surfaces a generic "If that phone is registered, you'll receive a code shortly." message and only escalates on rate-limit (429).
- `InputStep` deliberately does **not** default `method` to `phone` even when the tenant allows phone login — on a tenant subdomain the SMS channel owns the phone path, so the Email tab must stay on the email field.
- TODO(i18n): `SmsFlow` notes its user-visible strings are not yet wrapped in `t()` — the merchant auth surface sits outside the `useTranslator()` provider tree (see the header comment in [SmsFlow.tsx](../../../views/auth/forgotPassword/SmsFlow.tsx)).
- Token-link email resets land on a separate page ([views/auth/ResetPasswordView.tsx](../../../views/auth/ResetPasswordView.tsx) at `/reset-password`); this page only triggers the email send, it does not consume the emailed token.
