# Admin merchants

> Module: `admin` · Source: [views/admin/AdminMerchantsView.tsx](../../../views/admin/AdminMerchantsView.tsx) · Route `/admin/merchants` · Documented from current code

## Route(s)
- `/admin/merchants` — apex domain (routeit.live), nested under the `/admin` `AdminLayout` shell. Gated by `<ActorGuard allowedActors={['platform_admin']} loginPath="/admin/login" />` in [App.tsx](../../../App.tsx); `AdminLayout` re-checks `routeit_auth_actor_type === 'platform_admin'` and redirects to `/admin/login` as defence in depth.

## Purpose
The platform-admin merchant registry. Routeit staff use this page to see every tenant (merchant) on the platform, inspect a merchant's profile, usage metrics, admin audit trail and plan, and activate/deactivate accounts. It is a single full-width table plus a detail modal — there are no stats cards or tabs at the page level.

## Layout & on-screen sections
Top to bottom inside the admin shell content area:

1. **Header card** — rounded white card with the eyebrow `Merchants`, the `h2` title `Merchants list`, and the helper line "Ordered from latest registration to oldest. Click a row to view merchant details."
2. **Error banner** — red banner rendered only when a list-load or status-toggle call fails (`error` state).
3. **Merchants table** — a shared `DataTable<MerchantSummary>` with client search, pagination, column-toggle and a per-row action menu (see Components / State below).
4. **Merchant detail modal** — opened on row click; an 80rem two-column modal (see Dialogs & modals).

## Components used
- [DataTable](../../../components/common/DataTable.tsx) — the merchant grid. Configured with `rowIdField="id"`, `pagination` (`paginationPageSize={10}`, options `[5, 10, 25]`), `searchPlaceholder="Search..."`, `showColumnToggle`, `noRowsMessage="No merchants found."`, `onRowClicked` → opens the modal, and a single row `action` ("Toggle status"). Columns: `Merchant` (bold name), `Domain`, `Owner` (`owners[0].name`), `Owner contact` (`owners[0].email || owners[0].phone`), `Status` (Active/Inactive pill), `Created at` (locale string, default sort `desc`).
- [InlineLoader](../../../components/common/InlineLoader.tsx) — spinner shown while the Activity tab's audit log loads.
- [EmptyState](../../../components/common/EmptyState.tsx) — "No audit events yet" empty state in the Activity tab.
- [MultiSelectDropdown](../../../components/common/FilterDropdown.tsx) — `compact` event-type filter in the Activity tab.
- [MerchantDetailModal](../../../views/admin/components/merchantDetail/MerchantDetailModal.tsx) — the detail dialog described below, extracted to `views/admin/components/merchantDetail/` together with its tab components (`MerchantOverviewTab`, `MerchantActivityTab`, `MerchantPlanTab`), the `MerchantProfileEditForm` edit panel, the `useMerchantActivity` hook, and `constants.ts` (plan tiers/limits, activity-type options, `ProfileDraft`). The `MerchantDriversTab` / `MerchantCustomersTab` / `MerchantDeliveryRatesTab` tab bodies live one level up at `views/admin/components/`.
- [ConfirmDialog](../../../components/common/ConfirmDialog.tsx) — activate/deactivate confirmation for the status toggle.

The page does not render a map.

## Data & API
All data is live (no mock/local data). Endpoints are composed against `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`).

