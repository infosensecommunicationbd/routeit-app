# Billing (plans, subscriptions, invoices, coupons, revenue)

> Module: `admin` · Routes `/admin/plans`, `/admin/subscriptions`, `/admin/invoices`, `/admin/coupons`, `/admin/revenue` · Documented from current code

Six console pages backed by one API domain. They are documented together because they share a model, a service layer, and a set of rules about money that only make sense read as a whole.

## Route(s)
All under [AdminLayout](../../../views/admin/AdminLayout.tsx) on the apex domain, `ActorGuard allowedActors={['platform_admin']}`. Reads require `platform.billing.view`, writes `platform.billing.manage` — both held by super admin and finance.

| Page | Route | Source |
| --- | --- | --- |
| Plans | `/admin/plans` | [AdminPlansView.tsx](../../../views/admin/AdminPlansView.tsx) |
| Subscriptions | `/admin/subscriptions` | [AdminSubscriptionsView.tsx](../../../views/admin/AdminSubscriptionsView.tsx) |
| Invoices | `/admin/invoices` | [AdminInvoicesView.tsx](../../../views/admin/AdminInvoicesView.tsx) |
| Coupons | `/admin/coupons` | [AdminCouponsView.tsx](../../../views/admin/AdminCouponsView.tsx) |
| Campaigns | `/admin/campaigns` | [AdminCampaignsView.tsx](../../../views/admin/AdminCampaignsView.tsx) |
| Revenue | `/admin/revenue` | [AdminRevenueView.tsx](../../../views/admin/AdminRevenueView.tsx) |
| Stripe keys | `/admin/stripe-keys` | [AdminStripeKeysView.tsx](../../../views/admin/stripe/AdminStripeKeysView.tsx) |

Stripe keys is the exception to the permissions above: it needs `platform.billing.credentials`, which only super admin holds. Moving a merchant between plans is finance work; holding the platform's secret key is not, and the two should not travel on one role.

## Purpose
Turning Routeit into something that can charge a merchant.

Before this, `app/Domains/Billing/` was an empty directory, there were no plan or subscription tables, and the merchant plan tab rendered four invented tiers at invented prices behind a "Sample" badge and a disabled Upgrade button. Three separate plan lists disagreed with each other: the landing page sold three tiers, the console assumed four, and the API returned a free-form `plan.tier` string that nothing ever wrote.

The catalog replaces all three. Plans are rows an admin creates; their limits and features are data; entitlements resolve from them.

## The rules that shape every page

### No subscription means locked
A merchant with no subscription has signed up but not picked a plan. Since 2026-10-05 they are **locked** on the pricing step (see "A self-signup starts with no plan" below), and every entitlement result carries `source: 'no_subscription'` saying why.

This used to be the opposite — no subscription meant unrestricted — so that deploying billing would not switch features off for merchants who predated it. The default-plan backfill has since given every one of those merchants a subscription row, so nobody legitimate is left in the no-subscription state.

A **canceled or expired** subscription does restrict, because that is a deliberate end state someone chose. Even then limits are left unset rather than zeroed: zero would mean "you may not create a single order", turning a lapsed subscription into data loss.

### Money is cents plus a currency, and currencies are never summed
Plans are priced in their own currency and merchants are billed in the plan's, not their operating one. MRR, ARR, outstanding, overdue, and collected are all reported per currency. A single "platform MRR" figure would be arithmetic on unlike units and the most quoted wrong number in the console.

Prices are entered in major units and converted to cents once, at the form boundary, so no float rounding reaches the money path.

### Null is not zero
- A limit of `null` is unlimited, rendered "No limit".
- A usage count that could not be read is `—`, never `0`.
- A churn rate with no subscribers to churn from is `—`, never `0%`.
- A feature the plan says nothing about reports `configured: false`, distinct from a deliberate `false`.

### Lapsing is a ladder, not a switch
Access is graded — `full`, `grace`, `restricted` — by [AccessLevel](../../../../routeit-api/app/Domains/Billing/Enums/AccessLevel.php), resolved on the subscription because two of the three rungs depend on dates.

1. **`past_due`** — dunning is running. **Full** access plus a banner. Killing a merchant's drivers the moment a payment fails takes their operation down over what is usually an expired card.
2. **Cancelled with paid time left** — **full** access to the period end. They bought that time.
3. **Grace** — the period has ended, but access stays full for `BILLING_GRACE_DAYS` (default 3). A card that fails on a Friday should not take a fleet down over the weekend. Grace is a *communication* state: identical permissions, louder banner.
4. **Restricted** — the platform is locked for the merchant.

A **trial** skips rungs 2 and 3: a trial that ends unpaid (locally, or canceled by Stripe at trial end) is restricted at once. So is a Stripe period nobody paid for — `incomplete`, `incomplete_expired`, `unpaid` — whatever its period end says.

What restriction actually does, and does not do:

