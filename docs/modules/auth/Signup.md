# Signup

> Module: `auth` · Source: [views/auth/SignupView.tsx](../../../views/auth/SignupView.tsx) · Route `/signup` (apex, merchant register) · Documented from current code

## Route(s)
- `/signup` — apex domain (routeit.live). Wrapped in `<AuthRedirectGuard>` (already-authenticated users are bounced away). Mounted in [App.tsx](../../../App.tsx) as `<SignupView type="merchant" onSuccess={…} />`; on success it calls `window.location.assign(platformPostLoginDestination())`.
- `/start-free` and `/get-started` both `<Navigate to="/signup" replace />` — aliases that land here.

## Purpose
Public self-serve registration for a new merchant (delivery business owner) on the Routeit platform. The signup form collects the company, the owner's name, a contact channel (email or phone), the country, and a password, then calls the platform register endpoint to create the merchant tenant + owner account.

`SignupView` is parameterized by `type: 'user' | 'merchant'`, but the only route that mounts it passes `type="merchant"`. The `type` value only affects the small "Partner account" / "User account" eyebrow label and the `?type=` query string on the inline "reset your password" link. The page renders a single self-contained form (no multi-step wizard).

## Layout & on-screen sections
Two-column split rendered inside `AuthPageShell` (`grid lg:grid-cols-[1.15fr_0.85fr]`):

- Left: `BrandHeroPanel` — Routeit logo (links to `/`), a hero image (`/asset/images/img005.jpg`), a "Delivery network / Always active" caption, a "Routeit access" pill, the heading "Start your delivery journey today.", a description, three feature bullets, three stat tiles (`5K+` active teams, `96%` on-time rate, `30+` languages), and a "Trusted by 5,000+ delivery teams worldwide" social-proof row.
- Right: `AuthCard` (shows an animated `bg-brand-gradient` top progress bar while `isLoading`) containing the form:
  - Eyebrow label: `{accountLabel} account` ("Partner account" for merchant).
  - Title "Create account" + subtitle "Join Routeit and start moving faster."
  - `ErrorAlert` (dismissible) when there is a submit error.
  - When the error code is `EMAIL_ALREADY_EXISTS`, an inline helper line with "Log in instead" (`/login`) and "reset your password" (`/forgot-password?type=merchant`) links.
  - `SegmentedTabs` toggle: Email vs Phone (chooses the contact channel).
  - `AuthTextField` — Company name (required, autofocused, `minLength=2 maxLength=100`).
  - `AuthTextField` — Owner's name (required).
  - Channel field: Email tab → `AuthTextField` email input; Phone tab → `CountryPhoneInput` (which also drives the country selection via `onCountryChange`). The phone input uses `type="text"` + `inputMode="tel"` so the country-code flag selector auto-prepends the calling code on save (e.g. user types `555 123 4567`, backend receives `+15551234567`). Pasting a full E.164 number auto-selects the matching country flag.
  - `CountrySelect` — Country (required).
  - `TimezoneSelect` — Timezone (**optional**, merchant signup only). Pre-filled from the device (`Intl.DateTimeFormat().resolvedOptions().timeZone`); the merchant can change or clear it. It never gates the submit button. This becomes the business's timezone — the single clock every surface (dashboard, drivers, customers) renders order dates/times in — editable later under Settings → Business profile.
  - `AuthPasswordInput` — Password and Confirm password (both required).
  - A slate panel with `PasswordStrengthPanel` (strength bar + 5-item requirements checklist) and `TermsCheckbox` (links to `/privacy` and `/terms`).
  - `SubmitButton` "Create account" (disabled while `isLoading`; submitting without accepting the T&C does not disable the button — it shows an inline red error "You must agree to the Terms of Service to continue." instead, see Empty/loading/error states below).
  - Footer: "Already have an account? Log in" (`/login`).

On successful registration that requires email verification, the entire page is replaced by `VerificationSentCard` (see Dialogs & modals).

