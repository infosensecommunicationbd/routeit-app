# Drivers

> Module: `dashboard` · Source: [views/dashboard/drivers/DriversView.tsx](../../../views/dashboard/drivers/DriversView.tsx) · Routes `/dashboard/drivers` and `/dashboard/drivers/trash` · Documented from current code

## Route(s)
- `/dashboard/drivers` — tenant subdomain dashboard ; rendered inside the authenticated `DashboardLayout` shell (see [App.tsx](../../../App.tsx) `<Route path="drivers" element={<DriversView />} />`). Active branch from the topbar branch switcher scopes the list.
- `/dashboard/drivers/trash` — same component; the trailing `/trash` segment flips the page into the soft-deleted ("trash") view. Both routes map to `DriversView`, so the sidebar "Drivers" item stays highlighted in either mode (prefix match).
- Related sibling routes (separate page components, not this view): `drivers/:id` → [DriverDetailPage](../../../views/dashboard/drivers/DriverDetailPage.tsx), `drivers/:id/edit` → [DriverEditPage](../../../views/dashboard/drivers/DriverEditPage.tsx).

## Purpose
The merchant-facing fleet roster. A merchant (or branch operator) sees every driver belonging to the tenant — or to the active branch — with live status, ratings, deliveries, and today's earnings, plus the controls to add drivers, force them offline, assign orders, configure auto-assign rules, and soft-delete / restore / permanently delete records.

The `trashView` is the same page in a "recycle bin" mode: it lists soft-deleted drivers and swaps the row/bulk actions for Restore and Delete forever. The view is URL-driven (`/trash` suffix) so the topbar title and browser back-button stay coherent; the kebab "Trash" item navigates rather than toggling local state.

## Layout & on-screen sections
Top to bottom inside `<div className="dashboard-page">`:
1. **Stats cards row** ([DriversStatsCards](../../../views/dashboard/drivers/main/components/DriversStatsCards.tsx)) — a 6-up grid: Total drivers, Online, Idle, Busy, Avg rating, Today's earnings. "Online" is a driver on duty and free (the legacy `available` value is shown and counted as Online — see `services/driverStatus.ts`). Values prefer the server global stats; while those load they fall back to counts derived from the loaded page.
2. **Action bar** ([DriversActionBar](../../../views/dashboard/drivers/main/components/DriversActionBar.tsx)) — left: "Add driver" button (`#2548AB`). Right: an "Auto-assign" toggle (`ToggleSwitch`), a "Rules" button (opens the assignment-rules modal), and a table/cards view-mode segmented toggle.
3. **Bulk actions bar** ([DriverBulkActionsBar](../../../views/dashboard/drivers/filters/BulkActionsBar.tsx)) — only renders when `selectedDriverIds.length > 0`. Active list: Assign order, Message, Force offline, Delete, Clear selection. Trash list: only Delete forever + Clear selection.
4. **Table / card section** ([DriversTableSection](../../../views/dashboard/drivers/main/components/DriversTableSection.tsx)) — a shared `DataTable` in `table` mode, or a `DriverCardGrid` swapped in via `bodyReplacement` when view-mode is `cards`. Hosts the search box, advanced-filter panel, date-range picker, column toggle, CSV export, pagination, per-row kebab actions, and the Trash toolbar/kebab badge.
5. **Modals, confirm dialogs, and toast** — mounted at the end (see Dialogs & modals).