- **Reads are locked too** (`BILLING_LOCK_READS`, on by default). The dashboard redirects to the pricing step, and merchant GETs answer 402 apart from `billing.lapse.read_allowlist` (business profile, notifications, countries, published content) and the write allowlist (sign-in, billing, exports). **Export stays open indefinitely** — the data is theirs. Turning `BILLING_LOCK_READS` off restores the older read-only restriction.
- **In-flight deliveries finish.** The whole `driver/*` surface and the order close-out paths (`orders/*/status`, `/complete`, `/cancel`, `/proof`) are on the allowlist. Those orders were created while the plan was live; stranding a courier punishes a customer who never had a say.
- **Public tracking keeps working.** The merchant's customers did not cancel anything.
- **Paying us keeps working.** Freezing the billing endpoints on non-payment is the classic own goal.
- **Everything else that writes stops** with a `402` carrying `error_code: subscription_restricted` — new orders, dispatch, route optimisation, outbound webhooks, new drivers.

### The merchant is frozen. Their drivers and customers are not.
The freeze is scoped by **actor**, not only by path (`billing.lapse.frozen_actors`). The merchant stopped paying; the courier holding a parcel and the customer waiting for it did not, and have no way to fix it.

- **Drivers** are never frozen. Every write needed to finish a route already dispatched stays open.
- **Customers** keep cancelling their own order, tipping their driver, leaving a review, editing their profile — and crucially, **confirming a wallet top-up they have already been charged for**. Blocking that would strand real money in Stripe with no balance to show for it. The one thing they cannot do is place a NEW order: a restricted merchant cannot dispatch, so accepting it would leave a real person waiting for a delivery that is never coming.
- **Platform admins** are never frozen — the console is where the lapse gets fixed.

Enforcement is **one global middleware** ([EnforceSubscriptionAccess](../../../../routeit-api/app/Http/Middleware/EnforceSubscriptionAccess.php)), not per-route opt-in, for the same reason impersonation blocking is global: a per-route gate protects the routes somebody remembered, and the routes nobody thought about are exactly where a lapsed merchant would keep writing. The allowlist lives in `config/billing.php`.

### Resolution does not trust the client
The merchant is resolved from the bound tenant, then the token's own `tenant:<id>` ability, then an explicit `tenant_id` the user owns (the same one the controllers act on, so an owner of two merchants cannot reach a locked one by naming it), then sole ownership. The token path is what makes the freeze real: a merchant signed in on the **apex host** has no bound tenant, so host-based resolution finds nothing — and a client that simply omits `X-Tenant-Domain` would otherwise write straight through. There is deliberately no `users.tenant_id` fallback; that column does not exist, so reading it was false reassurance.

Refusals carry `error_code: subscription_restricted`, caught once in `parseApiEnvelope` and broadcast as `SUBSCRIPTION_RESTRICTED_EVENT`. That refreshes the session so the banner appears on the same page view the merchant was refused on, rather than the next time something happens to reload it.

`FeatureGate` is unchanged and answers a different question — *is this feature in your plan* — which needs a call site per feature. This middleware answers *may you write at all*, which has one answer for the whole application.

## Plans
Cards per plan with price, trial, subscriber count, and how many features it grants. The editor covers name, price, currency, interval, trial, active/public flags, a **default for new merchants** flag (exactly one plan carries it; setting it clears the others), and every feature: limits take a number plus an enforcement mode, switches take a checkbox.

**Enforcement** is per limit. Volume limits (orders, products) default to **warn** — refusing to create order 251 punishes the merchant's customer for the merchant's billing tier, mid-delivery-day. Provisioning limits (drivers, locations, seats) default to **block**, because those create an account the platform has to provision, so the refusal happens before anything exists.

Deleting a plan is refused while merchants are on it, and while merchant requests to move onto it are still pending; the message says to deactivate instead, which hides it from new subscribers while existing ones keep working.

## Subscriptions
Every merchant, including those on no plan — "who is not on a plan yet" is the first question the page has to answer, and a list of only subscribers cannot answer it. One row per merchant, rewritten in place on a plan change; history lives in the audit log rather than in stacked rows.

The assign dialog also carries subscription actions: extend trial, mark active/past due, cancel at period end. Cancellation defaults to period end because the merchant has paid through it.

### Assigning a plan to a Stripe-billed merchant moves it in Stripe
When the merchant already has a live Stripe subscription, `assign` calls `subscriptions.update` with `proration_behavior: always_invoice` and then re-reads the row from Stripe, rather than writing the row directly. Writing it directly would be a lie that lasts until the next webhook: Stripe would keep charging the old amount, and the first `customer.subscription.updated` would overwrite the admin's change.

Setting a **negotiated price** (`price_cents_override`) always takes the local path instead — a per-merchant price is not something the plan's shared Stripe Price can express. That is what manual collection is for.

### Every admin action goes through Stripe, not around it
`assign`, plan-request approval, cancel, and extend-trial all push to Stripe when the merchant is card-billed. Writing any of them locally would hold for as long as it takes the next webhook to arrive — seconds — and then revert, which reads to the admin as the console ignoring them.

Two are refused outright rather than half-done:

- **Setting a status by hand** on a card-billed subscription. Stripe decides that; the console offers "Sync from Stripe" or "Cancel" instead.
- **Assigning a plan with a negotiated price** to a card-billed merchant. The local path raises an invoice while Stripe keeps charging the card — the merchant is billed twice for one month. The refusal says to cancel the card subscription first, which is a decision with a refund attached and so belongs to a human.

### Per-merchant controls
[MerchantStripeControls](../../../views/admin/components/merchantDetail/MerchantStripeControls.tsx) on the merchant detail tab gives support three things: **sync from Stripe** (what you press when a merchant says "I paid and it still says I have not" — it runs the same path the webhook does), **grant free days**, and **cancel**, including immediately. The merchant's own cancel button never offers immediate; that is the fraud/abuse escalation.

