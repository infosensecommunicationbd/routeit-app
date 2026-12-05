# Customers

> Module: `dashboard` · Source: [views/dashboard/customers/CustomersView.tsx](../../../views/dashboard/customers/CustomersView.tsx) · Routes `/dashboard/customers` and `/dashboard/customers/trash` · Documented from current code

## Route(s)
- `/dashboard/customers` — tenant subdomain dashboard ; rendered inside the authenticated `DashboardLayout` shell behind `ActorGuard allowedActors={['tenant_merchant', 'merchant_owner']}` (see [App.tsx](../../../App.tsx) `<Route path="customers" element={<CustomersView />} />`). A logged-in customer or driver hitting `/dashboard/*` is bounced to their own portal.
- `/dashboard/customers/trash` — same `CustomersView` component; the trailing `/trash` segment flips the page into the soft-deleted ("trash") view (`trashView` is derived from `location.pathname.endsWith('/trash')`). Both routes map to `CustomersView`, so the sidebar "Customers" item stays highlighted in either mode (prefix match).
- Related sibling routes (separate page components, not this view): `customers/:id` → [CustomerDetailPage](../../../views/dashboard/customers/CustomerDetailPage.tsx), `customers/:id/edit` → [CustomerEditPage](../../../views/dashboard/customers/CustomerEditPage.tsx). The list view navigates to these for View details / Edit; it no longer mounts an inline detail or edit modal.

## Purpose
The merchant-facing customer directory. A merchant (or branch operator) sees every customer record belonging to the tenant — with type (new / regular / VIP), account status, order count, total spent, rating, notification channels, who registered them, and verification state — plus the controls to add a customer, import a CSV, bulk-act on selections, and soft-delete / restore / permanently delete records.

The `trashView` is the same page in a "recycle bin" mode: it lists soft-deleted customers and swaps the row/bulk actions for Restore and Delete forever. The view is URL-driven (`/trash` suffix) so the topbar title and browser back-button stay coherent; the kebab "Trash" item and a toolbar "Back to active" button navigate rather than toggling local state.

## Layout & on-screen sections
Top to bottom inside `<div className="dashboard-page min-h-screen">`:
1. **Stats cards row** ([CustomerStatsCards](../../../views/dashboard/customers/main/components/CustomerStatsCards.tsx)) — a fixed 5-up grid: Total customers, New this month, VIP customers, Total revenue, Avg rating. Values prefer the server global stats (`fetchCustomerStats`); while those load they fall back to counts derived from the loaded page.
2. **Actions toolbar** ([CustomerActionsToolbar](../../../views/dashboard/customers/main/components/CustomerActionsToolbar.tsx)) — left: "Add customer" button (`#2548AB`) and "Import" button (CSV or Excel). Right: a list/card view-mode segmented toggle.
3. **Bulk actions bar** ([BulkActionsBar](../../../views/dashboard/customers/filters/BulkActionsBar.tsx)) — only renders when at least one row is selected. Active list: Place order (single-select only), Send email (`mailto:`), Send SMS (`sms:`), Change type (new/regular/VIP dropdown), Export (client CSV), Delete, Clear selection. Trash list: only Delete forever + Clear selection.
4. **Table / card section** ([CustomersDataTable](../../../views/dashboard/customers/main/components/CustomersDataTable.tsx)) — a shared `DataTable` in list mode, or a `CustomerCardGrid` swapped in via `bodyReplacement` when view-mode is `card`. Hosts the search box, advanced-filter panel, date-range picker, column toggle, CSV export, per-row kebab actions, and the Trash toolbar/kebab.
5. **Server pagination strip** ([CustomerPagination](../../../views/dashboard/customers/main/components/CustomerPagination.tsx)) — only in list mode and only when `paginationMeta.last_page > 1`. Page indicator, per-page select (10/25/50/100), Prev/Next.
6. **Modals & confirm dialogs** — Add customer, Import customers, and the confirm dialogs are mounted at the end (see Dialogs & modals).

Note: the `DataTable`'s own pagination footer is turned off here (`pagination={false}`), so the loaded server page renders in full and the bottom strip is the only pager — a 25-row page shows all 25 rows, and the strip reports the true total across pages (so 33 customers reads as "page 1 of 2 · 33 customers", never a stray "25").