## Components used
- [DriversStatsCards](../../../views/dashboard/drivers/main/components/DriversStatsCards.tsx) — the 6 stat tiles.
- [DriversActionBar](../../../views/dashboard/drivers/main/components/DriversActionBar.tsx) — add / auto-assign / rules / view-mode controls; uses shared [ToggleSwitch](../../../components/common/ToggleSwitch.tsx).
- [DriversTableSection](../../../views/dashboard/drivers/main/components/DriversTableSection.tsx) — wraps shared [DataTable](../../../components/common/DataTable.tsx) with row actions, kebab, CSV export, column toggle, and a `bodyReplacement` for cards.
- [DriverCardGrid](../../../views/dashboard/drivers/components/DriverCardGrid.tsx) — card-mode grid; uses [ProfileAvatar](../../../components/common/ProfileAvatar.tsx), [KebabMenu](../../../components/common/KebabMenu.tsx), and the shared [DriverRating](../../../components/common/DriverRating.tsx) chip for the rating metric.
- [getDriverColumns](../../../views/dashboard/drivers/components/DriverColumns.tsx) — `ColDef<Driver>[]` (Driver name w/ avatar + `Link` to detail page, status badge, vehicle, rating, deliveries, earnings, docs). The name/identity cell now also shows an inline star rating; both it and the standalone Rating column render via the shared [DriverRating](../../../components/common/DriverRating.tsx) component — the single source of truth for the amber-star + `rating.toFixed(1)` chip reused across the orders, deliveries, and customer surfaces.
- [DriverAdvancedFilters](../../../views/dashboard/drivers/filters/AdvancedFilters.tsx) — 5 `MultiSelectDropdown`s (Status, Rating, Active orders, Tickets, Inactivity) rendered into the DataTable `filterPanel`.
- [DriverBulkActionsBar](../../../views/dashboard/drivers/filters/BulkActionsBar.tsx) — selection action strip.
- [DriversConfirmDialogs](../../../views/dashboard/drivers/main/components/DriversConfirmDialogs.tsx) — restore + force-delete confirm modals.
- [DriversToast](../../../views/dashboard/drivers/main/components/DriversToast.tsx) — bottom-right success/feedback toast (auto-dismiss ~2.5s).
- [AddDriverModal](../../../views/dashboard/drivers/dialogs/AddDriverModal.tsx) and [AssignmentRulesModal](../../../views/dashboard/drivers/dialogs/AssignmentRulesModal.tsx) — see Dialogs.
- Shared toolbar pieces: [FilterButton / ClearAllButton / MultiSelectDropdown](../../../components/common/FilterDropdown.tsx) and the orders [DateRangePicker](../../../views/dashboard/orders/components/DateRangePicker.tsx).
- Helper formatters from [DriverHelpers](../../../views/dashboard/drivers/components/DriverHelpers.tsx) (`getStatusColor`, `formatCurrency`, `getVehicleIcon`).

## Data & API
Live API via [services/drivers.ts](../../../services/drivers.ts) (Bearer token + `X-Tenant-Domain` header, `tenant_id` query/body param). All paths are under `/platform/merchant/drivers`. There is **no polling** — fetches are effect-driven and re-run when their dependencies (sort, status, search, branch, `listRefreshKey`) change.

Data loading is centralized in [useDriversData](../../../views/dashboard/drivers/main/useDriversData.ts):
- `GET /platform/merchant/drivers` (`fetchDrivers`, `per_page: 100`) — main list. Sends `sort_by`, `sort_dir`, `search`, `status` (comma-joined), `trash` (`active` | `only`), `location_id`. API rows are mapped to the local `Driver` shape via `apiToLocal`.
- `GET /platform/merchant/drivers/stats` (`fetchDriverStats`) — global stat tiles, independent of pagination/filters.
- `GET /platform/merchant/drivers` with `per_page: 1, trash: 'only'` — fetches just the pagination total to power the kebab "Trash" badge.

Dispatch settings (the "Auto-assign" toggle + Rules modal):
- `GET /platform/merchant/drivers/dispatch-settings` (`fetchDispatchSettings`) — loaded once on mount.
- `PUT /platform/merchant/drivers/dispatch-settings` (`updateDispatchSettings`) — saved when the Rules modal saves or the Auto-assign toggle flips.

Mutations from [useDriverActions](../../../views/dashboard/drivers/main/useDriverActions.ts):
- `POST /platform/merchant/drivers` (`createDriver`), then optional `POST /platform/merchant/drivers/{id}/avatar` (`uploadDriverAvatar`) if a photo was attached.
- `PATCH /platform/merchant/drivers/{id}/status` (`updateDriverStatus`) — single and bulk "Force offline" (fan-out via `Promise.all`).
- `DELETE /platform/merchant/drivers/{id}` (`deleteDriver`) — single move-to-trash.
- `POST /platform/merchant/drivers/bulk-delete` (`bulkDeleteDrivers`) — multi move-to-trash.
- `POST /platform/merchant/drivers/{id}/restore` (`restoreDriver`).
- `DELETE /platform/merchant/drivers/{id}/force` (`forceDeleteDriver`) — single and bulk permanent delete (bulk fans out via `Promise.allSettled`).

**Client-side only:** rating, active-orders, tickets, inactivity, and join-date-range filters are applied in a `useMemo` over the loaded list — the API does not yet support them (only status/search/trash are server-side). Stats counts shown in tiles prefer `stats?.*` and fall back to per-page derivations.

