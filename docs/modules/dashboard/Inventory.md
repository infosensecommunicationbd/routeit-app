# Inventory

> Module: `dashboard` · Source: [views/dashboard/inventory/InventoryView.tsx](../../../views/dashboard/inventory/InventoryView.tsx) · Routes `/dashboard/inventory` + `/dashboard/inventory/trash` + `/dashboard/inventory/categories` · Documented from current code

## Route(s)
- `/dashboard/inventory` — tenant merchant dashboard (apex / tenant subdomain); wrapped by `ActorGuard` (`allowedActors={['tenant_merchant', 'merchant_owner']}`) and `ActiveBranchProvider` inside `DashboardLayout` (see [App.tsx](../../../App.tsx) lines 408–425). Reachable from the sidebar "Inventory" item.
- `/dashboard/inventory/trash` — same component; the `trash` scope flips from `'active'` to `'only'`, so the page lists archived (trashed) products only. The table's ⋮ (kebab) menu has a **Trash** item that navigates here, and the trash view shows a **Trash** label with a **Back to active** button. Archive moves a product here; restore brings it back.
- `/dashboard/inventory/categories` — dedicated category-management page ([views/dashboard/inventory/categories/CategoriesView.tsx](../../../views/dashboard/inventory/categories/CategoriesView.tsx)), reached from the **Manage categories** toolbar button. Same guards/layout as the inventory page.
- `/dashboard/inventory/categories/trash` — same component; lists soft-deleted categories with per-row and bulk **Restore** (categories are soft-deleted server-side, so delete → trash → restore mirrors products).

## Purpose
The product catalog and stock-management surface for a merchant tenant. Merchants browse/search their products, see at-a-glance stock health (low / out-of-stock / stock value), create and edit products and variants — including auto-generating SKUs from a saved prefix and scanning product barcodes with the device camera — adjust on-hand counts, transfer stock between branches, review per-variant movement history, and manage product categories.

Stock figures are branch-scoped: when a branch is selected in the global `ActiveBranchProvider`, the stats cards and the "In stock" column reflect that branch; with no branch selected they show the tenant-wide aggregate across all branches.

## Layout & on-screen sections
Top to bottom (the page is built on the shared dashboard table component, so its chrome — search, column toggle, CSV export, sortable headers, row actions, filter panel — matches the Orders and Customers pages):

1. **Scope hint** — a small pin-icon line reading "Stock shown for **{branch name}**" (or "all branches (combined)" when no branch is active), driven by the active-branch context.
2. **Stats cards** — a 2-up (mobile) / 5-up (`md`) grid of cards with a colored icon each: Total products, Active, Low stock, Out of stock, Stock value (`$` + the stock value to two decimals). Values come from the inventory-stats response and follow the same card styling as the Customers/Drivers pages.
3. **Error banners** — rose banners for a list-load failure and an archive/restore failure (with a Dismiss button).
4. **Action toolbar** — a primary **Add product** button and a secondary **Manage categories** button that opens the Categories page.
5. **Product table** — the shared dashboard table:
   - **Table toolbar**: a **Filters** button that opens a collapsible panel (Category, Stock, Status — the shared multi-select dropdowns used by the Orders filters, so several categories/states can be checked at once) with a **Clear all** chip; a search box ("Search by name, SKU, or barcode"); a **Customize** column-visibility control; and a ⋮ menu with **Export** (CSV) and **Trash**.
   - **Row selection + bulk actions**: every row has a checkbox; checking rows raises the blue selection bar with **Set active**, **Set inactive**, **Change category**, and **Archive** (confirmed) — or **Restore** in the trash view.
   - **Columns**: Product (image + name + truncated description), Category, Variants, In stock, Price, Status, and a row-actions column. The data columns are sortable.
   - **Pagination**: shown when there is more than one page — "page X of Y · N products", a per-page selector (10/20/50/100), and Prev/Next.

Per-row details: the Variants cell distinguishes "simple" products (exactly one unnamed variant — shows a Low/Out pill or a dash) from multi-variant products (shows "N variants" plus an "X out · Y low" breakdown). The Status cell is a clickable Active/Inactive pill (archived rows show a static "Archived" badge instead). The row actions are: Edit; Adjust stock, Transfer (only with two or more branches), and Stock history (for non-archived products with variants); and Archive (an archive-box icon rather than a red trash can, since archiving is reversible) or Restore depending on whether the product is archived. In the trash view rows offer only Restore.

## Components used
The page composes the shared `DataTable` + `FilterDropdown` primitives with five dialogs and two hooks.

