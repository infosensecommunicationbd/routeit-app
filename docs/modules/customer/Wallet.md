# Customer wallet

> Module: `customer` · Source: [views/tenant/customer/CustomerWalletView.tsx](../../../views/tenant/customer/CustomerWalletView.tsx) · Route `/customer/dashboard/wallet` · Documented from current code

## Route(s)
- `/customer/dashboard/wallet` — tenant subdomain (customer dashboard) ; nested under `CustomerDashboardLayout` and gated by `<ActorGuard allowedActors={['tenant_customer']} loginPath="/customer/login" />` (see [App.tsx](../../../App.tsx) line 473). Sidebar label "Wallet" — `Balance, top-ups, payment methods, refunds, promos` (see [views/tenant/customer/layout/constants.ts](../../../views/tenant/customer/layout/constants.ts)).

## Purpose
The customer wallet is where a tenant's end customer manages their prepaid delivery balance: see the current balance, review transaction history, top up funds, manage saved cards, and redeem promo codes. It is the canonical "top up + see transactions" surface for the customer app (mobile mirrors this layout).

Money is handled in major units for display (`balance`, transaction `amount`) while the API also returns `balance_cents` / `credited_cents` for float-safe math. All four tabs read from one wallet payload plus a separate payment-methods list.

## Layout & on-screen sections
Top to bottom, the page (`space-y-4`) renders:

1. **Wallet hero** ([WalletHero](../../../views/tenant/customer/wallet/components/WalletHero.tsx)) — full-width gradient card showing the `Wallet balance` label, the large formatted balance, a currency pill, and a **Top up** action (opens the top-up modal).
2. **Stats row** ([WalletStatsRow](../../../views/tenant/customer/wallet/components/WalletStatsRow.tsx)) — up to 4 cards (`Balance`, `Pending` with in-flight count, `This month spent`, `This month topped up`), modeled on the merchant Drivers page header. The `Pending` card only renders when there is at least one in-flight (`pending`) transaction; otherwise the grid reflows to 3 cards. All values are derived client-side from `wallet.transactions` (see State & interactions).
3. **Tabbed panel** — a white rounded card with [WalletTabsBar](../../../views/tenant/customer/wallet/components/WalletTabsBar.tsx) (`Activity` · `Payment methods` · `Promotions` · `Settings`) and the active tab body below it.
4. **Modals** (top-up, add payment method, redeem promo) and a **toast** render at the page root.

Tab bodies:
- **Activity** ([ActivityTab](../../../views/tenant/customer/wallet/components/ActivityTab.tsx)) — a filter pill row (`All`, `Top-ups`, `Payments`, `Refunds`, `Cashback`, `Promos`) + a search input, then a `DataTable` of transactions with columns Date (relative + absolute, default sort `desc`), Type (icon + label badge), Description (with mono order number and payment method), Amount (green `+` for credits), and Status badge. Paginated (10/page, options 10/25/50/100).
- **Payment methods** ([PaymentMethodsTab](../../../views/tenant/customer/wallet/components/PaymentMethodsTab.tsx)) — saved-method count + "Add payment method" button, then a 2-col grid of card tiles (`brand •• last4`, expiry, holder, `Default` ribbon, "Set default" / "Remove" actions).
- **Promotions** ([PromotionsTab](../../../views/tenant/customer/wallet/components/PromotionsTab.tsx)) — static promotional card + "Redeem promo code" button (opens the redeem modal). No live promo list.
- **Settings** ([SettingsTab](../../../views/tenant/customer/wallet/components/SettingsTab.tsx)) — default-payment-method picker (radio-style rows to set default) + "Add payment method".

