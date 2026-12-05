# Customer rewards

> Module: `customer` · Source: [views/tenant/customer/CustomerRewardsView.tsx](../../../views/tenant/customer/CustomerRewardsView.tsx) · Route `/customer/dashboard/rewards` · Documented from current code

## Route(s)
- `/customer/dashboard/rewards` — tenant subdomain (customer dashboard) ; nested under `CustomerDashboardLayout` and gated by `<ActorGuard allowedActors={['tenant_customer']} loginPath="/customer/login" />` (see [App.tsx](../../../App.tsx)). Sidebar label "Rewards" — `Rewards balance, history, and redeem for coupons` (see [views/tenant/customer/layout/constants.ts](../../../views/tenant/customer/layout/constants.ts)).
- The sidebar **Rewards** item (and its search shortcut) only render when the store has the rewards program enabled. The customer layout reads `points_enabled` from the `/auth/me` tenant block — cached locally so it doesn't flash — mirroring how `map_provider` is threaded. When the program is off the page is unreachable (see Empty, loading & error states).

## Purpose
The rewards page is the customer's rewards home: it shows how many rewards they've earned with this store, the full history of rewards earned and spent, and the **reward catalog** — the merchant's list of rewards-priced offers the customer can redeem for a coupon code to use on a future order. Customers earn rewards automatically once an order is delivered (the rate is set by the merchant), then spend them here on a reward; redeeming mints a single-use coupon they apply on the next order. The page also surfaces the store's **advertised offers** — public promo codes anyone can apply at checkout without spending rewards.

The whole program is opt-in per store — when the merchant hasn't turned rewards on, the **Rewards** item is hidden from the customer's sidebar and search entirely, and visiting the page directly bounces back to the dashboard, so nothing rewards-related shows.

## Layout & on-screen sections
Top to bottom, the page (`space-y-4`) renders:

1. **Rewards card** — a compact gradient card showing the `Routeit rewards` wordmark, the rewards balance, a one-line earn-rate summary in the store's currency, a progress bar toward the next reward (or a "ready to redeem" state when one is already affordable), and a thin strip of lifetime figures (earned / redeemed / rewards available). The earn rate is stated exactly as the merchant configured it — a fractional rate reads as the spend needed for one whole reward ("earn 1 reward per $400.00") rather than a rounded fraction, because rewards are whole numbers counted per order.
2. **How rewards work** — the customer-side mirror of the merchant's rewards settings: the earn rate, which order statuses award rewards, what is left out of the earnable total (tax, tips, delivery fees), how long earned rewards stay valid, and how long a redeemed coupon lasts. Every line is the store's own saved configuration.
3. **Rewards** — a grid of reward cards, one per active offer. Each card shows the discount (e.g. "$5.00 off" or "10% off"), the reward name and optional description, any minimum-order note, the cost in rewards, and a **Redeem** button that's disabled (with an "earn N more" tooltip) until the balance covers the cost. Empty when the merchant hasn't added any rewards yet.
4. **Offers** (only when the store has advertised codes) — a grid of advertised public codes; each is a copyable code with its discount, shown so customers can apply it at checkout.
5. **Rewards activity** — a card listing every rewards movement newest-first: each row shows the reason (e.g. the order or reward it came from), an Earned / Redeemed / Reversed label with its date, and the signed rewards amount (green for earned, red for spent or reversed).
6. **Redeem reward modal** renders at the page root.

The rewards balance is also reachable from the create-order flow: customers redeem a reward here for a coupon code and then enter that code on the **Review & place** step of the **New order** wizard to take the discount off their delivery total. Advertised public codes are also teased on the customer dashboard home. Merchants can apply the same codes on a customer's behalf — the dashboard **Add order** wizard's Review step carries the same coupon card, and customer-locked rewards coupons validate against the order's selected customer.