- [components/common/DataTable](../../../components/common/DataTable.tsx) — the product list (search, column toggle, CSV export, sortable headers, row actions, kebab, filter panel).
- [components/common/FilterDropdown](../../../components/common/FilterDropdown.tsx) — `FilterButton`, `ClearAllButton`, and `SingleSelect` for the Category/Stock/Status filter panel.

- [main/useInventoryData.ts](../../../views/dashboard/inventory/main/useInventoryData.ts) — fetches products + pagination + stats.
- [main/useInventoryActions.ts](../../../views/dashboard/inventory/main/useInventoryActions.ts) — archive/restore mutations with a shared `pendingId` for per-row busy state.
- [dialogs/ProductFormDialog.tsx](../../../views/dashboard/inventory/dialogs/ProductFormDialog.tsx) — create/edit product + variants; hosts the barcode scanner modal and threads the SKU-generate handler into each variant row.
- [dialogs/productForm/BarcodeScannerModal.tsx](../../../views/dashboard/inventory/dialogs/productForm/BarcodeScannerModal.tsx) — camera / image barcode reader (native `BarcodeDetector`, feature-detected; graceful fallback when unsupported).
- [dialogs/StockAdjustDialog.tsx](../../../views/dashboard/inventory/dialogs/StockAdjustDialog.tsx) — set new on-hand for a variant.
- [dialogs/StockTransferDialog.tsx](../../../views/dashboard/inventory/dialogs/StockTransferDialog.tsx) — move stock between branches.
- [dialogs/StockMovementsDrawer.tsx](../../../views/dashboard/inventory/dialogs/StockMovementsDrawer.tsx) — right-side stock-history drawer.
- [categories/CategoriesView.tsx](../../../views/dashboard/inventory/categories/CategoriesView.tsx) + [categories/useCategories.ts](../../../views/dashboard/inventory/categories/useCategories.ts) + [categories/CategoryFormModal.tsx](../../../views/dashboard/inventory/categories/CategoryFormModal.tsx) — full-page category CRUD (table, filter, search, column toggle, CSV export, add/rename modal).
- [components/common/ActiveBranchProvider](../../../components/common/ActiveBranchProvider.tsx) — `useActiveBranch()` supplies `activeLocationId`, `activeLocation`, and `locations`.

## Data & API
All endpoints live in [services/inventory.ts](../../../services/inventory.ts) and go through `authorizedRequest` (Bearer token + `X-Tenant-Domain` header; `tenant_id` appended as query/body). Base URL: `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`). This is **live API**, not mock data. There is **no polling** — the list reloads via a `refreshKey` counter bumped on every mutation.

Consumed by the page / its hooks:

- `GET /platform/merchant/inventory/products` — `fetchProducts` (search, `category_id`, `is_active`, `stock_state`, `trash`, `per_page`, `page`, `sort_by`, `sort_dir`, `location_id`).
- `GET /platform/merchant/inventory/products/stats` — `fetchInventoryStats(locationId)` (stats cards; branch-scoped low/out/value).
- `GET /platform/merchant/inventory/categories` — `fetchCategories` (filter dropdown; only `is_active && !archived_at` kept).
- `PATCH /platform/merchant/inventory/products/{id}` — `updateProduct` (one-click Active/Inactive toggle sends only `is_active`).
- `DELETE /platform/merchant/inventory/products/{id}` — `archiveProduct`.
- `POST /platform/merchant/inventory/products/{id}/restore` — `restoreProduct`.

Hit from the dialogs:

- `GET /platform/merchant/inventory/products/next-sku` — `fetchNextSku` (product form's SKU prefill + **Auto** button; returns `{prefix, next_int, next_sku}`, the next value in the tenant's SKU sequence).
- `POST /platform/merchant/inventory/products` — `createProduct` (ProductFormDialog create).
- `PATCH /platform/merchant/inventory/products/{id}` — `updateProduct` (ProductFormDialog edit).
- `POST /platform/merchant/inventory/variants/{id}/adjust` — `adjustStock` (StockAdjustDialog).
- `PATCH /platform/merchant/inventory/variants/{id}/location-threshold` — `setVariantLocationThreshold` (StockAdjustDialog per-branch alert level).
- `POST /platform/merchant/inventory/variants/{id}/transfer` — `transferStock` (StockTransferDialog).
- `GET /platform/merchant/inventory/variants/{id}/movements` — `fetchVariantMovements` (StockMovementsDrawer, `per_page: 25`).
- `POST /platform/merchant/inventory/categories`, `PATCH .../categories/{id}`, `DELETE .../categories/{id}` — `createCategory` / `updateCategory` / `deleteCategory` (CategoriesView page + inline "+ Add new category" in ProductFormDialog).
- `GET /platform/merchant/inventory/units` — `fetchUnits` (weight/length unit dropdowns in ProductFormDialog).
- `POST /platform/merchant/inventory/upload-image` — `uploadProductImage` (multipart; ProductFormDialog image upload).