- **List** — [services/auth.ts](../../../services/auth.ts) `fetchAdminMerchants(token)` → `GET /platform/admin/merchants`, returns `{ merchants: MerchantSummary[] }`. Loaded once on mount (token read from `localStorage.routeit_auth_token`).
- **Status toggle** — `updateMerchantStatus(token, id, isActive)` → `PATCH /platform/admin/merchants/{merchantId}/status` with body `{ is_active }`, returns `{ merchant }`.
- **Detail** — [services/adminMerchants.ts](../../../services/adminMerchants.ts) `fetchMerchantDetail(merchantId)` → `GET /platform/admin/merchants/{merchantId}/detail`. Returns `MerchantDetail` = `{ merchant, plan: { tier, status, current_period_end }, usage: { orders_30d, active_drivers, monthly_revenue_cents }, activity_log_url }`. Fetched lazily when a row is selected; cached per-id in `detailCache`.
- **Audit log** — [services/activityLog.ts](../../../services/activityLog.ts) `fetchMerchantAuditLog(merchantId, { type, per_page: 25 })` → `GET /platform/admin/merchants/{merchantId}/audit-log`. Fetched lazily when the Activity tab opens. The backend filters by a single `type`; when exactly one type is selected it is passed through, otherwise the fetch is widened and the client re-filters.

No polling — all calls are one-shot on mount / row-select / tab-open / explicit refresh.

## State & interactions
Page-level state in `AdminMerchantsView` (now a ~270-line file holding just the list, the detail cache, and the column definitions): `merchants`, `isLoading`, `error`, `busyMerchantId`, `selectedMerchant`, `toggleTarget` (the row awaiting status-toggle confirmation), `listRefreshTick` (re-fetches the list after a modal save), plus the detail cache trio `detailCache` / `detailLoading` / `detailError` and a `detailRefreshTick` used to bust the cache on retry.