## Components used
- [CustomerRewardsView](../../../views/tenant/customer/CustomerRewardsView.tsx) — orchestrator: loads the balance, ledger, reward catalog, and advertised offers, renders the hero, rewards grid, offers, and activity, and wires the redeem-reward modal.
- [RewardsProgramCard](../../../views/tenant/customer/rewards/RewardsProgramCard.tsx) — "How rewards work": the merchant's saved earn rate, earning statuses, exclusions, and expiry windows.
- [RedeemRewardModal](../../../views/tenant/customer/rewards/RedeemRewardModal.tsx) — confirm + result dialog for redeeming one catalog reward.
- [AdvertisedCodeCard](../../../views/tenant/customer/rewards/AdvertisedCodeCard.tsx) — one copyable advertised code (reused by the dashboard offers teaser).
- Helper [rewardsFormat.ts](../../../views/tenant/customer/rewards/rewardsFormat.ts) — `formatDiscount(type, value)` → "$5.00 off" / "10% off".
- Shared helper [services/loyaltyRate.ts](../../../services/loyaltyRate.ts) — `earnRateCopy()` / `rewardsForSpend()`: the single source for earn-rate wording and the whole-increment, floored-per-order reward math. The merchant's Settings → Rewards preview line uses the same helper, so both sides describe the program identically.
- Shared: [EmptyState](../../../components/common/EmptyState.tsx) (empty / disabled / error), [InlineLoader](../../../components/common/InlineLoader.tsx) (loading), [WalletToast](../../../views/tenant/customer/wallet/components/WalletToast.tsx) (success toast).
- Helper `formatCurrency` from [wallet/helpers.ts](../../../views/tenant/customer/wallet/helpers.ts).