### A self-signup starts with no plan, and is locked until they pick one
Since 2026-10-05 a merchant who signs up gets an account and nothing else — no plan, no invoice. The flow is register → verify email → **pricing step** (`/dashboard/subscribe`) → trial or payment → dashboard. Until a trial or a paid subscription is running, the platform is locked: the dashboard sends every route to the pricing step, and `EnforceSubscriptionAccess` answers 402 on every merchant API read and write except sign-in, billing, notifications, business profile and exports (`billing.lapse.read_allowlist` + `write_allowlist`; `BILLING_LOCK_READS=false` restores the older read-only restriction).

Access, in one table:

| State | Access |
|---|---|
| No subscription | Locked |
| Trial running | Open |
| Trial ended, no paid subscription | Locked immediately — no grace days |
| Active (or past due while Stripe retries) | Open |
| Canceled / expired / unpaid / paused | Open until paid time runs out, then the grace window, then locked |

- **One trial per merchant**, tracked by `tenant_subscriptions.trial_consumed_at`. Stripe checkout only adds the plan's trial days when it is unused, so a returning merchant is not given a second trial.
- **With Stripe** the trial runs on a Stripe subscription (no card needed to start it — `BILLING_TRIAL_WITHOUT_CARD`, on by default; a card added during the trial via Manage billing rolls it into the paid plan); Stripe cancels it at trial end if no card is on file, and the webhook locks the merchant. A plan with no trial goes through checkout and opens only once Stripe reports the subscription.
- **Without Stripe** a plan with trial days can be started from the pricing step; the hourly `billing:reconcile` **expires** it at trial end (it no longer converts to active and invoices).
- An admin-provisioned merchant is still placed on the default plan. `billing:backfill-default-plan` still exists but no longer runs on deploy — running it would hand every unsubscribed signup a free plan.

## Plan requests
Merchants ask to move plan from **Settings → Plan & billing** in their dashboard; they never write their own subscription. Each request records the plan they are on, the plan they want (upgrade, downgrade or change, judged by catalog order), an optional note, and who filed it. One open request per merchant; the merchant can withdraw it.

The **Plan requests** page (Revenue group, with a pending count on the sidebar and a queue tile on the dashboard) lists pending requests first. **Approve** moves the merchant at once through the same assign path as the Assign plan dialog: a running trial carries over, otherwise the new plan starts active with no trial, and any negotiated price is cleared because it was negotiated for the old plan. **Reject** closes the request with a reason. Both decisions are audited and reach the merchant as a dashboard notification pointing back at their billing tab. A decided request is final; a merchant who wants to try again files a new one.

## Invoices
Draft → open → paid, with void and uncollectible as end states. Line items are written as a **snapshot, not a join**: an invoice has to keep reading correctly after the plan it was generated from is renamed, repriced, or deleted.

Payment is recorded by an admin with an optional reference. Marking paid is deliberately allowed on a draft as well as an open invoice — a merchant who pays early has still paid, and refusing to record that would leave the ledger wrong to protect a workflow nobody asked for.

Numbers are `INV-YYYY-NNNN`, derived from the highest existing number for the year rather than a count, so voided rows never cause a number to be reused.

## Coupons
Percent or fixed, once / repeating / forever, with redemption caps, expiry, and plan restrictions. Named apart from the tenant-level `promo_codes` a merchant's customers use on deliveries — same idea, opposite direction.

The code cannot be edited after creation (it may already be in circulation), and a redeemed coupon cannot be deleted (it is part of the billing record for the invoices it discounted).

Coupons are pushed to Stripe on save, through the same [StripeDiscountSync](../../../../routeit-api/app/Domains/Billing/Stripe/StripeDiscountSync.php) that campaigns use. Without that they discounted locally raised invoices only — a merchant paying by card would type the code at Stripe checkout and be told it was invalid. `works_at_checkout` on the payload says whether the code actually functions, so the console can be honest about one that failed to sync.

The Stripe mechanics are shared rather than copied because the two features differ in who uses them, not in what Stripe is told — and two copies would drift on the detail that matters least to read and most to get wrong: zero-decimal currency conversion.

## Revenue
MRR and ARR per currency, subscription counts by state, plan mix, collection (outstanding / overdue / collected in 30 days), churn, and trials ending within a week. Annual plans divide by twelve so MRR means one thing across the estate; a `none` interval contributes nothing, because an out-of-band contract has no recurring amount this system knows.

## White-label became an entitlement
`AdminWhitelabelController`'s own docblock anticipated this: "today a per-merchant switch, intended to be driven by their package later". The `whitelabel_enabled` column is now an **override** resolved by [WhitelabelEntitlement](../../../../routeit-api/app/Domains/Billing/Support/WhitelabelEntitlement.php):

- column true → allowed, because an admin said so. Always wins.
- column false → ask the plan.

The override only ever grants. `false` is also the default every merchant row has carried since the column was added, so treating it as a deliberate denial would silently withhold a feature merchants had just been sold. Granting is an explicit act that leaves an audit entry; revoking is done by changing the plan.

