# Driver referrals

> Module: `driver` · Source: [views/tenant/driver/DriverReferralsView.tsx](../../../views/tenant/driver/DriverReferralsView.tsx) · Route `/driver/dashboard/referrals` · Documented from current code

## Route(s)
- `/driver/dashboard/referrals` — tenant subdomain (driver dashboard) ; gated by `<ActorGuard allowedActors={['tenant_driver']} loginPath="/driver/login" />` and nested under `DriverDashboardLayout` (see [App.tsx](../../../App.tsx) lines 444-456). Sidebar entry registered in [layout/helpers.ts](../../../views/tenant/driver/layout/helpers.ts) and [layout/constants.ts](../../../views/tenant/driver/layout/constants.ts).

## Purpose
The page a signed-in driver uses to refer other drivers and track the rewards from those referrals. It surfaces the driver's personal referral code and invite link (issued by the backend), three lifetime stat cards, and a history table of every driver they have invited along with each referral's status and reward.

The reward model is "first delivery, no approval": a driver earns a fixed bonus per invited driver once that invited driver completes their *first* delivery. The UI repeatedly reassures the referrer that rewards are added automatically and are not waiting on anyone's approval.

## Layout & on-screen sections
Top to bottom (single scrolling column, `dashboard-page space-y-4 pb-8`):
1. **Header** — `h1` "Referrals" with subtitle "Invite drivers and earn rewards when they complete their first delivery."
2. **Error banner** (conditional) — red dismissible strip shown when either fetch fails; has a "Dismiss" button that clears the error.
3. **Stats row** (`ReferralStatsRow`) — three cards: "Drivers invited" (blue), "Completed first delivery" (emerald), "Total earned" (amber, formatted `$earned.toFixed(2)`).
4. **Two-column grid** (`grid-cols-1 lg:grid-cols-3`):
   - Left (`lg:col-span-1`): `ReferralCodeCard` — referral code, invite link, and a "Share invite" button.
   - Right (`lg:col-span-2`): `ReferralHistoryTable` — referral history table / mobile cards / empty state.

## Components used
- [ReferralStatsRow](../../../views/tenant/driver/referrals/components/ReferralStatsRow.tsx) — three `StatCard`s (invited / completed / earned); each shows a pulse skeleton while `loading`.
- [ReferralCodeCard](../../../views/tenant/driver/referrals/components/ReferralCodeCard.tsx) — renders the code and invite link, a "Share invite" button, and two copy buttons. Reuses `CopyButton` imported from [dashboardHome/components/ReferEarnModal](../../../views/tenant/driver/dashboardHome/components/ReferEarnModal.tsx).
- [ReferralHistoryTable](../../../views/tenant/driver/referrals/components/ReferralHistoryTable.tsx) — desktop `<table>` plus a `sm:hidden` mobile card list; owns its own loading skeleton and empty state.

No shared `DataTable` / `MapContainer` / `EmptyState` / `InlineLoader` are used here — each child component renders its own bespoke skeleton/empty markup.

## Data & API
All data is live (no mocks), fetched through [services/referrals.ts](../../../services/referrals.ts). The service builds `Authorization: Bearer <token>` + `X-Tenant-Domain` headers from `getAuthSession()` and uses `fetchWithDiagnostics` / `parseApiEnvelope` (`{ success, data, message }` envelope).

The page calls two endpoints once on mount (no polling — single fetch, manual error-dismiss only):
- `fetchDriverReferralInfo()` → **GET** `/driver/referrals/info` → `DriverReferralInfo` (`code`, `link`, `reward_per_driver`, `invited`, `completed`, `earned`).
- `fetchDriverReferrals()` → **GET** `/driver/referrals` → `DriverReferral[]` (`id`, `referred_name`, `status`, `invited_at`, `completed_at`, `reward_amount`).

`API_BASE_URL` comes from `import.meta.env.VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`). The same service module also exposes merchant-side referral calls (`/platform/merchant/referrals*`), but this driver page does not use them.