## Components used
- [CustomerStatsCards](../../../views/dashboard/customers/main/components/CustomerStatsCards.tsx) — the 5 stat tiles; formats revenue via `formatCurrency`.
- [CustomerActionsToolbar](../../../views/dashboard/customers/main/components/CustomerActionsToolbar.tsx) — add / import / view-mode controls.
- [BulkActionsBar](../../../views/dashboard/customers/filters/BulkActionsBar.tsx) — selection action strip + its own delete confirm modal; export uses [downloadCsv](../../../utils/exportCsv.ts).
- [CustomersDataTable](../../../views/dashboard/customers/main/components/CustomersDataTable.tsx) — wraps shared [DataTable](../../../components/common/DataTable.tsx) with row actions, kebab, CSV export, column toggle, `filterPanel`, `toolbarCenter` (date range + clear-all), `toolbarStart` (filter button or Trash "Back to active"), and a `bodyReplacement` for cards.
- [CustomerCardGrid](../../../views/dashboard/customers/components/CustomerCardGrid.tsx) — card-mode grid; uses [ProfileAvatar](../../../components/common/ProfileAvatar.tsx) and [KebabMenu](../../../components/common/KebabMenu.tsx); has its own "New order" / "Copy link" buttons and a View/Edit/Delete kebab.
- [useCustomerColumns](../../../views/dashboard/customers/components/CustomerColumns.tsx) — `ColDef<Customer>[]`: Customer (avatar + `Link` to detail page), Type badge, Status badge, Orders, Spent, Last order, Joined, Rating (from `feedback`), Channels (email/SMS/push), Registered by (merchant/self), Verified.
- [AdvancedFilterPanel + FilterButton](../../../views/dashboard/customers/filters/AdvancedFilters.tsx) — two `MultiSelectDropdown`s (Customer type, Account status) built on shared [FilterDropdown](../../../components/common/FilterDropdown.tsx), plus a single-choice **Verification** segmented control (All / Verified / Pending) — all rendered into the DataTable `filterPanel`. Verification is server-side (see Data & API) so "Pending" isolates unverified sign-ups across every page, not just the loaded one.
- [DateRangePicker](../../../views/dashboard/orders/components/DateRangePicker.tsx) — joined-date range filter, shared with the Orders page.
- [CustomerPagination](../../../views/dashboard/customers/main/components/CustomerPagination.tsx) — server pagination footer.
- [CustomerConfirmDialogs](../../../views/dashboard/customers/main/components/CustomerConfirmDialogs.tsx) — the four confirm modals (delete / restore / block-toggle / force-delete).

## Data & API
All endpoints live in [services/customers.ts](../../../services/customers.ts) and hit the Laravel API at `${VITE_ROUTEIT_API_BASE_URL}` (default `http://routeit-api.test/api`) with `Authorization: Bearer <token>`, `X-Tenant-Domain`, and a `tenant_id` query/body param. Data wiring is split across two hooks:

- [useCustomersData](../../../views/dashboard/customers/main/useCustomersData.ts) — list + stats:
  - `GET /platform/merchant/customers` (`fetchCustomers`) — server-side paginated/sorted/filtered list. Params: `per_page`, `page`, `sort_by` (UI `sortBy` mapped: joined→`created_at`, name→`name`, orders→`total_orders`, spent→`total_spent`, recent→`last_order_date`), `sort_dir`, `search`, `type`, `status`, `verified` (`verified` | `pending` — omitted for "All"), `trash` (`active` | `only`). `type`/`status` are only sent when exactly one value is selected (backend uses `where`, not `whereIn`); multi-select narrows client-side. `verified` is a true server-side filter (the backend mirrors `formatCustomer`'s `is_verified` rule: merchant-registered OR a verified email/phone), so it scopes across all pages. The page currently fixes `sortBy='joined'`, `sortDir='desc'`.
  - `GET /platform/merchant/customers/stats` (`fetchCustomerStats`) — global `total/active/inactive/blocked/new/regular/vip/new_this_month/total_revenue/avg_rating`, independent of pagination/filters.
- [useCustomerActions](../../../views/dashboard/customers/main/useCustomerActions.ts) — mutations:
  - `DELETE /platform/merchant/customers/{id}` (`deleteCustomer`) — single soft-delete.
  - `POST /platform/merchant/customers/bulk-delete` (`bulkDeleteCustomers`) — bulk soft-delete (active view).
  - `POST /platform/merchant/customers/{id}/restore` (`restoreCustomer`).
  - `DELETE /platform/merchant/customers/{id}/force` (`forceDeleteCustomer`) — permanent delete; bulk force-delete in Trash iterates this per id (no bulk-force endpoint yet).
  - `PATCH /platform/merchant/customers/{id}` (`updateCustomer`) — used for bulk "Change type" and (wired but not currently launched from this page) block/unblock status toggle.
- Add / import modals call `POST /platform/merchant/customers` (`createCustomer`), `POST /platform/merchant/customers/{id}/addresses` (`createCustomerAddress`), and `POST /platform/merchant/customers/import` (`importCustomers`).

**Polling:** none. The list refetches reactively on filter/sort/page/view-mode/trash changes and via a `listRefreshKey` bump after a successful import; stats reload after every mutation. Responses are mapped to the local `Customer` shape by `apiToLocal` in [main/helpers.ts](../../../views/dashboard/customers/main/helpers.ts).

**No mock fallback.** The mock-customer fallback previously in `useCustomersData` has been removed. An empty API result (new account with no customers) now shows the proper empty state. An API error also shows the empty state; a stats fetch failure sets stats to `null` (displayed as N/A in the tiles) rather than zero, so the stats bar and the list can't contradict each other. The Rating column reads `customer.feedback`, which `apiToLocal` always sets to `[]` (feedback is loaded only on the detail page), so list ratings show `--` for all API rows.

## State & interactions
- **Filters (persisted):** `selectedType[]`, `selectedStatus[]`, `dateFrom`, `dateTo` hydrate once from `localStorage` (`routeit_customers_filters_v1`) via `readSavedCustomerFilters`, and are saved back debounced ~500ms. "Clear all" wipes the key. Joined-date range is applied client-side in `filteredCustomers` (the API does not expose it).
- **Search:** list mode uses `searchQuery`, card mode uses `cardSearch`; `effectiveSearch` picks the active one and is sent server-side. The DataTable search input is debounced 300ms.
- **Sort:** fixed to joined-date descending (`sortBy`/`sortDir` are state but have no setter on this page); the DataTable column headers still sort the loaded page client-side.
- **View mode:** `viewMode` (`list` | `card`) toggle; card mode renders `CustomerCardGrid` through `bodyReplacement`.
- **Selection & bulk:** `selectedIds: Set<string>` synced with the DataTable selection API (`tableApiRef`); `clearSelection` deselects all. Bulk delete, bulk change-type, and the per-row delete/restore/force-delete set the corresponding `customerTo*` state to open a confirm dialog.
- **Place order deep-link:** Place order (row, bulk, or card) navigates to `/dashboard/orders/create-advanced` with `state: { customerId, customerName, customerEmail, customerPhone }`.
- **Page reset:** `pageNumber` resets to 1 whenever type/status/search/view-mode/trash/per-page/sort change.
- No amber edit-mode banner on this page; row Edit routes to `customers/:id/edit`.

## Dialogs & modals
- **Add customer** ([AddCustomerModal](../../../views/dashboard/customers/dialogs/AddCustomerModal.tsx)) — identity (first/last name, email/phone — at least one required, password with min-8 + letter + number rule, type, avatar), multiple addresses, delivery instructions, and a collapsible "Optional details" block (date of birth, internal notes, tags, marketing opt-in — the promotional-email switch stays locked off until an email address is entered). Creates the customer, then **uploads the picked photo** (the `AvatarUpload` File — already framed to 512×512 via the shared `ImageCropModal` crop dialog — is uploaded via `uploadCustomerAvatar` after the customer has an id — the create payload no longer ships the local blob preview URL) and persists each populated address; on partial photo/address failure it keeps the modal open and surfaces the error. Create is **duplicate-safe**: a synchronous `submittingRef` guard (not just the disabled button) stops a fast double-click, and the server treats each customer as unique per identity — adding an email or phone that already belongs to a customer reuses that existing record (restoring it if it was archived) rather than creating a second one. On success calls `onCustomerCreated` with the avatar-updated record, which prepends the new row and reloads stats.
- **Import customers** ([ImportCustomersModal](../../../views/dashboard/customers/dialogs/ImportCustomersModal.tsx)) — the shared [CsvDropzone](../../../components/common/CsvDropzone.tsx) (drag/drop or browse; the same component the Orders batch-import tab uses) plus a downloadable template, then a client-side parse + preview (first 10 rows) and `importCustomers`. Parsing goes through the shared quote-aware parser [utils/csv](../../../utils/csv.ts) `parseCsv` (required column `name`; optional `email`, `phone`, `type`, `address`; max 500 rows) — so a field containing a comma (e.g. an address) no longer shifts the columns. Shows a created/skipped/errors summary. On `created > 0` the page resets to page 1, bumps `listRefreshKey`, and reloads stats.
- **Confirm dialogs** ([CustomerConfirmDialogs](../../../views/dashboard/customers/main/components/CustomerConfirmDialogs.tsx)) — four center-screen confirm modals:
  - Single delete (soft → trash), Restore, Force delete (permanent, "cannot be undone"), and Block/Unblock toggle (wired through `updateCustomer`; the trigger `setCustomerToToggleBlock` is exposed by the actions hook but is not currently invoked from this list view).
- **Bulk delete confirm** — lives inside [BulkActionsBar](../../../views/dashboard/customers/filters/BulkActionsBar.tsx); its copy switches between soft-delete and "Permanently delete" based on `trashView`.

## Empty, loading & error states
- **Loading:** `DataTable` receives `loading={isLoadingList}`; the pagination strip shows an inline "Loading..." while a fetch is in flight.
- **No data:** list mode shows the DataTable `noRowsMessage="No customers found"`; card mode renders its own centered empty state ("No customers found" / "Try adjusting your search or filters"). A new account with no customers will see this empty state — there is no mock/demo data fallback.
- **Error:** list fetch failures show the empty state; stats fetch failures set stats to `null` (tiles show N/A) rather than showing misleading zeroes. Delete / restore / force-delete failures (single, bulk, and trash) now surface **inline inside the confirm dialog** as a red banner and keep the dialog open for a retry, instead of being silently swallowed — the dialog only closes once the action succeeds. Add / import modals render inline error banners.

## File map
```
views/dashboard/customers/
  CustomersView.tsx            # this page — composes the list/trash experience
  CustomerDetailPage.tsx       # sibling route customers/:id (not this view)
  CustomerEditPage.tsx         # sibling route customers/:id/edit (not this view)
  components/
    CustomerColumns.tsx        # useCustomerColumns + badge/format/icon helpers
    CustomerCardGrid.tsx       # card-mode grid (bodyReplacement)
  filters/
    AdvancedFilters.tsx        # AdvancedFilterPanel + FilterButton
    BulkActionsBar.tsx         # selection strip + bulk delete confirm
  dialogs/
    AddCustomerModal.tsx       # + addCustomer/ subtree (sections, helpers, types)
    ImportCustomersModal.tsx   # CSV import
    CustomerDetailModal.tsx    # legacy inline modal (no longer mounted by this view) + customerDetail/ subtree
  main/
    useCustomersData.ts        # list + stats fetch hook
    useCustomerActions.ts      # mutation handlers + dialog target state
    helpers.ts                 # filter persistence + apiToLocal mapper
    components/
      CustomerStatsCards.tsx
      CustomerActionsToolbar.tsx
      CustomersDataTable.tsx
      CustomerPagination.tsx
      CustomerConfirmDialogs.tsx
  detailPage/ , editPage/      # subtrees for the sibling detail/edit routes
```

## Notes
- The list view is wholly delegated to small `main/` child components and two hooks; `CustomersView` itself is just state + wiring (~315 lines).
- Detail and edit are dedicated routes now. `dialogs/CustomerDetailModal.tsx` (and its `customerDetail/` subtree) still exists but is not imported by this view — treat it as legacy until removed.
- The block/unblock confirm flow is fully built in `CustomerConfirmDialogs` + `useCustomerActions`, but no control on this list currently calls `setCustomerToToggleBlock`; block/unblock is reachable from the detail page.
- Ratings shown in the list/cards come from `customer.feedback`, which is always `[]` for list API rows (feedback is loaded only on the detail page), so all list/card rows render `--` for the rating column.
- Two pagination mechanisms coexist: the `DataTable`'s internal client paging (10/25/50/100 over the loaded page) and the server `CustomerPagination` strip. There is no live `MapContainer`, `InlineLoader`, or `EmptyState` shared component on this page.
- The **Verification** filter (`verifiedFilter`) is session-only — it is NOT part of the persisted `routeit_customers_filters_v1` snapshot, so it resets to "All" on reload. It participates in the page-reset-to-1 effect and in "Clear all" alongside type/status/date.
- A **new customer** created anywhere now pings merchant ops in the notification bell: the Add-customer flow, order/guest/walk-in creation, and (newly) storefront self-registration all fire a `customer_created` notification. Self-signup only fires it on a genuinely new customer row, never on the restore of a previously-archived one.
- TODO(api) gaps called out in code: no joined-date server filter (client-side only), no `whereIn` for multi-type/status (client-side narrowing), and no bulk-force-delete endpoint (Trash bulk delete iterates per id).