## Stripe
Merchants pay through **Stripe Checkout**, and manage the card, the receipts and cancellation through the **Stripe Billing Portal**. Both are hosted: no card data touches Routeit, SCA/3-D Secure is handled, and card-network rules stay Stripe's problem rather than ours.

### The catalog pushes itself
Saving a plan creates or updates its Stripe **Product** and **Price** ([PlanSyncService](../../../../routeit-api/app/Domains/Billing/Stripe/PlanSyncService.php)), fired on `DB::afterCommit` so a rolled-back save cannot orphan a Stripe object. Nobody opens the Stripe dashboard to sell something.

Stripe Prices are **immutable**, so repricing a plan creates a *replacement* Price and archives the old one. That is the feature, not an inconvenience: an existing subscriber's price cannot silently move under them. Everyone who subscribes from now on gets the new amount; everyone already on the old one keeps it until an admin deliberately moves them — which the console surfaces rather than doing automatically, because migrating every subscriber to a higher price without telling them produces chargebacks and, in several jurisdictions, is not legal.

A plan with `interval: none`, a zero price, or `is_active: false` is not pushed — an out-of-band contract invoiced by a human should not look purchasable. Failures land in `plans.stripe_sync_error` and the console shows them, because a plan an admin believes is live but Stripe has never heard of is worse than one that visibly failed.

### The keys live in the database, and the console owns them
`/admin/stripe-keys` holds the publishable key, the secret key and the webhook signing secret, one set per mode. Changing one used to mean an SSH session, an `.env` edit, a `config:clear` somebody always forgot, and no record of who did it. Now it is a form, and it takes effect on the next request.

**They are encrypted at rest, and that is not optional.** Moving a secret out of `.env` and into a table *widens* who can reach it — the file was readable by one OS user; a row travels into backups, read replicas, and whatever a SQL-injection bug can touch. So the three columns are `encrypted` casts under `APP_KEY`, the same treatment `users.two_factor_secret` and `webhook_endpoints.secret` already get. The consequence is written into the migration because it is the kind of thing that gets discovered during an incident: **`APP_KEY` can never be rotated without re-entering these keys.**

A saved key never comes back out. Reads return `sk_test_••••4242` — the prefix kept deliberately, because a `sk_live_` prefix in the sandbox slot is the mistake worth catching and the last four digits alone would hide it. The columns are `$hidden` as well as encrypted, so a stray `toArray()` in some future controller is a non-event rather than a disclosure.

A secret key is **checked against Stripe before it is trusted**, and the account name Stripe reports is stored beside it, so the wrong account's keys are caught on this page instead of at a merchant's checkout. A key whose prefix disagrees with its slot is refused outright rather than saved-and-flagged: a live key authenticates perfectly against the test slot, so only that check stands between a console that says "sandbox" and real cards being charged. Every change is written to the platform audit log — who, which mode, which fields, and the account name, never the values.

### The environment stays as the fallback, permanently
`STRIPE_KEY`, `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET` — Cashier's names — are still read when the matching database field is empty. They cover **both** things the platform charges for, because it is one Stripe account.

That fallback is a decision, not a migration crutch. It is the break-glass path: if the row is wrong, unreadable because `APP_KEY` was rotated, or an admin has pasted another account's keys, an operator with SSH can still get billing working. Removing it would mean the only route to fix billing ran through a console that billing state can lock.

The fallback is **per field**, not all-or-nothing. An admin who has saved the secret key but not yet created the Stripe endpoint keeps using the environment's webhook secret; the alternative is every webhook answering 503 the moment somebody saves one field. [StripeCredentials](../../../../routeit-api/app/Domains/Billing/Stripe/StripeCredentials.php) is the single place that answers "which key" — two answers is how a deployment ends up taking payments on one account and verifying callbacks against another.

### Switching sandbox to live is not just a column
Every `prod_`, `price_`, `cus_` and `sub_` the platform has stored belongs to one account, and a `price_...` minted in test does not exist in live. So each stored id is **stamped with the mode that created it** (`plans.stripe_mode`, `tenant_subscriptions.stripe_mode`), and an id from the other mode is treated as absent rather than sent to an API that will refuse it.

Without that, flipping the switch would leave every plan pointing at a price Stripe 404s, and the symptom an admin sees is "the Subscribe button vanished" with no hint that a mode switch caused it. Instead:

- The plan catalog is **re-pushed** into the newly selected account as part of the switch. A Product that already exists there is adopted by its `routeit_plan_key` metadata rather than duplicated, so switching back and forth does not litter the dashboard.
- Merchant subscriptions are left **stranded but honest**. `isStripeBilled()` answers false, so nothing tries to cancel or reprice a subscription that does not exist on this side — but the local row keeps granting access, because the merchant did not stop paying when we changed keys. `hasStripeIdsFromAnotherMode()` distinguishes that from a merchant who is genuinely invoiced by hand, which the console needs very different words for.
- Both modes' keys are stored **side by side**. Going live is not a one-way door, and reproducing a sandbox bug later does not mean fetching keys from Stripe again.
- Going live requires typing `LIVE`, checked server-side too. A checkbox is a thing you click past; real money is not.
- Switching to a mode with no verified secret key is **refused**, rather than producing a console that reports "live" while every checkout throws "Stripe billing is not configured".