## Data & API
All calls live in [services/loyalty.ts](../../../services/loyalty.ts), hitting the routeit-api against `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`) with `Authorization: Bearer <token>` and `X-Tenant-Domain` headers, parsed through `parseApiEnvelope`. (The frontend service file keeps its `loyalty` name because it talks to the backend's `/loyalty` domain, which is unchanged.)

- `fetchLoyalty()` → `GET /customer/loyalty` → `{ enabled, settings, account }` (balance + lifetime totals + public program settings). `settings` carries the merchant's full rewards configuration — `points_per_dollar`, `spend_increment`, `redeem_points`, `redeem_value`, `min_redeem_points`, `points_expiry_days`, `coupon_expiry_days`, `earning_statuses`, `exclude_tax`, `exclude_tip`, `exclude_delivery_fee` — so the customer page states the same rules the merchant saved.
- `fetchLoyaltyTransactions()` → `GET /customer/loyalty/transactions` → `{ transactions }` (the ledger; loaded only when the program is enabled).
- `fetchRewards()` → `GET /customer/loyalty/rewards` → `{ rewards }` (the active reward catalog).
- `redeemReward(id)` → `POST /customer/loyalty/rewards/{id}/redeem` → `{ code, name, discount_type, discount, discount_value, expires_at, points_spent, points_balance }` (deducts the reward's cost and mints a single-use, customer-locked coupon valued from the reward).
- `fetchPublicCodes()` → `GET /customer/loyalty/codes` → `{ codes }` (advertised public promo codes; empty when the program is off).
- `validateCoupon(code, orderTotal)` → `POST /customer/coupons/validate` → `{ valid, code, discount }` — used by the create-order wizard for a live discount preview; resolves `{ valid: false, message }` for an invalid/expired/foreign code rather than throwing.

On mount, when `enabled` is true the page loads the ledger, the reward catalog, and the advertised codes in parallel. **No polling** — the page re-fetches on mount and after a successful redemption.

## State & interactions
Key state in `CustomerRewardsView`: `loyalty` (enabled + settings + account), `transactions`, `rewards`, `codes`, `isLoading`, `loadError`, `reloadKey` (re-fetch trigger), `redeemTarget` (the reward being redeemed), and `toast`.

- **Affordability**: each reward card's Redeem button is enabled only when `balance ≥ cost_points`; otherwise it shows "Not enough" with a tooltip.
- **Redeem flow**: clicking Redeem opens `RedeemRewardModal` for that reward; on confirm it calls `redeemReward(id)`, the page bumps `reloadKey` (refreshing balance + ledger + catalog), and toasts the new coupon code + its discount.
- Rewards accrue server-side when an order is delivered, so a freshly delivered order's rewards appear after the next load of this page.

## Dialogs & modals
- **[RedeemRewardModal](../../../views/tenant/customer/rewards/RedeemRewardModal.tsx)** — confirms the cost and the balance-after for the chosen reward, then on confirm mints the coupon and switches to a success state showing the **coupon code** with a copy-to-clipboard button and its discount. Blocks the action with an inline message when the customer can't afford the reward. Locks body scroll while open, resets on close, and closes on backdrop click.

## Empty, loading & error states
- **Initial load**: full-card `InlineLoader` with "Loading rewards...".
- **Load error**: `EmptyState` "Couldn't load your rewards" + the error hint and a "Try again" button.
- **Program off**: when the store hasn't enabled rewards, the page isn't reachable — the **Rewards** nav item and its search shortcut are hidden, and the view redirects to the dashboard (`<Navigate replace>`) rather than rendering anything.
- **No rewards**: when the program is on but the merchant hasn't added any rewards, the Rewards card shows "No rewards yet" / "This merchant hasn't added any rewards. Check back soon — your balance is saved."
- **No offers**: when there are no advertised public codes the whole Offers section is omitted.
- **No activity**: when the program is on but the customer hasn't earned yet, the activity card shows "No rewards activity yet" / "Place an order — once it's delivered you'll start earning rewards."
- **Redeem failures**: surfaced inline inside the redeem-reward modal; the page itself never blocks.

## File map
Page file:
- [views/tenant/customer/CustomerRewardsView.tsx](../../../views/tenant/customer/CustomerRewardsView.tsx) — orchestrator: fetch, rewards grid, offers, activity, redeem-reward-modal wiring.

`views/tenant/customer/rewards/`:
- `RedeemRewardModal.tsx` — confirm + result dialog for redeeming a catalog reward.
- `AdvertisedCodeCard.tsx` — one copyable advertised public code.
- `rewardsFormat.ts` — discount-label formatting shared across the rewards surfaces.

`views/tenant/customer/dashboardHome/components/`:
- `OffersTeaser.tsx` — self-gating advertised-offers strip on the dashboard home (renders nothing when the program is off or there are no advertised codes).

Service:
- [services/loyalty.ts](../../../services/loyalty.ts) — customer rewards + reward + coupon endpoints (and the merchant settings / reward-catalog / public-code endpoints used by the merchant Rewards settings tab).

## Notes
- **Per-store balances.** Rewards are scoped to the (store, customer) pair — each merchant runs its own program, so a customer's balance with one store is independent of any other.
- **Earned on delivery.** Rewards accrue when an order reaches `delivered` (not at placement), so they can be cleanly reversed if an order is later cancelled. The earning base, rate, expiry windows, and which fees are excluded are all merchant-configurable.
- **Merchant-authored catalog.** What a customer can redeem is the merchant's reward catalog — each reward has a discount (fixed amount or percent), a cost, and an optional minimum order. Redeeming mints a single-use, customer-locked coupon valued from the reward; the create-order wizard validates and caps it server-side at create time, exactly like any other promo code.
- **Advertised public codes.** Separately, merchants can publish shared codes (no rewards needed) that are advertised on the Rewards page and the dashboard home and applied at checkout.
- **Merchant + admin control.** A merchant turns the program on, tunes the earn rate and expiry, and authors the reward catalog + public codes from Settings → Rewards; a platform admin can enable/disable the program per merchant from the admin merchant detail.