## State & interactions
- **View mode** — `viewMode: 'table' | 'cards'` (in-memory; the card "customize" hidden-fields set is read from `localStorage` key `routeit-driver-card-view:{pathname}`).
- **Status pills + advanced filters** — `selectedStatus` (server-applied) plus `ratingFilter`, `activeOrdersFilter`, `ticketFilter`, `inactiveFilter`, `dateFrom`, `dateTo` (client-applied). `activeFilterCount` drives the Filter/Clear-all badges.
- **Filter persistence** — hydrated on mount from `localStorage` (`routeit_drivers_filters_v1`, versioned) via `readSavedDriverFilters`; writes are debounced ~500ms by [useDriverFiltersPersistence](../../../views/dashboard/drivers/main/useDriverFilters.ts).
- **Selection + bulk actions** — `selectedDriverIds` mirrors `DataTable` multi-select. Assign navigates to `/dashboard/orders` carrying `assignDriverId(s)` in route state; Message opens `sms:`; Force offline pessimistically flips status and adds the id to a sticky "forced offline" set persisted in `localStorage` (`routeit-forced-offline-drivers`) so the offline state survives re-fetches.
- **Row actions** (kebab): active list = View details, Edit, Assign order, Force offline (hidden when already offline), Delete; trash list = Restore, Delete forever.
- **Auto-assign** — toggling `autoAssignNearest` optimistically updates state and persists via `updateDispatchSettings`, with a toast.
- **Deep links** — navigating in with `location.state.openAddDriver` auto-opens the Add Driver modal (then clears history state). Card/row clicks navigate to `/dashboard/drivers/{id}` and `/dashboard/drivers/{id}/edit`.
- **Active branch** — `useActiveBranch().activeLocationId` is passed as `location_id`, scoping the list (and trash total) to the selected branch.

