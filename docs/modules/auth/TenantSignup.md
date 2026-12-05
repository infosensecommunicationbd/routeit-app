# Tenant signup (customer/driver)

> Module: `auth` · Source: [views/auth/TenantSignupPage.tsx](../../../views/auth/TenantSignupPage.tsx) · Routes `/customer/register`, `/driver/register` (tenant subdomain) · Documented from current code

## Route(s)
- `/customer/register` — tenant subdomain ; wrapped in `AuthRedirectGuard` (App.tsx). Renders `<TenantSignupPage tenantDomain={domainInfo.fullHost} role="customer" />`.
- `/driver/register` — tenant subdomain ; wrapped in `AuthRedirectGuard`. Renders the same page with `role="driver"`.

`AuthRedirectGuard` ([App.tsx](../../../App.tsx)) bounces an already-authenticated visitor away: on a tenant domain it `navigate('/dashboard', { replace: true })`, otherwise it routes to `platformPostLoginDestination()`. While a session exists it renders nothing.

## Purpose
The self-serve account creation screen a merchant's end users hit on the merchant's own subdomain (e.g. `acme.routeit.live/customer/register`). A `role` prop locks the page to customer or driver; both routes share one component. The page reads the merchant's branding/config (name, logo, OTP toggle, whether customers must give a phone number) from the tenant config endpoint so the form looks like the merchant's portal rather than Routeit's.

Successful registration either persists a tenant session and hard-redirects into the right dashboard, or — when the backend requires verification — swaps the whole page for a verification card: a "check your inbox" card for an email signup, or a one-time-code entry card for a phone signup (phone verification now mirrors email).

## Layout & on-screen sections
Top-to-bottom (after config loads, via `AuthPageShell` two-column grid `[1.15fr_0.85fr]`):

- **Left: `TenantHeroPanel`** — merchant workspace link header (`TenantWorkspaceLink`), a hero image (`/assets/Images/Services/img036.jpg`) with an "Active" status footer, a role badge (`Driver portal` / `Customer portal`), heading `Join {tenantName} today.`, and a description line.
- **Right: `AuthCard`** (shows a top progress bar while `isLoading`):
  - Eyebrow `{tenantName}`, title `Create account`, subtitle `Register as a {selectedRole} with {tenantName}.`
  - `ErrorAlert` (when a submit error exists) plus, on `EMAIL_ALREADY_EXISTS`, an inline "Log in instead / reset your password" line.
  - **Auth-method `SegmentedTabs`**: `Email` | `Phone` — toggles whether the email field or the `PhoneVerificationField` renders. Hidden for drivers, and for customers when the merchant has turned on "Require a phone number at customer sign-up" — those forms show both fields instead.
  - **Role `SegmentedTabs`** (`Customer` | `Driver`) — only when `roleLocked` is false (i.e. `role` prop absent). On `/customer/register` and `/driver/register` the role is locked so this hidden.
  - **Full name** (`AuthTextField`, required, auto-focused).
  - **Email address** (`AuthTextField`, required) when method = email; **Phone number** (`PhoneVerificationField`, required) when method = phone. Drivers, and customers on a store with `customer_phone_required`, see both: email required, phone required and collected without a one-time code.
  - **Country** (`CountrySelect`) — collected but not sent to the register call.
  - **Password** + **Confirm password** (`AuthPasswordInput` ×2; spaces stripped on input).
  - **Referral code** (`AuthTextField`, optional) — only when `selectedRole === 'driver'`. Prefilled from `?ref=CODE`.
  - A slate panel containing `PasswordStrengthPanel` and the `TermsCheckbox` (links to `/privacy` and `/terms`).
  - `SubmitButton` (`Create account`), disabled until `canSubmitSignup`.
  - Footer: "Already have an account? Log in" → `/${selectedRole}/login`.