A new permission means the one-off `seed_platform_roles` migration is no longer enough, so the deploy now runs `platform:sync-roles` on every push. Without it a permission added to the enum exists in code and nowhere in the database, and the console hides the page from everyone — including the super admin whose role predates it.

### The publishable key reaches the browser from the API, not the build
`GET /api/platform/payment-config` serves the publishable key and the active mode, unauthenticated. That is correct rather than a compromise: a publishable key is designed to ship to every visitor — it can create payment tokens and nothing else.

It has to work this way round. `VITE_STRIPE_PUBLISHABLE_KEY` is baked in at build time, so an admin switching to live would move the server's account while the deployed bundle kept tokenising cards against the old one, fixable only by a redeploy. The build-time value remains the fallback for when the call fails.

One endpoint follows from one secret: Stripe issues a signing secret **per endpoint**, so a single `STRIPE_WEBHOOK_SECRET` means a single URL and a single receiver. `POST /api/webhooks/stripe` therefore dispatches subscription events *and* customer wallet top-ups, delegating the latter straight to the wallet service. `/webhooks/stripe/billing` remains as an alias. The separate wallet receiver was retired rather than left as a second path nobody would remember to configure.

Nothing else is required. Everything in `config/billing.php` has a working default, and the one variable most likely to be forgotten was removed entirely:

### The return URL is derived, not configured
Where Stripe sends a merchant back to is the origin that **asked** for the checkout, validated against the CORS allowlist ([AllowedOrigins](../../../../routeit-api/app/Support/AllowedOrigins.php)). That is better than any single configured URL: a merchant on their own subdomain, or their own custom domain, returns to the host they were actually using instead of being bounced to a hardcoded apex.

It also removes a live trap. The old default chained through an `APP_FRONTEND_URL` that **was never defined anywhere in this project**, so an unset deployment sent paying merchants to `http://localhost:5173` — payment taken, merchant stranded on a dead page.

Validation is not decoration: an unvalidated `Origin` on a redirect target is an open redirect, and Stripe would obediently send a merchant who had just paid wherever the header said. `AllowedOriginsTest` pins the lookalike hosts that must be refused (`routeit.live.attacker.com`, `acme.routeit.live.evil.com`, a wildcard used as a base). The allowlist is now shared with the CORS headers rather than duplicated, because the way two copies drift is the dangerous direction — an origin CORS rejects that checkout still redirects to.

### Webhooks are the only writer
Nothing else writes `tenant_subscriptions` on the Stripe path. Not checkout, not the portal, not the merchant's cancel button — they all tell Stripe something and let the resulting webhook land in [StripeSubscriptionSyncService](../../../../routeit-api/app/Domains/Billing/Stripe/StripeSubscriptionSyncService.php).

One writer is what makes the local row trustworthy. With two, a checkout that optimistically marked a subscription active would race the webhook that later says the card was declined, and whichever ran last would win. A checkout returning successfully is **not** proof of payment.

`stripe_webhook_events` is uniquely keyed on the Stripe event id, and the insert that claims an event catches the constraint violation: Stripe can deliver the same event **concurrently**, so two workers both find no row and both insert. Letting that bubble would be a 500 telling Stripe to retry an event another worker is handling successfully. Losing the race means somebody else has it, so the loser answers 200.

Beyond that, Stripe delivers at least once and retries for three days, so the same event *will* arrive twice; most handlers are idempotent by construction (they overwrite a mirror row), but campaign redemption is not, and that is the one a replay would corrupt. A handler that throws answers `500` so Stripe retries — answering `200` on failure tells Stripe the event was handled and loses it forever, and the ones lost that way are always the ones that say somebody paid.

### Downgrades produce negative invoices
`changePlan` uses `proration_behavior: always_invoice`, so a mid-period downgrade raises a **credit** invoice — unused time on the old plan, as a negative subtotal and total. `platform_invoices.subtotal_cents` / `discount_cents` / `total_cents` are therefore **signed**; they were unsigned originally, which either threw (webhook 500s forever, invoice never mirrors) or clamped to zero, quietly losing a credit Stripe still honoured. `credit_cents` stays unsigned — it is a magnitude we always write positive.

### Refunds, credits and chargebacks
`credit_note.created` / `.updated` is how Stripe represents a refund or write-off against an invoice, and Stripe does **not** re-send `invoice.*` when one is issued — without handling it, a refunded invoice keeps reading as paid in full on our side. The handler re-reads the invoice from Stripe and re-applies it rather than recomputing, so there is one definition of what an invoice looks like.

`charge.dispute.created` / `.closed` is recorded in the platform audit log and deliberately **not** acted on. A dispute is a decision — contest, accept, refund and part ways — and a platform that auto-restricted on one would punish the merchant whose card was stolen exactly as hard as the one defrauding it.

### Division of labour
**Stripe owns money; we own entitlements.** Status, periods, cancellation and price come down from Stripe. Which plan a Price maps to is resolved locally, because the feature grants are ours and Stripe has never heard of them. This is also why a Stripe outage cannot take the dashboard down: entitlements answer from local tables with no network call.

`billing:reconcile` therefore **skips Stripe-billed subscriptions entirely**. For those, Stripe is the clock — it ends the trial, rolls the period, raises the invoice and runs the dunning. Running both would not merely duplicate work; it would move `current_period_end` on our own schedule so the next webhook found disagreeing dates, and raise a second local invoice for a period Stripe had already invoiced. The merchant would be chased twice for one month.

