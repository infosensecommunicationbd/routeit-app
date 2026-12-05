# Driver verification

> Module: `driver` · Source: [views/tenant/driver/verification/DriverVerificationLayout.tsx](../../../views/tenant/driver/verification/DriverVerificationLayout.tsx) · Route `/driver/verify/*` · Documented from current code

## Route(s)
- `/driver/verify` — tenant subdomain; guarded by `ActorGuard allowedActors={['tenant_driver']}` (`loginPath="/driver/login"`) and by `DriverOnboardingGate requires="incomplete"`. The index redirects to the first step the driver still owes, or to `review` once everything is submitted.
- `/driver/verify/details`, `/driver/verify/vehicle`, `/driver/verify/payout`, `/driver/verify/review` — the four steps.
- `/driver/verify/support` — the driver support page rendered inside the verification shell.
- Any other `/driver/verify/*` path redirects to the index. A **verified** driver asking for any of these is sent to `/driver/dashboard`; an **unverified** driver asking for any `/driver/dashboard/*` path is sent here (see [DriverOnboardingGate](../../../views/tenant/driver/system/DriverOnboardingGate.tsx)).

## Purpose
The only surface a driver sees between signing up and being verified by the merchant. It collects exactly the requirements the backend gate checks (`DriverOnboardingService` on `/driver/me`) — name and phone, home location, vehicle details, vehicle photos, identity documents, a payout account — and shows the state of the merchant's review. Nothing operational is reachable from it: no deliveries, dispatch, earnings, duty toggle, search or notification bell. The full driver module opens by itself the moment the merchant verifies the account.

## Layout & on-screen sections
Top to bottom:
1. **Header** ([VerificationHeader](../../../views/tenant/driver/verification/components/VerificationHeader.tsx)) — merchant logo (or initial) and name with a "Driver verification" eyebrow; the signed-in driver's name and email; a "Sign out" button.
2. **Email verification banner** — the shared tenant banner, so a driver confirms their email early.
3. **Rail** ([VerificationRail](../../../views/tenant/driver/verification/components/VerificationRail.tsx)) — "Set up your account" with an n/7 counter and progress bar; the four steps as stops on one vertical route line, each with its backend requirements ticked underneath, and a status word (To do / Done / In review / After your steps). Below `lg` it collapses to a horizontal strip of step pills so the form stays above the fold on a phone. A "Contact support" link sits at the bottom.
4. **Step content** — a heading ([StepHeading](../../../views/tenant/driver/verification/components/StepHeading.tsx): "Step n of 3" eyebrow, title, description, and one chip per requirement the step clears), then the forms, then Back / Continue ([StepNav](../../../views/tenant/driver/verification/components/StepNav.tsx)).
   - **Your details** — the Personal information and Home location cards from Settings › Profile (the avatar, emergency contact and account-information cards are not shown).
   - **Vehicle & documents** — the whole Settings › Vehicle tab (vehicle details, vehicle photos, identity documents, save / send for approval, and the merchant's approval banner with any rejection notes). Once the vehicle details, the photo minimum and a profile photo are all on file, the vehicle reaches the merchant's review by itself — saving is enough.
   - **Payout account** — the whole Settings › Bank accounts tab.
   - **Merchant review** — the full seven-item checklist (the same component Settings shows), an amber "You've submitted everything" card while only the merchant's verification is outstanding, and a "Check status now" button beside "Checked automatically every 30 seconds".

## Components used
- [DriverVerificationLayout](../../../views/tenant/driver/verification/DriverVerificationLayout.tsx) — shell; groups requirements into steps, polls the verdict, exposes the step states to the pages through the outlet context (`useVerificationSteps`).
- Steps: [DetailsStep](../../../views/tenant/driver/verification/steps/DetailsStep.tsx), [VehicleStep](../../../views/tenant/driver/verification/steps/VehicleStep.tsx), [PayoutStep](../../../views/tenant/driver/verification/steps/PayoutStep.tsx), [ReviewStep](../../../views/tenant/driver/verification/steps/ReviewStep.tsx), [VerificationIndex](../../../views/tenant/driver/verification/steps/VerificationIndex.tsx).
- Reused from Settings: [PersonalInfoCard](../../../views/tenant/driver/settings/components/PersonalInfoCard.tsx), [HomeLocationCard](../../../views/tenant/driver/settings/components/HomeLocationCard.tsx), [VehicleTab](../../../views/tenant/driver/settings/components/VehicleTab.tsx), [BankAccountsTab](../../../views/tenant/driver/settings/BankAccountsTab.tsx), [OnboardingChecklist](../../../views/tenant/driver/settings/components/OnboardingChecklist.tsx).
- Shared: `EmailVerificationBanner`, `RouteErrorBoundary`, [useDriverCompanyBrand](../../../views/tenant/driver/hooks/useDriverCompanyBrand.ts) (also used by the dashboard sidebar).

## Data & API
- `GET /driver/me` — via [DriverOnboardingContext](../../../views/tenant/driver/system/DriverOnboardingContext.tsx), one fetch shared with the route gates. `onboarding.requirements[]` (key, label, description, done, tab, blocked_by_review) drives the rail; `onboarding.complete` flips the gate. Re-read after every successful save (the settings hook's `feedback`), whenever the document set or payout-account set changes, every 30 s from the shell, and on "Check status now".
- Forms save through the same endpoints as Settings ([useDriverSettings](../../../views/tenant/driver/settings/useDriverSettings.ts), wrapped by [useVerificationSettings](../../../views/tenant/driver/verification/hooks/useVerificationSettings.ts)).
- Requirements are grouped by their `tab` field ([helpers.ts](../../../views/tenant/driver/verification/helpers.ts)): `profile` → Your details, `vehicle` → Vehicle & documents, `bank-accounts` → Payout account; anything `blocked_by_review` (merchant verification) or under an unclaimed tab lands on the review step so it can never silently vanish.

## State & interactions
- Steps are always navigable; Continue never blocks on an unfinished step (every card saves itself and the rail shows what is still owed).
- Review step "Complete" buttons name a Settings tab; the step that owns that tab is opened instead.
- When `/driver/me` comes back with `complete: true` the `requires="incomplete"` gate redirects to `/driver/dashboard` — no reload or re-login.

## Empty, loading & error states
- While the first `/driver/me` is in flight the gate renders "Checking your account…" instead of guessing either way.
- A failed refresh keeps the last successful verdict and the review step shows "We couldn't check your status: …" next to the check button.

## File map
- `views/tenant/driver/verification/` — `DriverVerificationLayout.tsx`, `constants.ts` (steps, poll interval, support path), `helpers.ts`, `types.ts`, `components/` (header, rail, step heading, step nav), `steps/`, `hooks/useVerificationSettings.ts`.
- `views/tenant/driver/system/DriverOnboardingGate.tsx` — two-directional gate (`requires="complete" | "incomplete"`).

## Notes
- The verification flow deliberately reuses the Settings forms rather than re-implementing them, so a field added to a Settings card is automatically part of verification.
- The `complete` verdict is the merchant's verification switch plus evidence on file (documents + vehicle photos); a verified driver can still have unticked soft items (e.g. payout account), which the Settings checklist keeps showing after the module opens.