## Components used
- [WalletHero](../../../views/tenant/customer/wallet/components/WalletHero.tsx) — balance hero card with Top up.
- [WalletStatsRow](../../../views/tenant/customer/wallet/components/WalletStatsRow.tsx) — 4 derived stat cards.
- [WalletTabsBar](../../../views/tenant/customer/wallet/components/WalletTabsBar.tsx) — segmented tab control (tabs from [constants.tsx](../../../views/tenant/customer/wallet/constants.tsx) `TABS`).
- [ActivityTab](../../../views/tenant/customer/wallet/components/ActivityTab.tsx) — transaction filters/search + `DataTable`.
- [PaymentMethodsTab](../../../views/tenant/customer/wallet/components/PaymentMethodsTab.tsx) / [SettingsTab](../../../views/tenant/customer/wallet/components/SettingsTab.tsx) — saved-card management.
- [PromotionsTab](../../../views/tenant/customer/wallet/components/PromotionsTab.tsx) — promo entry point.
- [WalletToast](../../../views/tenant/customer/wallet/components/WalletToast.tsx) — bottom-right dismissible success/error toast.
- Shared: [DataTable](../../../components/common/DataTable.tsx) (activity grid), [EmptyState](../../../components/common/EmptyState.tsx) (empty/error), [InlineLoader](../../../components/common/InlineLoader.tsx) (loading).
- Helpers from [wallet/helpers.ts](../../../views/tenant/customer/wallet/helpers.ts): `formatCurrency`, `formatRelative`, `formatDate`. Type/status/filter configs from [wallet/constants.tsx](../../../views/tenant/customer/wallet/constants.tsx).

## Data & API
All calls live in [services/wallet.ts](../../../services/wallet.ts), hitting the routeit-api against `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`) with `Authorization: Bearer <token>` and `X-Tenant-Domain` headers, parsed through `parseApiEnvelope` (`{ success, data }` envelope).

- `fetchWallet()` → `GET /customer/wallet` → `{ wallet }` (balance, balance_cents, currency, transactions[]). Transactions are normalized at the service boundary (`normalizeTransaction`): the backend's `created_at` maps to `tx.date` and `metadata.order_number` maps to `tx.orderNumber`, so the Activity Date and linked order number render, sort, and search correctly (`method` has no backend source and stays null). `redeemPromoCode` normalizes the same way.
- `fetchPaymentMethods()` → `GET /customer/payment-methods` → `{ payment_methods }`.
- `topUpWallet({ amount, payment_method_id })` → `POST /customer/wallet/top-up` → `{ wallet }` (request body in major units).
- `redeemPromoCode(code)` → `POST /customer/wallet/redeem-promo` → `{ wallet, transaction, promo, credited_cents }`.
- `addPaymentMethod(payload)` → `POST /customer/payment-methods` → `{ payment_method }`.
- `deletePaymentMethod(id)` → `DELETE /customer/payment-methods/{id}`.
- `setDefaultPaymentMethod(id)` → `POST /customer/payment-methods/{id}/set-default` → `{ payment_method }`.

On mount (and whenever `walletReloadKey` bumps), the page runs `Promise.all([fetchWallet(), fetchPaymentMethods()])`. **No polling** — there is no interval; the list refreshes only on mount, on `bumpReload()` after a top-up/redeem, or after add/set-default/remove method calls re-fetch the methods list. This is **live** API data; there is no mock fallback (the older `walletData.ts` mock was deleted).

## State & interactions
Key state in `CustomerWalletView`: `wallet`, `paymentMethods`, `activeTab` (`TabKey`), `activityFilter` + `activitySearch`, modal flags `showTopUp` / `showAddMethod` / `showRedeem`, `toast`, `isInitialLoading`, `loadError`, and `walletReloadKey` (re-fetch trigger).

- **Derived stats** (`useMemo` over `wallet.transactions`): `spentThisMonth` (non-failed `order_payment` this calendar month), `toppedUpThisMonth` (completed `top_up` this calendar month), and `pendingInFlight` + count (any `pending` status). `WalletStatsRow` hides the `Pending` card and drops to a 3-column grid when `pendingInFlightCount` is 0.
- **Filtered activity** (`useMemo`): filters by selected type then matches the search query against `description`, `orderNumber`, and `method`.
- **Top up**: `handleTopUp` calls `topUpWallet`, replaces `wallet` with the response, bumps reload, toasts "Top-up successful" (errors re-throw so the modal can show them inline).
- **Add / set default / remove method**: each mutator calls the service then re-fetches `fetchPaymentMethods()` and toasts the result.
- **Redeem promo**: `handleRedeem` calls `redeemPromoCode`, swaps in the returned `wallet`, bumps reload, and toasts `Promo redeemed: $X credited` using `credited_cents`; returns `{ success, message }` to the modal.
- No view-mode toggle, no bulk actions, no amber edit-mode, no deep-link/query-param reading on this page.