### Repair paths
Webhooks are the primary path and are almost always enough. For when they are not:

- `billing:stripe-sync` pushes the catalog; `--subscriptions --stale-only` re-reads subscriptions webhooks have not touched in a day. Scheduled daily as the safety net for a dropped endpoint, a rotated signature, or an event nobody subscribed to.
- The hourly `billing:reconcile` also re-reads, from Stripe, any Stripe-billed row that is overdue for news — trialing past its trial end, or active/past due past its period end — so a missed webhook cannot keep granting access on a stale local row for more than about an hour.
- The **Stripe health panel** on `/admin/campaigns` names plans that never reached Stripe (they show no Subscribe button and look completely normal everywhere else — this is the one place that failure is loud), counts failed webhooks, and flags stale subscriptions.
- Drift is **reported, never auto-corrected**. A bug in the status mapping silently rewriting live billing rows across the estate is a much worse outcome than a number a human has to look at.
- Subscribers left on a **superseded Price** after a repricing are named in the same panel (paying X, plan now lists Y), with a per-plan "move everyone to the current price" action — prorated, and gated behind typing the plan key, which the server also requires. Never automatic: repricing a cohort without telling them produces chargebacks and, in several jurisdictions, is not legal, and the confirmation copy says so.

### The merchant is told, not just shown a banner
A banner only reaches a merchant who opens the dashboard, and the merchant whose card expired is disproportionately the one who has not logged in this week. Stripe retries a failed payment for about a fortnight and then gives up; a platform that says nothing for that fortnight has chosen to lose the account quietly.