## Components used
All from [views/auth/components/index.ts](../../../views/auth/components/index.ts) unless noted:
- [`AuthPageShell` / `AuthCard`](../../../views/auth/components/AuthCard.tsx) — two-column shell + the right-hand card with the loading bar.
- [`TenantHeroPanel`](../../../views/auth/components/TenantHeroPanel.tsx) — branded marketing/hero panel (logo, hero image, badge, heading).
- [`SegmentedTabs`](../../../views/auth/components/SegmentedTabs.tsx) — generic two-option toggle, used for both auth method and role.
- [`AuthTextField`](../../../views/auth/components/AuthTextField.tsx) — name, email, referral-code inputs.
- [`AuthPasswordInput`](../../../views/auth/components/AuthPasswordInput.tsx) — password + confirm-password.
- [`PhoneVerificationField`](../../../views/auth/components/PhoneVerificationField.tsx) — phone input + inline OTP send/verify (wraps `CountryPhoneInput`).
- [`PasswordStrengthPanel`](../../../views/auth/components/PasswordStrength.tsx) — live strength bar + requirement checklist.
- [`TermsCheckbox`](../../../views/auth/components/TermsCheckbox.tsx) — privacy/terms consent.
- [`SubmitButton`](../../../views/auth/components/SubmitButton.tsx), [`ErrorAlert`](../../../views/auth/components/Alerts.tsx).
- [`VerificationSentCard`](../../../views/auth/components/VerificationSentCard.tsx) — the post-signup "check your inbox" full-page state (email signups).
- [`PhoneVerificationCard`](../../../views/auth/components/PhoneVerificationCard.tsx) — the post-signup one-time-code entry full-page state (phone signups); a correct code verifies the phone, persists the session, and signs the applicant in.
- Shared: [`CountrySelect`](../../../components/common/CountrySelect.tsx), [`SplashLoader`](../../../components/common/SplashLoader.tsx), [`TenantWorkspaceLink`](../../../components/common/TenantWorkspaceLink.tsx).
- Hooks: [`useOtpCountdown`, `useSpaceWarning`, `useTouchedFields`](../../../views/auth/hooks/authHooks.ts).
- Validation helpers: [`utils/authValidation`](../../../utils/authValidation.ts) (`validateName/Email/Phone`, `evaluatePasswordStrength`, `validatePasswordMatch`, `focusFirstInvalid`, `sanitize*`, `AUTH_ERROR_CODES`, `describeAuthError`).

## Data & API
All calls go through [services/auth.ts](../../../services/auth.ts) (tenant variants send `X-Tenant-Domain: {tenantDomain}`) and [services/tenant.ts](../../../services/tenant.ts). Base URL = `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`).

- `fetchTenantAuthConfig(tenantDomain)` → **GET `/auth/tenant-config`** — loads `tenant_name`, `logo_url`, `otp_enabled`, `allow_phone_login`, `customer_phone_required`. Fired once on mount; drives branding, whether the OTP verify button shows, and whether a customer must give a phone number.
- `tenantRegister(...)` → **POST `/auth/register`** — body `{ name, email?, phone?, password, role, referral_code? }`. `referral_code` only sent for drivers (manual field value, else `consumeStoredRef()`). Returns either `{ needsVerification: true, verificationChannel: 'email' | 'phone', email?, phone? }` (the page shows `VerificationSentCard` for the email channel or `PhoneVerificationCard` for the phone channel) or `{ needsVerification: false, payload }`.
- `sendOtp(phone, tenantDomain)` → **POST `/auth/otp/send`** — phone-method only, when OTP enabled. Starts a 60s resend countdown.
- `verifyOtp(phone, code, tenantDomain)` → **POST `/auth/otp/verify`** — confirms the 6-digit code; sets `phoneVerified`.
- `resendVerificationPublic(email, 'tenant', tenantDomain)` → **POST `/auth/resend-verification-public`** — driven by the "Resend" button on the verification-sent card.
- `persistTenantAuthSession(payload)` — writes `routeit_auth_*` keys to `localStorage`; then `setLocale('en')` and `window.location.assign('/driver/dashboard' | '/customer/dashboard')`.
- `resolveMerchantLogoUrl(config.logo_url)` ([services/settings.ts](../../../services/settings.ts)) — normalizes the merchant logo to an absolute URL.

No polling; every request is event-driven. This is live API, no mock data.