Image paths are resolved for display via `resolveImageUrl` (prefixes the API host onto relative `/storage/...` paths); price ranges via `formatPriceRange`.

## State & interactions
- **Filter persistence**: `categoryFilter`, `stockState`, `activeFilter`, and `perPage` are saved to `localStorage` under `routeit_inventory_filters` and re-read on mount (`DEFAULT_FILTERS` otherwise). Search is session-only (not persisted — the shared table owns the search box), matching the Customers page; the `trash` scope and `page` are also not persisted.
- **Debounced search**: the table's search box debounces 300ms before refetching (and resets to page 1); matches the dashboard-wide convention.
- **Sorting**: the shared table sorts the loaded page client-side (the API request is pinned to most-recently-updated first). The "In stock" column sorts by the branch-scoped on-hand so the order matches what the column shows.
- **Trash**: the ⋮ menu's **Trash** item navigates to `/dashboard/inventory/trash` (and flips to **Back to active** there); the trash view also surfaces an always-visible **Back to active** button in place of the Filters button.
- **Branch scoping**: `productOnHand(product)` sums the active branch's variant rows when a branch is selected, else uses `product.total_on_hand`. Changing the active branch re-fetches list + stats (it's a hook dependency).
- **One-click status toggle**: clicking the Active/Inactive pill calls `updateProduct(id, { is_active })` with a per-row `statusBusyId` guard, then reloads list + stats. Archived rows show a non-interactive "Archived" badge.
- **Archive / restore**: `useInventoryActions` tracks a single `pendingId` so the acting row's button disables; success bumps `refreshKey` and reloads stats; failure surfaces in the `actionError` banner.
- **Reload**: `triggerReload()` increments `refreshKey`; every dialog `onSaved` calls it, plus `reloadStats()`. Category edits happen on the Categories page — navigating back remounts the inventory view, so the product list and filter dropdown pick up renames/deletes on their own.

There is no amber/edit-mode, no bulk-select, and no map on this page.

## Dialogs & modals
All dialogs are lazily mounted from `InventoryView` state and centered overlays (the movements drawer slides from the right):

- **ProductFormDialog** (`creating` / `editingProduct`) — create or edit a product, ordered by what merchants fill in most: name first, then the details card, then description, category (with inline "+ Add new category"), image upload (JPG/PNG/WEBP/GIF, 5 MB max), and the Active checkbox, with a Simple ↔ Multiple-variants segmented toggle on the details card. Required fields (name, per-variant SKU and price) carry the standard red asterisk (`RequiredMark`). Each variant row flows top-down: name (multi only), price, and quantity (new variants — lands in the active branch) or a read-only "In stock" readout with an **Adjust →** shortcut (existing variants); then optional weight/length/width/height with unit dropdowns (shown by default, collapsible); then SKU, barcode, cost, and low-stock threshold. Switching multi→simple confirms before discarding extra variants and soft-deletes existing ones. From edit mode, `onRequestAdjustStock` closes the form and opens StockAdjustDialog for that variant.
  - **Auto SKU.** On a new product the first SKU is pre-filled from the merchant's saved SKU prefix plus the next running number (e.g. `ASD-0001`), and every SKU field carries an **Auto** button that fills the next value in the sequence. The number reflects the live catalog, so a merchant entering products in bulk gets sequential SKUs without hand-typing each one; the field stays fully editable and re-clicking **Auto** on the same row is idempotent. The prefix is set under Settings → Business profile (empty falls back to the merchant code). See [Settings](Settings.md).
  - **Scan barcode.** Each barcode field has a **Scan** button that opens a camera reader; the merchant points the device at a product barcode (or uploads a photo of one) and the decoded value fills the field. Where the browser can't scan (no camera API), it explains that and falls back to typing — a USB/Bluetooth barcode scanner already works by focusing the field, since those act as a keyboard.