So [SubscriptionNotifier](../../../../routeit-api/app/Domains/Billing/Services/SubscriptionNotifier.php) sends a notification **and** an email on the five moments that cost money or come as a surprise: payment failed (linking to Stripe's hosted invoice page, which is the thing that can actually take the money), payment recovered, trial ending, cancellation scheduled, and subscription ended. Each is fired only on the **transition** — Stripe re-sends `subscription.updated` for all sorts of reasons, and a merchant does not need telling five times that their subscription ended.

The "ended" message states what still works. It is the most important copy in the domain: a merchant who believes their order history is gone disputes the charge and tells people; one who knows they can still read and export everything often comes back.

### Tax numbers and card-free trials
`tax_id_collection` is **on** by default (`BILLING_COLLECT_TAX_IDS`): every merchant here is a business, and a B2B invoice without the buyer's VAT/GST number is one their accountant cannot reclaim against — which arrives as a ticket asking for a reissue. Stripe validates it, prints it on the invoice, and never blocks a merchant who has none.

`BILLING_TRIAL_WITHOUT_CARD` is **on** by default (since 2026-10-05), matching the product flow: pick a plan, start the trial, use the platform; payment details are asked for up front only on plans with no trial. A trial that ends with no card on file cancels itself in Stripe and the merchant is locked until they subscribe. Set it to false to require a card before any trial starts.

### Seats are a limit, not a multiplier
The Stripe line quantity is always **1**. `seats` is a cap enforced by `UsageService` (`PlanFeature::TEAM_SEATS`), and `effectivePriceCents()` / `monthlyRecurringCents()` both ignore it — the local model treats a plan price as flat. Passing seats as the Stripe quantity made Stripe charge seats × price while every figure in the console still read price, so a three-seat merchant was billed triple and nothing on our side showed it.

### Zero-decimal currencies
`PlanSyncService::stripeAmount` divides by 100 for JPY, KRW, VND and the rest, where our `_cents` column already holds whole units. Passing it through unchanged would charge a hundred times too much.

## Campaigns
Time-boxed offers — the opening offer, the launch month, the win-back. Distinct from coupons, which are codes a merchant types, on two counts that earn the separate table:

- A campaign can be **auto-applied**: everyone who subscribes inside the window gets it without knowing it exists.
- A campaign can grant **extra free days**, which is not a discount and has no Stripe object at all — it rides as `trial_period_days` on the checkout session. Plan trial and campaign days *add up*: an opening offer of 30 free days on a plan that already trials for 14 means 44, which is what the merchant was promised twice.

Percent and fixed-amount campaigns mirror into Stripe as Coupons (plus a Promotion Code when the campaign carries a typeable code).

Auto-applied campaigns also appear on the **public pricing page**, which is where an opening offer earns its keep — showing it only on the billing tab, after signup, means the person it is meant to convince never sees it. Code-gated offers are excluded there on purpose: they were sent to particular people for a reason, and publishing one openly hands it to everyone.

**Free days and a discount stack.** A checkout takes at most one free-days campaign and one discount campaign, so "90 days free, then half price" is one checkout, not a choice. Within a kind, a code the merchant typed always beats an auto-applied one, even when worth less — they were sent it for a reason, and silently substituting a different offer looks like the code did not work. Failing that, the most generous auto-applied campaign of that kind wins. A merchant is never shown two offers of one kind and asked to pick.

**Who can get it.** Each campaign has an audience: everyone, new merchants (have never paid for a plan — an admin setting them up or an unconverted trial does not change that), or returning merchants (paid before, then lapsed — a win-back). Returning-only offers never appear on the public pricing page.

**When a place counts.** A campaign with a limit ("the first 20") counts places one of two ways, chosen per campaign and fixed once anyone holds a place:

- *When they sign up* — the place is taken as the subscription starts, free trial included. A merchant who cancels in the trial keeps it.
- *When they first pay* — the place is reserved at signup and confirmed by the first paid invoice with a real amount (the $0 invoice that opens a trial does not count). A merchant who leaves unpaid gives the place back. A place given back after the campaign has closed goes to nobody, and the console says so.

A place moves through *in checkout* (held for up to an hour while the merchant is on the payment page, so two merchants cannot take the last one) → *reserved* → *paying / signed up*, or back to the pool as *released*. The places follow the subscription whichever way it changes — a payment, a lapsed trial, an admin cancelling — and **Merchants** on each campaign row lists who holds one and where they stand. One go per merchant: a released place cannot be retaken, so cancel-and-resubscribe cannot farm an offer.

**A discount follows its plans.** A plan-scoped discount is limited to those plans in Stripe too, so a merchant who moves to a plan outside it stops getting the discount there. Plans that are not sold online cannot be picked for a discount.

Ending a campaign stops new merchants getting it. Everyone already on it keeps what they were given — the platform promised it.

### Bonus days
An admin can grant free days to one merchant (goodwill, an outage apology, an offer applied after the fact). How it lands depends on where they are, and the response says which happened rather than guessing:

- **Trialing** → `trial_end` moves.
- **Active** → a customer **balance credit** worth those days. Stripe will not retroactively turn a paying subscription back into a trial, and forcing it would re-run billing logic nobody asked for. The credit is applied automatically to the next invoice, so the merchant gets exactly the free time promised — as money rather than as dates.
- **Manually billed** → the local period simply moves.

## Allowances and overage
`orders_per_month` used to warn or block and never bill. Blocking the 251st delivery punishes the merchant's customer for the merchant's billing tier, mid-delivery-day; warning collects nothing. So a limit can now carry a per-unit price (`plan_features.overage_cents`) and become an **allowance**.

Opt-in per plan feature. Null — what every existing row has — keeps the limit a hard cap behaving exactly as before, so turning a limit into a billed allowance is a deliberate act by an admin rather than a behaviour change that arrives with a deploy. Only volume features qualify (`OverageBillingService::METERED`): charging overage on DRIVERS or LOCATIONS would bill for provisioning the merchant was allowed to do, and those limits already refuse at the point of creation, which is the honest place.

**Invoice items, not metered prices.** Stripe's metered billing needs a second Price per plan and usage reported as it happens. Instead the charge is added when Stripe raises the renewal invoice: `invoice.created` fires roughly an hour before finalisation precisely so items can be added, and the usage figure is already computable from our own tables. One Price per plan, the allowance still visible as a limit everywhere it already was, and a merchant who never goes over sees no difference.

**Billed once, or not at all.** `subscription_overage_charges` is uniquely keyed on (subscription, feature, period start). The row is written in the same transaction that claims the period, *before* Stripe is called, so a crash between the two leaves an unbilled row an operator can see — rather than a double charge they cannot undo.

The merchant sees where they stand on the billing tab before the bill, not after. An overage line first discovered on an invoice is a dispute; the same number seen three weeks earlier is a decision to upgrade.

## Pausing
A seasonal merchant closing for three months is not churn. Cancelling and resubscribing would lose their plan, their negotiated price and any grandfathered Stripe Price — all for a gap they intend to close. So `pause_collection` is wired, with `keep_as_draft` (Stripe still raises invoices but leaves them unfinalised, so a mistaken pause is recoverable) and an optional `resumes_at`, because a merchant who has to remember is churn that looks voluntary.

Paused **restricts** — they are not paying — but the dates still apply, so a merchant who pauses mid-period keeps the time they bought and the grace window runs afterwards exactly as on a cancellation. It does not count toward MRR, and it is rendered in sky rather than slate because a merchant who intends to come back should not look like one who has gone.

One trap this guards: **Stripe reports a pause as `pause_collection`, not as a status** — a paused subscription still reads `active`. Taking the status at face value would leave a paused merchant shown as paying and still granted the plan.

The merchant's own controls offer "Pause instead" *before* Cancel, because for the merchant about to cancel it is usually the thing they actually want.

## Plan families and local currencies
A plan carries one interval, so "Growth monthly" and "Growth yearly" are separate rows that would sit on the pricing page as rival tiers. `plans.family_key` groups them, and the public page offers a monthly/annual switch over the family. The advertised saving is **computed from the real plans**, so the number on the switch cannot drift from what a merchant is charged — the usual failure of a hardcoded "save 20%".

`plans.currency_options` carries extra currencies (`{"inr": 399000}`, minor units) onto the Stripe Price as `currency_options`, so a merchant in India is quoted and charged in INR without it becoming a different plan. A currency added or repriced counts as a money change and mints a replacement Price like any other.

## Data & API
Service: [services/platformBilling.ts](../../../services/platformBilling.ts). All endpoints under `/platform/admin/billing`.

Server-side, `app/Domains/Billing/` holds four enums, six models, six services, and four controllers. `EntitlementService` caches per merchant for five minutes and is invalidated by every subscription mutation; a plan edit invalidates every merchant, since one edit can change the answer for everyone on it.

`billing:reconcile` runs hourly to lapse finished trials and land scheduled cancellations for **locally billed** subscriptions; Stripe-billed ones are skipped and reported separately. `billing:stripe-sync --subscriptions --stale-only` runs daily as the webhook safety net. Both are idempotent, so a missed run self-heals on the next.

Merchant self-serve lives at `POST /platform/merchant/billing/{checkout,portal,cancel,resume,pause,unpause,sync}` and `GET .../offers`. Admin Stripe operations are under `/platform/admin/billing/stripe/` (health, sync-plans, per-plan sync, per-plan migrate-subscribers, per-merchant sync / bonus-days / cancel, webhook replay), and campaigns under `/platform/admin/billing/campaigns`. Webhooks arrive unauthenticated at `POST /api/webhooks/stripe` (with `/webhooks/stripe/billing` as an alias), signature-verified against `STRIPE_WEBHOOK_SECRET`. One endpoint handles subscription events and wallet top-ups both, because Stripe issues a signing secret per endpoint.

Merchant-facing reads and the request writes live under `/platform/merchant/billing` (the merchant's subscription, entitlements, usage, catalog, invoices and requests; `POST`/`DELETE` on `plan-requests`), scoped to the merchant's billing permissions. Admin decisions are `GET`/`PATCH` on `/platform/admin/billing/plan-requests`. Every merchant session payload carries a compact `tenant.plan` block (key, name, status, whether it grants access, the enabled feature keys) so the dashboard can name the plan without a second request.

Enforced limits and switches, as of 2026-09-23: the five limits (orders per month at merchant and storefront create + draft publish, drivers at driver create, team seats at invite, products at product create, locations at add-location), the SLA/driver/dispatch/refund analytics endpoints (`advanced_analytics`), custom hostname claims (`custom_domain`), and the gates that predate this page (white-label surfaces, route optimization, scanner, custody, webhooks, zoning, bulk import, support tier). Whether a limit blocks or only warns is the plan's per-limit decision.

## Tests
[SubscriptionAccessLevelTest](../../../../routeit-api/tests/Unit/SubscriptionAccessLevelTest.php) pins the lapse ladder, the Stripe status mapping, the zero-decimal conversions and the seats-are-not-a-multiplier rule. Deliberately database-free, so it runs anywhere and nothing is mocked.

[SubscriptionWriteFreezeTest](../../../../routeit-api/tests/Feature/SubscriptionWriteFreezeTest.php) covers who the freeze stops and who it must never stop: reads pass, billing writes pass, order close-out passes, no-subscription and manually-billed merchants are exempt, admins are exempt, and the refusal carries its machine code.

[StripeBillingWebhookTest](../../../../routeit-api/tests/Feature/StripeBillingWebhookTest.php) exercises the endpoint for real — payloads are signed here with a test secret the way Stripe signs them, so the signature check, the replay guard and the status mapping all actually run; only the events are synthetic. It covers a wrong secret, a missing signature, a stale timestamp, a missing signing secret answering 503 rather than 200, the same event arriving twice, `incomplete` not granting a plan, `pause_collection` being read as paused despite Stripe saying active, and an unmatched subscription being acknowledged instead of retried for three days.

[AllowedOriginsTest](../../../../routeit-api/tests/Unit/AllowedOriginsTest.php) covers the origin allowlist, which now decides both the CORS headers and the checkout return URL — including the lookalike hosts a loose check would wave through.

The whole suite runs on in-memory SQLite, which is also why `tenant_subscriptions.status` is now a plain string rather than a database enum: MySQL enforced an ENUM and SQLite compiled the same column into a CHECK constraint, so widening it per-driver fixed production and left the tests rejecting the value. `SubscriptionStatus` is the single authority, enforced by the Eloquent cast and by validation.

## Not built yet
- **Stripe Tax** is wired but off by default (`BILLING_AUTOMATIC_TAX`). Turning it on without tax registrations configured in Stripe makes every checkout fail. VAT/GST number collection (`BILLING_COLLECT_TAX_IDS`) is on and works independently of it.

- **Checkout-refusal feature tests.** The webhook endpoint is covered end to end, but the checkout, portal and plan-change paths are not: they call Stripe on the first line, so testing them needs an injectable Stripe double the suite does not yet have. `StripeGateway` is the seam to mock when that is built.
- **Per-seat pricing.** Deliberately absent: the Stripe line quantity is always 1 and `seats` is a cap, not a multiplier. Charging per seat would need per-seat Prices and a quantity that tracks the roster.
- **Metered usage reported as it happens.** Overage is computed at `invoice.created` from our own tables, which is enough for monthly allowances. A plan billing by the hour, or showing a live running total inside Stripe, would need genuine metered Prices and usage records.
- **Dunning cadence of our own.** The retry schedule is Stripe's. `attempt_count` and `next_attempt_at` are mirrored so the console and the merchant can see where they are, but the platform cannot set its own retry policy here.
- **Write-blocked UI affordances.** `subscriptionAllowsWrites()` / `useSubscriptionAllowsWrites()` exist for a create surface to disable its submit and say why, but nothing consumes them yet — forward-only in the sense docs/DEVELOPMENT_RULES.md uses. Until a surface adopts one, a restricted merchant finds out by submitting and reading the server's refusal, which is correct but later than it could be. Deliberately **not** wired into sidebar locking: a restricted merchant keeps full READ access, and locking navigation would hide the history and exports the policy exists to protect.