## Components used
All from [views/auth/components](../../../views/auth/components/index.ts):
- [AuthPageShell + AuthCard](../../../views/auth/components/AuthCard.tsx) — page split layout and the right-hand card with the loading bar.
- [BrandHeroPanel](../../../views/auth/components/BrandHeroPanel.tsx) — left marketing panel.
- [SegmentedTabs](../../../views/auth/components/SegmentedTabs.tsx) — Email/Phone channel toggle.
- [AuthTextField](../../../views/auth/components/AuthTextField.tsx) — labeled text inputs with inline error/hint/space-warning.
- [AuthPasswordInput](../../../views/auth/components/AuthPasswordInput.tsx) — password fields with show/hide.
- [PasswordStrengthPanel](../../../views/auth/components/PasswordStrength.tsx) — strength bar + requirements checklist.
- [TermsCheckbox](../../../views/auth/components/TermsCheckbox.tsx) — accept-terms with privacy/terms links.
- [SubmitButton](../../../views/auth/components/SubmitButton.tsx) — gradient submit with spinner.
- [ErrorAlert + FieldError](../../../views/auth/components/Alerts.tsx) — submit-level and field-level error rendering.
- [VerificationSentCard](../../../views/auth/components/VerificationSentCard.tsx) — post-signup "check your inbox" screen.

Shared (non-auth) components: [CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx) and [CountrySelect](../../../components/common/CountrySelect.tsx) from `components/common`. This page does not use `DataTable`, `MapContainer`, `EmptyState`, or `InlineLoader`.

Hooks: [useSpaceWarning, useTouchedFields](../../../views/auth/hooks/authHooks.ts) — transient "spaces not allowed" warnings and per-field touched tracking for deferred error display.

## Data & API
Live API via [services/auth.ts](../../../services/auth.ts) (base URL `VITE_ROUTEIT_API_BASE_URL`, default `http://routeit-api.test/api`). No mock data, no polling — all calls are one-shot on user action.

- `platformRegister(name, email, password, companyName, phone?, countryId?, timezone?)` → **POST `/platform/auth/register`** with body `{ name, email, phone, password, company_name, country_id, timezone }` (empty/undefined fields are stripped before sending, so a blank timezone is omitted and the backend keeps the tenant default). The backend validates `timezone` against `timezone_identifiers_list()` and sets it on the new tenant when present. Returns either `{ needsVerification: true, email }` or `{ needsVerification: false, payload }`.
- `persistAuthSession(payload)` — when no verification is needed, writes the session (`token`, `user`, `actor_type`, optional `tenant`, SSO token + cross-subdomain `.routeit.live` cookie) to `localStorage`, then `onSuccess()` redirects.
- `resendVerificationPublic(email, 'platform')` → **POST `/platform/auth/resend-verification-public`** (body `{ email }`) — fired from the verification-sent screen's resend button.

Errors are thrown as `AuthError` carrying a stable `code` (from `AUTH_ERROR_CODES`); the page maps them with `describeAuthError` and focuses the relevant field for `EMAIL_ALREADY_EXISTS` / `PHONE_ALREADY_EXISTS`.

