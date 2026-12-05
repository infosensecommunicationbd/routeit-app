# Verify email

> Module: `auth` · Source: [views/auth/VerifyEmailView.tsx](../../../views/auth/VerifyEmailView.tsx) · Documented from current code

## Route(s)
- `/verify-email` — tenant subdomain ([App.tsx](../../../App.tsx) line 397). Rendered as `<VerifyEmailView tenantDomain={domainInfo.fullHost} />`; the tenant host is passed through so verification hits the tenant endpoint. No auth guard (public link target).
- `/verify-email` — apex `routeit.live` ([App.tsx](../../../App.tsx) line 554). Rendered as `<VerifyEmailView />` with no `tenantDomain`, so verification hits the platform endpoint. No auth guard.

## Purpose
Landing page for the email-verification link Routeit emails to a newly registered user. The link carries `?token=...&user_id=...`; this view reads those query params, posts them to the backend, and reports success or failure.

Anyone who clicks a verification email reaches this page — both platform-level users (apex) and tenant/merchant/driver users (subdomain). It runs verification automatically on mount; there is no button to press to start.

## Layout & on-screen sections
Single centered card (`max-w-md`) on a full-screen `mesh-gradient` background. The card always shows the Routeit logo at top (links to `/`), then one of three mutually exclusive states below it:

- **`verifying`** (initial): heading "Verifying email...", a spinning loader ring (brand cyan `#00B7D1` accent), and helper text "Please wait while we verify your email address."
- **`success`**: heading "Email verified!" and a green confirmation panel with a check icon and "Your email has been verified successfully!". What follows depends on where the person signed up:
  - **In the Routeit Go or Routeit Driver app**: the page tells them to go back to that app and sign in there, and stays put — no automatic redirect. "Or sign in on the web" is a secondary link.
  - **Everywhere else**: a primary `Continue to sign in` button and, when their own sign-in page is known, a visible countdown ("Taking you to the driver sign-in in 6 seconds…") before the page moves there by itself. A line underneath still points people who signed up in an app back to it.

  A new merchant who signs in next is taken to the **Choose a plan** page to start a trial or subscribe. The sign-in target is the person's own sign-in page (customer, driver or merchant) when the account type is known; otherwise `/` on a tenant subdomain (the portal chooser) and `/login` on the apex.
- **`error`**: heading "Verification failed", a red panel with a warning icon and the error message (falls back to "Invalid or expired verification link."), and a primary `Go to sign in` button with the same host-dependent target (`/` on tenant, `/login` on apex).

## Components used
None beyond primitives. The view is fully self-contained — it imports only `Link` and `useLocation` from `react-router-dom` and renders inline JSX (logo, headings, status panels, SVG icons). It does **not** use the shared auth scaffolding (`AuthCard`, `BrandHeroPanel`, etc.) under [views/auth/components/](../../../views/auth/components).

## Data & API
Service: [services/auth.ts](../../../services/auth.ts).

- **`verifyEmail({ userId, token, tenantDomain })`** (auth.ts line 1029) — `POST /auth/verify-email` when `tenantDomain` is present (adds an `X-Tenant-Domain` header), otherwise `POST /platform/auth/verify-email`. Body: `{ user_id, token }`. Throws on `!response.ok || !payload.success`, surfacing `payload.message` as the error text. Live backend call via `fetchWithDiagnostics`.
- **`markLocalUserEmailVerified()`** (auth.ts line 590) — purely local; on success it reads `routeit_auth_user` from `localStorage`, sets `email_verified_at` to the current ISO timestamp, and writes it back. No network call. Only has an effect if a session already exists in storage.

No polling. Single one-shot request fired once from the mount effect.

## State & interactions
- `status: 'verifying' | 'success' | 'error'` — starts at `verifying`.
- `errorMessage: string` — populated on failure.
- A `useEffect` keyed on `[token, userId, tenantDomain]` runs verification on mount. If `token` or `userId` is missing it short-circuits to `status = 'error'` with "Invalid verification link." (no request sent). Otherwise it parses `user_id` with `parseInt(userId, 10)`, calls `verifyEmail`, then `markLocalUserEmailVerified(userId)` (which only stamps the stored session user when it is the same user the link was for — a link opened in a browser signed in as someone else must not mark the wrong account verified) and sets `status = 'success'`; any thrown error sets `status = 'error'` with the message.
- `loginPath` — computed as `tenantDomain ? '/' : '/login'`, so the success/error CTAs route to the tenant portal chooser on a subdomain and the merchant login on the apex.
- User actions are limited to the logo link (`/`) and the success/error CTA buttons (`loginPath`). No form inputs, filters, toggles, or retry/resend control on this page.

## Dialogs & modals
None.

## Empty, loading & error states
- **Loading**: the `verifying` state is the in-flight view (spinner + "Please wait..." copy).
- **Error**: rendered for a missing/blank `token`/`user_id` ("Invalid verification link.") or a rejected `verifyEmail` call (backend `message`, falling back to "Verification failed." then "Invalid or expired verification link." in the panel). Both offer `Go to sign in`.
- No distinct empty state — the page always resolves to verifying, success, or error.

## File map
The page is a single flat file; it composes no local children.

- [views/auth/VerifyEmailView.tsx](../../../views/auth/VerifyEmailView.tsx) — this view (default export `VerifyEmailView`).

Sibling auth surfaces in [views/auth/](../../../views/auth) (login, signup, forgot/reset password, tenant portals) are unrelated and share the [views/auth/components/](../../../views/auth/components) scaffolding that this page does not use.

## Notes
- The apex vs tenant distinction is decided entirely by the `tenantDomain` prop wired in `App.tsx`, which in turn selects `/platform/auth/verify-email` vs `/auth/verify-email` inside `verifyEmail`.
- The CTA links target `loginPath` (`/` on a tenant subdomain, `/login` on the apex). On a subdomain the portal chooser at `/` lets a customer/driver reach their own portal instead of the merchant-only `/login`; on the apex `/login` is the correct login route. Verify the target resolves correctly on each host if you touch routing.
- No resend-verification affordance here even though [services/auth.ts](../../../services/auth.ts) exposes `resendVerification` (auth.ts line 1056); that is triggered from the post-signup `VerificationSentCard`, not this page.
- `markLocalUserEmailVerified` is best-effort: a user clicking the link in a different browser (no stored session) still gets `success`, the local flag just no-ops.