## State & interactions
Local state in `DriverReferralsView`:
- `info: DriverReferralInfo | null`, `referrals: DriverReferral[]`
- `infoLoading`, `listLoading` (separate loading flags so the two fetches resolve independently)
- `error: string | null`

`load()` is a `useCallback` run from `useEffect` on mount. It fires both fetches in parallel and uses a `cancelled` flag (returned as the effect cleanup) to ignore late resolutions after unmount. Error handling is deliberate: an info-fetch failure sets the error message directly, while a history-fetch failure only sets a fallback message **if** there isn't already a (more important) info error (`setError((prev) => prev ?? '...')`) so a failed history load is surfaced rather than hidden behind the empty state.

User actions:
- **Copy code / Copy link** — `CopyButton` writes the value to the clipboard; both are `disabled` until the real code arrives (`ready = !loading && code.length > 0`).
- **Share invite** — `handleShare()` uses the Web Share API (`navigator.share`) when available, falling back to copying the link to the clipboard; share text includes the reward label and code. No-op when not `ready` or when the user cancels.
- **Dismiss** — clears the error banner.

No filters, view-mode toggles, bulk actions, edit-mode (amber), or deep-links on this page.

Design note (from the source comment): the code/link come **only** from the backend (`info.code` / `info.link`); the client never reconstructs a code locally because the real code is keyed off the driver id, so a guessed code would never attribute on redemption. While loading, `ReferralCodeCard` shows a skeleton instead of a fabricated code.

## Dialogs & modals
None. This page has no dialogs or modals — the only sharing affordance is the native Web Share sheet triggered by the OS via `navigator.share` (not a React modal).

## Empty, loading & error states
- **Loading (stats)** — each `StatCard` shows an `h-6 w-16` pulse block while `infoLoading`.
- **Loading (code card)** — code and link render as `animate-pulse` skeleton bars (`aria-label="Loading referral code"` / `"Loading invite link"`); copy and share buttons are disabled.
- **Loading (history)** — `ReferralHistoryTable` renders three `h-14` pulse rows while `listLoading`.
- **Empty (history)** — when `referrals.length === 0`, a centered empty card: gift icon, "No referrals yet", "Share your code to get started - you'll see your invited drivers here."
- **Error** — red banner at the top of the page with the error text and a "Dismiss" button; non-blocking (the rest of the page still renders with whatever data loaded).

## File map
The page's own folder is shallow — only a `components/` subfolder, no `dialogs/`, `filters/`, `main/`, or `tabs/`:

```
views/tenant/driver/
  DriverReferralsView.tsx          # the page (this doc)
  referrals/
    components/
      ReferralStatsRow.tsx         # 3 lifetime stat cards (invited / completed / earned)
      ReferralCodeCard.tsx         # code + invite link + share/copy
      ReferralHistoryTable.tsx     # desktop table + mobile cards + empty/loading
```

## Notes
- **Status labels diverge from the enum keys.** `DriverReferral.status` is `'pending' | 'completed' | 'rewarded'`, but `ReferralHistoryTable` maps these to display labels via `STATUS_STYLES`: `pending → "Awaiting first delivery"` (amber), `completed → "Completed"` (blue), `rewarded → "Rewarded"` (emerald). "Pending" intentionally reads as "awaiting first delivery" (not "awaiting approval") to avoid implying anyone must approve the reward. Unknown statuses fall back to the `pending` tone.
- **No polling.** Data loads once on mount; there is no interval refresh and no manual "refresh" button — only the error "Dismiss" affordance.
- **Reward amounts** are rendered with `toFixed(2)` and a `$` prefix; a zero/absent reward renders as `-` in the table.
- **Dates** are formatted via `toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })`; `null`/missing dates render `-`.
- The footer note in the history table and the `PENDING_HINT` tooltip both reinforce that rewards post automatically on the invited driver's first delivery with no approval step.