## State & interactions
- Local state: `authMethod` (`'email' | 'phone'`), `signupCountry`, `timezone` (seeded from the device zone), `password`, `confirmPassword`, `signupData` (`companyName`, `ownerName`, `mobileNumber`, `email`), `acceptTerms`, `isLoading`, `submitError` + `submitErrorCode`, `verificationSent`, `resendState`, plus `touched` (from `useTouchedFields`) and `spaceWarning` (from `useSpaceWarning`).
- Inline validation via [utils/authValidation](../../../utils/authValidation.ts): `validateName`, `validateEmail`, `validatePhone`, `validatePasswordMatch`, `evaluatePasswordStrength`. `canSubmitSignup` requires a strong matching password, valid company + owner names, the active channel field, and a selected country — and gates the submit button. The T&C checkbox is validated at submit time rather than gating the button: clicking "Create account" without checking the box surfaces an inline red error directly below the checkbox without clearing the checkbox state; checking the box clears the error.
- Input sanitizers: `sanitizeName` (name fields), `sanitizeEmailInput` (email), and password/confirm strip all whitespace via `replace(/\s/g, '')`. Typing a space surfaces a 3-second "spaces are not allowed" warning (`useSpaceWarning`).
- Errors are deferred until a field is `touched` (blur) or after a submit attempt — `validateBeforeSubmit` marks every field touched and `focusFirstInvalid` scrolls/focuses the first offending input by its `data-field` key.
- First input (Company name) is autofocused on mount.
- Switching the Email/Phone segmented tab changes which channel field renders and which value is sent (`email` xor `phone`).
- There is no order-number / reference input on this page (not applicable — it is a registration form, not the order wizard).

## Dialogs & modals
This page launches no overlay dialogs. The only full-screen swap is `VerificationSentCard`, rendered in place of the form when `verificationSent` is set:
- Headline "Check your inbox", confirmation that a verification email was sent, the target email echoed back.
- "Go to login" link (`/login`) and a "Resend" button driven by `resendState` (`idle` → "Didn't receive it? Resend", `sending` → "Sending…", `sent` → "Email sent ✓", `error` → "Failed - try again"). Resend is disabled while sending or after a successful send.

## Empty, loading & error states
- Loading: while `platformRegister` is in flight, `isLoading` shows the `AuthCard` top progress bar and the `SubmitButton` spinner; the button is disabled.
- Submit error: dismissible `ErrorAlert` at the top of the form; `EMAIL_ALREADY_EXISTS` adds the "Log in instead / reset your password" helper line and focuses the email field; `PHONE_ALREADY_EXISTS` focuses the phone field; validation failures set "Please fix the highlighted fields and try again." T&C not accepted: an inline red "You must agree to the Terms of Service to continue." appears below the checkbox (not a top-level `ErrorAlert`) and the checkbox state is preserved.
- Field errors: per-field red text under each input once touched/submitted (`FieldError`), plus an amber hint for email typos (`signupEmailResult.hint`) and the transient space warnings.
- No empty state — this is a form, not a data list.

## File map
This page is a single view file plus shared auth building blocks under `views/auth/`:
- `views/auth/SignupView.tsx` — this page (sole owner of the signup form + verification-sent swap).
- `views/auth/components/` — shared auth primitives re-exported from `index.ts`: `AuthCard`, `AuthTextField`, `AuthPasswordInput`, `BrandHeroPanel`, `SegmentedTabs`, `TermsCheckbox`, `SubmitButton`, `PasswordStrength`, `Alerts`, `VerificationSentCard`, `icons`.
- `views/auth/hooks/authHooks.ts` — `useSpaceWarning`, `useTouchedFields` (also `useLockoutCountdown`, `useOtpCountdown` used by sibling auth pages).
- Sibling auth pages (not part of Signup but share the same components): `LoginView.tsx`, `ForgotPasswordView.tsx`, `ResetPasswordView.tsx`, `VerifyEmailView.tsx`, and the tenant-subdomain set (`Tenant*`, `forgotPassword/`).

## Notes
- Single combined register path: even in Phone mode the country comes from `CountryPhoneInput` (`onCountryChange`) while the standalone `CountrySelect` always renders; `signupCountryId` is sent as `country_id`.
- `type` is effectively always `"merchant"` here — the `'user'` branch only changes the eyebrow label and the `?type=` query on the reset link; there is no separate apex `/signup` route that passes `type="user"`.
- No client-side rate limiting / lockout on this page (that logic lives in `LoginView`); signup relies on server-side throttling surfaced via `AuthError`.
- The post-create order-number invariant in docs/DEVELOPMENT_RULES.md does not apply here — this is account registration, with no order form.