- **Search / sort / paginate / column-toggle** — handled in `DataTable`; default sort is `Created at desc`.
- **Row click** — sets `selectedMerchant`, which triggers the detail fetch (served from cache if present) and opens the modal.
- **Toggle status** (row action *or* the modal's Activate/Deactivate button) — `handleStatusToggle` sets `toggleTarget`, which opens a shared `ConfirmDialog` ("Deactivate \"…\"? Inactive merchants cannot sign in." when deactivating); confirming runs `performStatusToggle` → `updateMerchantStatus`, then patches the row, the open modal copy, and evicts that merchant's cached detail. The affected row's action is disabled while `busyMerchantId === row.id`.

Modal-local state (in `MerchantDetailModal`): `activeTab` (`overview` | `activity` | `plan` | `drivers` | `customers` | `delivery`), `editMode`, and the edit drafts `statusDraft` / `profileDraft`; the Activity tab's state (`activityEntries`, `activityLoading`, `activityError`, `activityTypeFilter`, `activityRefreshTick`) lives in the `useMerchantActivity` hook.

- **Edit mode (amber)** — the Edit button switches the modal into an amber-ringed edit state (header turns amber, "Editing" badge); the left column swaps to `MerchantProfileEditForm` (name, domain, contact email/phone, address, website, plus a status select). Save builds a `MerchantProfilePatch` and persists it through `updateMerchant`, then busts the detail cache and refreshes the list; Discard restores the drafts from the loaded detail.
- **Deep-link** — none; the page does not read/write the URL beyond its own route.

## Dialogs & modals
**`MerchantDetailModal`** — fixed-overlay, `max-w-[80rem]` two-column modal matching the CustomerDetailModal / OrderDetailModal / DriverDetailModal contract.

- **Header** — merchant initials avatar, name, Active/Inactive pill, domain; Edit / (Discard + Save changes) buttons and a Close button. In edit mode the header goes amber with an "Editing" badge.
- **Left column** — profile block (Domain, Plan tier from `detail.plan.tier`, Support tier "Standard", Signed up, Owner + email) *or*, in edit mode, the `MerchantProfileEditForm` panel (name, domain, contact email/phone, address, website, status select). Below: **Quick actions** (Impersonate — placeholder, logs a warning; Deactivate/Activate; Email mailto), a **Contact** card (mailto / tel links), and the **Merchant ID** code block.
- **Right column — tabs**:
  - **Overview** — four metric tiles (Orders 30d, Active drivers, Monthly revenue from `monthly_revenue_cents / 100`, Last activity = "Today"/"Inactive") plus an Account summary; shows `…` while `detailLoading` and `-` when a value is null. A red retry banner appears on `detailError`.
  - **Activity** — "Admin activity log" with the `MultiSelectDropdown` event-type filter (Login, Profile updated, Order created, Merchant status changed) and a Refresh button; renders a timeline of audit entries (title, user-agent/IP/description meta, timestamp). Uses `InlineLoader` / error banner / `EmptyState`.
  - **Plan** — current plan card (tier + price from the `planLimits` map in `merchantDetail/constants.ts`, plan status), an "Upgrade" button (placeholder, logs a warning), and Orders/month + Active-drivers usage bars. Footnote: plan tier is a placeholder until billing ships server-side.
  - **Drivers / Customers / Delivery rates** — per-merchant roster, customer list, and delivery-rate tabs rendered by `MerchantDriversTab` / `MerchantCustomersTab` / `MerchantDeliveryRatesTab` (at `views/admin/components/`).

## Empty, loading & error states
- **List loading** — `DataTable` shows its own loading state via the `loading={isLoading}` prop. When there is no token the load is skipped (loading set false, table empty).
- **No merchants** — `DataTable` renders `noRowsMessage="No merchants found."`
- **List / toggle error** — red page-level banner from `error`.
- **Detail error** — inline rose retry banner on the Overview and Plan tabs (Retry busts the cache and refetches). While detail loads, metrics show `…`.
- **Activity** — `InlineLoader` ("Loading audit trail…") while fetching; rose "Try again" banner on error; `EmptyState` ("No audit events yet" / "Merchant changes and admin actions will appear here.") when empty.

## File map
The page file holds the list, the detail cache, and the column definitions (~270 lines); the detail modal lives in its own folder:

- [views/admin/AdminMerchantsView.tsx](../../../views/admin/AdminMerchantsView.tsx) — this page (list + cache + columns + confirm dialog wiring).
- [views/admin/components/merchantDetail/](../../../views/admin/components/merchantDetail) — `MerchantDetailModal.tsx` (shell + header + left column + tab bar), `MerchantOverviewTab.tsx`, `MerchantActivityTab.tsx`, `MerchantPlanTab.tsx`, `MerchantProfileEditForm.tsx`, `useMerchantActivity.ts` (audit-log state + fetch), `constants.ts` (plan tiers/limits, activity types, `ProfileDraft` helpers).
- [views/admin/components/](../../../views/admin/components) — `MerchantDriversTab.tsx`, `MerchantCustomersTab.tsx`, `MerchantDeliveryRatesTab.tsx` (tab bodies shared with the modal).
- [views/admin/AdminLayout.tsx](../../../views/admin/AdminLayout.tsx) — admin shell (sidebar nav, dark-mode scope, logout) wrapping all `/admin/*` routes.
- [views/admin/AdminDashboardView.tsx](../../../views/admin/AdminDashboardView.tsx), [AdminPayoutsView.tsx](../../../views/admin/AdminPayoutsView.tsx), [AdminMapProvidersView.tsx](../../../views/admin/AdminMapProvidersView.tsx) — sibling admin pages.

Shared components: `components/common/{DataTable,InlineLoader,EmptyState,FilterDropdown,ConfirmDialog}.tsx`. Services: `services/{auth,adminMerchants,activityLog}.ts`.

## Notes
- The `MerchantDetailModal` lives under `views/admin/components/merchantDetail/` (extracted from the page file); the page imports it and passes the cached detail + toggle/save callbacks down.
- **Known TODO(api) gaps (in code):** plan tier and support tier are placeholders — the billing system is not yet built server-side, so the "Upgrade" button is local-only / logs a warning. Impersonation is a placeholder (`console.warn`, tracked as `fe-admin-impersonate` in ProgressReportView). `planLimits` (Starter/Growth/Pro/Enterprise order & driver caps and prices) is a hard-coded client-side map in `merchantDetail/constants.ts`, not from the API.
- Activity audit log is filterable by a single `type` server-side; multi-select widens the fetch and re-filters client-side, so counts reflect the widened page (`per_page: 25`).