## State & interactions
- **Form state**: `signupData` (`name`/`email`/`phoneNumber`), `password`, `confirmPassword`, `signupCountryId`, `acceptTerms`, `referralCode`, `authMethod` (`email`|`phone`), `selectedRole`.
- **Config state**: `tenantConfig`, `configLoading`, `configError`; `otpEnabled`/`tenantName`/`logoUrl` derive from it.
- **OTP state**: `otpSent`, `otpCode`, `phoneVerified`, `otpLoading`, `otpError`, `otpCountdown` (60s, via `useOtpCountdown`). Changing the phone number resets OTP state.
- **Validation/UX**: live `fieldErrors`/`fieldHints` from `authValidation`; `useTouchedFields` gates error display until blur; `useSpaceWarning` flashes a hint when a space is typed into email/password (spaces stripped from password and email-input sanitized). `canSubmitSignup` requires name + the active contact field + valid+matching password + terms accepted, and (phone+OTP path) a verified phone (`phoneNeedsOtp`).
- **Submit**: `validateBeforeSubmit()` collects invalid field keys, marks them touched, and `focusFirstInvalid()` scrolls to the first; a failure sets a `VALIDATION_FAILED` error. On `AuthError`, `describeAuthError(code)` is shown and `EMAIL_ALREADY_EXISTS`/`PHONE_ALREADY_EXISTS` re-focus the relevant field.
- **Referral deep-link**: `?ref=CODE` is read into `referralCode` on first render and stashed via `captureRefFromUrl()`/`consumeStoredRef()` ([services/referralCapture.ts](../../../services/referralCapture.ts), key `routeit_driver_ref`) so it survives a login→register hop. Only ever applied to driver signups.
- No edit-mode (amber), view-mode toggles, or bulk actions on this page.

## Dialogs & modals
None. There are no modal dialogs; the page swaps its entire render for `VerificationSentCard` when verification is pending and for inline error/splash states otherwise.

## Empty, loading & error states
- **Loading config**: returns `<SplashLoader />` while `configLoading` (before the form renders).
- **Submitting**: `AuthCard` shows an animated top progress bar; `SubmitButton` shows its loading state and is disabled.
- **Config error**: a centered card on the mesh gradient — `{configError}` plus "This merchant portal may not be configured yet."
- **Verification pending (email)**: full-page `VerificationSentCard` (`Check your inbox`, the email, a "Go to login" link to `/${selectedRole}/login`, and a Resend button whose label tracks `resendState` idle/sending/sent/error). When the account was created but the mail provider refused the message (`verification_email_sent: false` from the API) the card instead reads "We couldn't send the email" and offers Resend straight away; a failed resend shows the API's own message under the copy.
- **Verification pending (phone)**: full-page `PhoneVerificationCard` — a one-time code is auto-sent to the number; entering the correct code verifies the phone, then signs the applicant in and redirects to their dashboard, with a Resend control.
- **Field/submit errors**: `ErrorAlert` at the top of the form; inline `FieldError`/strength messaging per field.

## File map
The page is a single file; its building blocks live alongside in `views/auth/`:
- `views/auth/TenantSignupPage.tsx` — this page.
- `views/auth/components/` — shared auth primitives (`AuthCard`, `TenantHeroPanel`, `SegmentedTabs`, `AuthTextField`, `AuthPasswordInput`, `PhoneVerificationField`, `PasswordStrength`, `TermsCheckbox`, `SubmitButton`, `Alerts`, `VerificationSentCard`, `OtpCodeInput`, `icons`, barrel `index.ts`).
- `views/auth/hooks/authHooks.ts` — `useOtpCountdown`, `useSpaceWarning`, `useTouchedFields` (+ `useLockoutCountdown`).
- Sibling pages reusing the same components: `TenantLoginPage.tsx`, `MerchantLoginPage.tsx`, `SignupView.tsx`; `forgotPassword/` holds the multi-step reset flow.

## Notes
- `TenantSignupPage` is the current production tenant signup surface. The older `TenantRegisterView.tsx` ([views/auth/TenantRegisterView.tsx](../../../views/auth/TenantRegisterView.tsx)) is a plain, unstyled form that derives the domain from `getTenantDomainFromHost()` and navigates to `/welcome`; it is not wired into the `/customer|driver/register` routes and should be treated as legacy.
- **Country is collected but not submitted** — `signupCountryId` never reaches `tenantRegister` (no `country_id` in the body). The platform register path does send it; the tenant path currently does not.
- **Customer phone number**: the merchant switch `customer_phone_required` (Settings → Authentication → "Require a phone number at customer sign-up") applies the driver rule to customers — the phone is required beside the email, with no one-time code (the email link verifies the account). Off, the default, keeps the either/or form. Drivers are unaffected: they always give a number.
- Phone-method signups now require verification to match email: when the merchant has OTP configured, a phone signup must enter a one-time code (via `PhoneVerificationCard`) before the account is usable — it can no longer log straight in. If OTP isn't configured, signup completes as before (verification can't be required for a code that can't be sent). An email-method signup uses the email-link verification instead and never requires OTP.
- The role `SegmentedTabs` only appears when the page is opened without a `role` prop — neither registered route does that, so on `/customer/register` and `/driver/register` the role is fixed.
