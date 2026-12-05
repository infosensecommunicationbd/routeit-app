# Choose a plan

> Module: `dashboard` · Source: [views/dashboard/subscribe/SubscribeView.tsx](../../../views/dashboard/subscribe/SubscribeView.tsx) · Route `/dashboard/subscribe` · Documented from current code

## Route(s)
- `/dashboard/subscribe` — tenant merchant subdomain; inside `ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']}` but **outside** `SubscriptionGate` and `DashboardLayout` (full-page, no sidebar). Registered in [App.tsx](../../../App.tsx).
- Every other merchant dashboard route sits inside [SubscriptionGate](../../../views/dashboard/subscribe/SubscriptionGate.tsx), which redirects here while the session plan block's `access_level` is `restricted`, carrying a `?checkout=` return along.

## Purpose
The pricing step every merchant passes through before using Routeit: register, verify your email, choose a plan here, then start a free trial or pay — and the dashboard opens. A merchant also lands here when their free trial ends without payment, or when their subscription ends.

Until a trial or a paid plan is running, the rest of the dashboard is locked.

## Layout & on-screen sections
1. **Top bar** — the business logo (or its initial) and name, and a **Sign out** button.
2. **Heading** — depends on why the merchant is here:
   - New account: a three-step strip (**Account created** ✓, **Email verified** ✓, **Choose a plan**), "Choose a plan to open your dashboard" and a short welcome.
   - Trial ended: "Your free trial has ended", with a reassurance that their data is saved.
   - Subscription ended: "Your subscription has ended", with the server's explanation.
3. **Notice strip** — green or red confirmation after an action (trial started, checkout cancelled, errors).
4. **Offers** — any opening offers the merchant qualifies for.
5. **Plan request** — a pending request to Routeit, if one is open.
6. **Current plan and billing controls** — only for a merchant whose card-billed subscription lapsed, so they can update their payment details instead of choosing a new plan.
7. **Plans** — one card per plan with price and highlights, plus **Compare everything**. Each card's button says what happens:
   - **Start N-day free trial** — when the plan has a trial and this business has not used its one free trial.
   - **Subscribe** — goes to secure checkout to pay; the dashboard opens once the payment is confirmed.
   - **Request this plan** / **Ask about this plan** — for plans set up by the Routeit team.

## Dialogs & modals
- **Request a plan** — the same dialog as Settings → Plan & billing: an optional note, and a statement that nothing changes until someone at Routeit approves it.

## Empty, loading & error states
- Loading: "Loading plans…".
- Load failure: a red card, "Could not load the plans.", with **Try again**.
- Returning from checkout: "Confirming your payment…" while the subscription catches up; the merchant is taken to the dashboard as soon as it is active.
- Team members who are not the account owner see "Only the account owner can choose a plan" and the plan buttons are disabled.
- No plans on offer: a dashed card asking the merchant to contact support.

## Data & API
- Loads the billing payload (`useBillingTab` → `fetchMerchantBilling`), which carries `has_access` and `trial_available` alongside the catalog. `has_access` is mirrored into the session (`syncSessionPlanAccess`) so `SubscriptionGate` agrees with the server.
- Trials and checkout go through `useSubscriptionActions.subscribe` → `startCheckout`. With Stripe the server returns a checkout URL (trial or paid); without Stripe a plan with trial days starts a local trial and returns `trial_started`.
- The server enforces the same lock on every merchant API call (`EnforceSubscriptionAccess`, 402 `subscription_restricted`), apart from sign-in, billing, notifications, business profile and exports.

## File map
- [SubscribeView.tsx](../../../views/dashboard/subscribe/SubscribeView.tsx) — the page (assembly only).
- [SubscriptionGate.tsx](../../../views/dashboard/subscribe/SubscriptionGate.tsx) — route guard for the rest of the dashboard.
- [helpers.ts](../../../views/dashboard/subscribe/helpers.ts) — heading copy by situation.
- [components/SignupProgress.tsx](../../../views/dashboard/subscribe/components/SignupProgress.tsx) — the three-step strip.
- Reuses the billing tab's components and hooks from `views/dashboard/settings/tabs/billing/`.