## Dialogs & modals
- **Add driver** — [AddDriverModal](../../../views/dashboard/drivers/dialogs/AddDriverModal.tsx): first/last name, email, phone ([CountryPhoneInput](../../../components/common/CountryPhoneInput.tsx), required — the dial code is pinned to the merchant's country via `useMerchantLockedPhoneCountry`, so a driver can't be filed under another country's code; a tenant with no country keeps a free picker), password + confirm ([PasswordField](../../../components/common/PasswordField.tsx)), vehicle type/model/plate, branch ([useActiveBranch](../../../components/common/ActiveBranchProvider.tsx) default), home address ([AddressInput](../../../components/common/AddressInput.tsx)), optional photo, and a referral code. There are deliberately no document statuses here: documents are uploaded by the driver and reviewed on the detail page — the old Pending/Verified/Rejected dropdowns wrote a legacy column no surface reads, so "Verified" at creation was misinformation. A new driver always starts with every document pending; any document status sent along with a new driver is ignored. First/last name, phone, and password are required — each shows a red asterisk and is validated inline before submit; phone is now required here, matching the driver edit form. On submit → `createDriver` (+ avatar upload), prepends the new row, shows "Driver added successfully". `submitError` surfaces inline on failure.
- **Assignment rules** — [AssignmentRulesModal](../../../views/dashboard/drivers/dialogs/AssignmentRulesModal.tsx): four toggles that **shape how auto-assign picks a driver** — auto-assign nearest ranks by pickup distance, prioritize highest-rated favours better-rated drivers, round-robin sends the next order to the least-loaded driver (fewest in-flight deliveries), and respect zone restrictions limits assignment to drivers whose designated zones cover the order's zone. Save → `updateDispatchSettings` with a "Assignment rules saved" / "Failed to save rules" toast.
- **Restore confirm** and **Force-delete confirm** — both in [DriversConfirmDialogs](../../../views/dashboard/drivers/main/components/DriversConfirmDialogs.tsx); force-delete warns "This cannot be undone." Buttons show pending labels ("Restoring..." / "Deleting...").
- **Toast** — [DriversToast](../../../views/dashboard/drivers/main/components/DriversToast.tsx), bottom-right, auto-dismiss.

## Empty, loading & error states
- **Loading** — `isLoading` from `useDriversData` is passed to `DataTable loading`, which renders its own skeleton/spinner during fetch.
- **Empty** — `DataTable` shows `noRowsMessage="No drivers found"` (table) / the card grid renders nothing when the list is empty. Trash mode shows the same table chrome with the "Trash" toolbar label and a "Back to active" button.
- **Error** — list/stat/dispatch fetch failures are caught and `console.error`'d; the list falls back to `[]` (so the empty state shows), stats keep the prior value, and the trash total falls back to `0`. Action failures surface a toast (e.g. "Failed to move drivers to trash", "Failed to save rules"). There is no dedicated full-page error screen.

## File map
```
views/dashboard/drivers/
├─ DriversView.tsx                 ← this page (list + trash)
├─ DriverDetailPage.tsx            ← /dashboard/drivers/:id (separate route)
├─ DriverEditPage.tsx              ← /dashboard/drivers/:id/edit (separate route)
├─ main/
│  ├─ useDriversData.ts            ← list + stats + trash-total fetch, forced-offline set
│  ├─ useDriverActions.ts          ← create / status / trash / restore / force-delete / dispatch
│  ├─ useDriverFilters.ts          ← debounced filter persistence
│  ├─ helpers.ts                   ← storage keys, apiToLocal, saved-filter hydration, card fields
│  └─ components/
│     ├─ DriversStatsCards.tsx
│     ├─ DriversActionBar.tsx
│     ├─ DriversTableSection.tsx
│     ├─ DriversConfirmDialogs.tsx
│     └─ DriversToast.tsx
├─ components/
│  ├─ DriverColumns.tsx            ← DataTable column defs
│  ├─ DriverCardGrid.tsx           ← cards view body
│  ├─ DriverHelpers.tsx            ← status colors, currency, vehicle icons
│  ├─ DriverIcons.tsx              ← vehicle SVGs (also reused by the driver app)
│  └─ DriverDocumentsPanel.tsx     ← (detail/edit surfaces)
├─ filters/
│  ├─ AdvancedFilters.tsx          ← 5-up filter dropdown panel
│  └─ BulkActionsBar.tsx           ← selection action strip
├─ dialogs/
│  ├─ AddDriverModal.tsx           (+ addDriver/ photo, docs, vehicle-type subcomponents)
│  ├─ AssignmentRulesModal.tsx
│  ├─ DriverDetailModal.tsx        ← legacy modal variant (driverDetail/ subtree)
│  └─ driverDetail/…
├─ detail/                         ← DriverDetailPage building blocks (tabs, hero, badges)
└─ edit/                           ← DriverEditPage building blocks (sections, page header)
```

## Notes
- **Add driver requires a phone number.** The add form marks phone with a `RequiredMark`, passes `required` into `CountryPhoneInput`, validates a non-empty value, and disables the submit button until it's present. This matches the driver edit form and the `createDriver` API, which reject a driver saved without a phone.
- Route params are registered as `:id` (e.g. `drivers/:id`, `drivers/:id/edit`) in [App.tsx](../../../App.tsx), not `:driverId`.
- TODO(api): rating / active-orders / tickets / inactivity / join-date filters are **client-side only**; only status, search, and trash are honored by the API today.
- "Force offline" is a UI-sticky concept layered on top of the status PATCH — the id stays in the `routeit-forced-offline-drivers` localStorage set and re-applies `status: 'offline'` after every refetch until the driver's status is changed to something non-offline.
- The list is fetched with a flat `per_page: 100` and paginated client-side by `DataTable` (page size 10, options 10/25/50/100); there is no server-driven page cursor wired into the UI yet.
- Stats tiles and the status filter pills both read from the server `stats` object when available, falling back to per-page counts — so tile numbers can briefly differ from the visible (filtered) rows.
- **"Unverified" badge is explained via tooltip.** Newly created drivers whose documents haven't all been approved show an orange "Unverified" badge in both table and card views. The badge carries a CSS tooltip: "Documents pending / This driver's documents haven't all been approved yet. Open their profile to review and approve each document." Rendered in [DriverColumns](../../../views/dashboard/drivers/components/DriverColumns.tsx).
- **Auto-assign rules are honored by the backend dispatcher.** The four toggles are stored on the tenant (`dispatch_settings`) and read by the driver-assignment ranking, which composes them in a fixed precedence: online status first → round-robin load → rating → distance, with a stable driver-id tiebreak. So each toggle has an observable effect — e.g. turning off "auto-assign nearest" drops distance as a ranking key. They were previously persisted but ignored (assignment always picked the nearest available driver). "Respect zone restrictions" only bites when the store has named delivery zones configured (Settings → Delivery) and drivers' zone labels match those zone names (case-insensitive); when an order can't be classified into a zone, or no covering driver is free, it falls back rather than stranding the order.
- **Roster earnings are ledger-backed.** The "Today's earnings" stat tile, the per-row / per-card driver earnings, and the `Sort by earnings` option all compute from the `driver_earnings` ledger (via `DriverEarningsService` — the same source as each driver's own Earnings page and the detail Earnings tab), not the legacy `drivers.earnings_today/week/month` columns, which are never written. So roster figures match the driver's own page to the cent. The backend sums the whole page in one grouped query (no N+1) and the earnings sort joins a per-driver ledger sum.