## Dialogs & modals
- **[WalletTopUpModal](../../../views/tenant/customer/dialogs/WalletTopUpModal.tsx)** — quick-amount chips (10/25/50/100), custom amount input, payment-method picker (defaults to the saved default card). Validates min $1 and a selected method, then calls `onConfirm(amount, methodId)`. Disabled when no saved methods exist.
- **[AddPaymentMethodModal](../../../views/tenant/customer/dialogs/AddPaymentMethodModal.tsx)** — card number / name / expiry (MM/YY) / CVC + "set as default" checkbox. Client-side formats and validates input, detects brand (Visa/Mastercard/Amex/Discover) from the number, and submits `{ brand, last4, exp_month, exp_year, holder_name, is_default }`. (CVC is validated but not sent.)
- **[RedeemPromoModal](../../../views/tenant/customer/dialogs/RedeemPromoModal.tsx)** — uppercase promo-code field; on success shows an inline success message and auto-closes after ~1.2s, otherwise surfaces the server error inline.

All three lock body scroll while open, reset their fields on close, and close on backdrop click. Each receives an `isSubmitting` flag (the view's `submitting` state) so its confirm/submit button shows a disabled/in-progress state while the mutation is in flight, preventing double-submit.

## Empty, loading & error states
- **Initial load** (`isInitialLoading && !wallet`): full-card `InlineLoader` with "Loading wallet...".
- **Load error** (`loadError && !wallet`): `EmptyState` "Couldn't load your wallet" + the error hint and a "Try again" button that calls `bumpReload()`.
- **Activity tab**: while `isLoading`, shows an inline "Loading transactions..." loader; with zero rows it shows an `EmptyState` whose copy adapts — "No transactions match" / "Try a different filter or search term." when a filter/search is active, otherwise "No transactions yet" / "Top up your wallet or place an order...".
- **Payment methods / Settings**: dashed-border empty cards ("No payment methods yet" / "Add your first payment method") when the list is empty.
- Mutation failures never block the page — they surface via `WalletToast` (and inline modal errors where applicable).

## File map
Page file:
- [views/tenant/customer/CustomerWalletView.tsx](../../../views/tenant/customer/CustomerWalletView.tsx) — orchestrator: fetch, derived stats, mutators, tab switch, modal/toast wiring.

`views/tenant/customer/wallet/`:
- `components/` — `WalletHero.tsx`, `WalletStatsRow.tsx`, `WalletTabsBar.tsx`, `ActivityTab.tsx`, `PaymentMethodsTab.tsx`, `PromotionsTab.tsx`, `SettingsTab.tsx`, `WalletToast.tsx`
- `constants.tsx` — `TABS`, `TYPE_CONFIG`, `STATUS_BADGES`, `ACTIVITY_FILTERS`
- `types.ts` — `TabKey`, `TabConfig`, `TypeConfig`, `StatusBadge`, `ActivityFilter`, map types
- `helpers.ts` — `formatCurrency`, `formatRelative`, `formatDate`

Dialogs (in the shared customer `dialogs/` folder, not under `wallet/`):
- [views/tenant/customer/dialogs/WalletTopUpModal.tsx](../../../views/tenant/customer/dialogs/WalletTopUpModal.tsx)
- [views/tenant/customer/dialogs/AddPaymentMethodModal.tsx](../../../views/tenant/customer/dialogs/AddPaymentMethodModal.tsx)
- [views/tenant/customer/dialogs/RedeemPromoModal.tsx](../../../views/tenant/customer/dialogs/RedeemPromoModal.tsx)

Service:
- [services/wallet.ts](../../../services/wallet.ts) — wallet + payment-methods + promo endpoints and types.

## Notes
- **No polling.** Earlier mobile/summary docs imply a live wallet; in practice this page only re-fetches on mount and after mutations (via `walletReloadKey`). There is no interval.
- **No statement export yet.** The wallet hero exposes only **Top up**; a statement/export action is not built (the previous "coming soon" stub button was removed).
- **Promotions tab is presentational** — no live list of available/active promos; it only opens the redeem modal. `PromoSummary` exists in the service types but no list endpoint is consumed here.
- **Only fixed-value codes credit the wallet.** Redeeming a promo to the wallet requires a fixed cash-value code the customer is eligible for. Percentage codes, minimum-order codes, and codes locked to a different account are declined here with a message to apply them at checkout instead — a percentage discount has no fixed amount to credit and is applied against a real order total on the Review step of the New order wizard.
- **Card data is client-faked** — `AddPaymentMethodModal` derives brand and last4 in the browser and never transmits full PAN/CVC; this is not a real PCI tokenization flow.
- Mock data (`walletData.ts`) was removed when the view was wired to `services/wallet.ts`; this surface is fully live against routeit-api.