- **StockAdjustDialog** (`adjustVariant`) — "Update stock": pick a variant (if multiple), type the **new** on-hand; it computes the signed delta vs the current branch quantity and journals one `adjusted` movement. With a branch active it also exposes a per-branch low-stock alert level (blank = inherit the variant's global threshold), saved via `setVariantLocationThreshold`. Submit is disabled when nothing changed.
- **StockTransferDialog** (`transferVariant`) — move on-hand for one variant from a source branch to a destination (both branch selects show per-branch counts; same branch is disallowed; quantity capped at source on-hand). Tenant-wide total is unchanged. Only reachable when `locations.length >= 2`.
- **StockMovementsDrawer** (`movementsVariant`) — right-side "Stock history" panel: variant selector, SKU + current on-hand summary, and a paginated (25/page) list of movements with type pill (Received/Sold/Adjusted/Returned/Transferred), signed delta, timestamp + branch, balance-after, actor, reason, and notes. Read-only.
- **Categories page** — category management lives on its own page (reached via **Manage categories**), not in a dialog. It uses the same shared table chrome (search, multi-select status filter, column toggle, CSV export, kebab menu) with per-row rename and delete actions, row checkboxes with bulk **Show** / **Hide** / **Delete** (confirmed), a clickable Active/Hidden status pill, and an **Add category** modal. Deleting confirms, warns that affected products become uncategorized, and moves the category to the Trash view (kebab → **Trash**), where single or bulk **Restore** brings it back.

## Empty, loading & error states
- **Loading list**: the shared table shows its built-in loading state while the first page loads.
- **No products**: "No products yet. Click **Add product** to create your first one." When a filter or search is active it reads "No products found. Try adjusting your filters."; the trash view reads "Trash is empty.".
- **List error**: `loadError` rose banner above the table; products/pagination reset to empty/null.
- **Action error**: rose banner with a Dismiss button for archive/restore failures.
- **Category dropdown resilience**: categories are fetched separately from products so the filter stays populated even when the filtered product page returns zero rows.
- Dialogs each render their own inline error banners, loading text, and empty messages (e.g. StockMovementsDrawer "No movements yet for this variant."); the Categories page shows "No categories yet." with an add-your-first hint.

## File map
```
views/dashboard/inventory/
├── InventoryView.tsx              # page: stats cards, toolbar, product table, pagination, dialog host
├── categories/
│   ├── CategoriesView.tsx         # category page: table, filter, search, column toggle, CSV, row actions
│   ├── useCategories.ts           # category list + create/rename/hide/delete mutations
│   └── CategoryFormModal.tsx      # add/rename modal (ModalShell)
├── main/
│   ├── useInventoryData.ts        # fetchProducts + fetchInventoryStats; branch-scoped; refreshKey reload
│   └── useInventoryActions.ts     # archive/restore with shared pendingId + actionError
└── dialogs/
    ├── ProductFormDialog.tsx      # thin dialog shell (~210 lines) composing the productForm/ pieces
    ├── productForm/
    │   ├── useProductForm.ts      # form state, validation, create/update submit, SKU-seed/generate, scanner state
    │   ├── variantRow.ts          # editable variant-row model (string-typed drafts + stable keys)
    │   ├── ProductNameField.tsx   # name input — always the first field in the dialog
    │   ├── ProductFieldsSection.tsx  # trailing block: description/category/image/active fields
    │   ├── VariantCard.tsx        # per-variant fields, ordered price + quantity → weight/L/W/H + units → SKU + Auto, barcode + Scan, cost, low-stock
    │   └── BarcodeScannerModal.tsx   # camera/image barcode reader (native BarcodeDetector + fallback)
    ├── StockAdjustDialog.tsx      # set new on-hand → adjusted movement + per-branch threshold
    ├── StockTransferDialog.tsx    # inter-branch stock transfer
    └── StockMovementsDrawer.tsx   # right-side paginated movement history (read-only)
```
Shared service: [services/inventory.ts](../../../services/inventory.ts). Branch context: [components/common/ActiveBranchProvider.tsx](../../../components/common/ActiveBranchProvider.tsx).

## Notes
- The page uses the shared `DataTable` + `FilterDropdown` (search, column toggle, CSV export, sortable headers, row actions, collapsible filter panel), so it stays visually consistent with the Orders/Customers/Drivers list pages.
- Server-side sorting is fixed to `updated_at desc`; header sorting only reorders the currently loaded page, so it can disagree with multi-page ordering — a known design tradeoff documented in-file.
- `/dashboard/inventory/trash` is reachable from the table's ⋮ menu (**Trash**); the trash view shows a **Back to active** button and lists archived products with a **Restore** action. Archive moves a product to trash; there is no permanent-delete endpoint.
- Stock edits never write the on-hand number directly on an existing variant — they route through the adjust endpoint so every change is journaled in the audit log; the product form shows existing on-hand read-only with an "Adjust →" hand-off.
- Branch-aware throughout: stats, the "In stock" column, adjust target, threshold overrides, and transfers all key off `useActiveBranch()`; with no active branch, figures are tenant-wide and adjustments hit the tenant default branch.
- Required inputs across the inventory dialogs (product name, variant SKU/price, the stock-adjust "New quantity", the transfer "Quantity") render the shared `RequiredMark` asterisk ([components/common/RequiredMark.tsx](../../../components/common/RequiredMark.tsx)) per the project-wide required-field standard.
- No `TODO(api)` gaps observed — all surfaced actions hit real endpoints.
