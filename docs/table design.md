# Table Design

> Developer reference for the **merchant dashboard** order list/table. This is the template for per-page "<Entity> Table" docs — copy the section structure (What it is → Columns → Column visibility → Filters → Search → Sorting → Pagination → Row selection → Bulk actions → Row actions → View modes → Empty/loading/error → How it works → Known gaps) for other tables. Source: [OrdersTable.tsx](../views/dashboard/orders/main/components/OrdersTable.tsx) (wrapper) → [DataTable.tsx](../components/common/DataTable.tsx) (engine). Columns: [OrderColumns.tsx](../views/dashboard/orders/components/OrderColumns.tsx). Filters: [AdvancedFilters.tsx](../views/dashboard/orders/filters/AdvancedFilters.tsx). Derived data: [useFilteredOrders.ts](../views/dashboard/orders/main/useFilteredOrders.ts).
>
> Kept out of `docs/modules/**` on purpose — that tree is seeded into the **public** Help Center. This file documents internals (field names, comparators, storage keys) and must stay developer-only. The user-facing page doc is [Orders.md](modules/dashboard/Orders.md).

## What it is

The order table is the merchant operator's primary worklist on `/dashboard/orders`. It renders the tenant's orders (live, branch-scoped) through the shared `DataTable`, wrapped by `OrdersTable`, which wires in the columns, the advanced filter panel, the bulk-actions bar, the row actions, and a card-grid alternative view.

Layering:

- **`OrdersTable`** — composition wrapper. Owns nothing; receives every slice + handler from `OrdersView` as props and feeds them to `DataTable`. Builds the column set via `getOrderColumns`, mounts the `BulkActionsBar` (when rows are selected), and swaps the body for `OrderCardGrid` in card mode.
- **`DataTable`** (`@tanstack/react-table`) — the engine. Owns **sorting, pagination, quick-search, column visibility, row selection, CSV export** as internal state. Renders the toolbar, the header (sortable), the body, and the pagination bar.
- **`getOrderColumns`** — pure column factory (the column list below).
- **`useFilteredOrders`** — pure hook that turns `allOrders + FilterState + cardSearch` into the memoized slices the table renders against.

## Columns

`getOrderColumns(...)` returns these in order. A leading **checkbox** column (row selection) and a trailing **Actions** column are auto-added by `DataTable`.

| Header | `field` | Default | Sortable | What it shows |
|---|---|---|---|---|
| Orders | `orderNumber` | Visible | Yes (auto) | Normalized order number `#pfx-NNNN` (prefix lowercased via `normalizeOrderNumber`), a priority badge when priority ≠ `normal`, plus inline badges: **store pickup**, **multi-stop / N stops**, **Scheduled**, **COD `<amount>`**. In trash view, a "Deleted on …" subtitle. |
| Customer | `customer` | Visible | Yes — `localeCompare` on name | Avatar + name + contact (phone, else email) + fulfilling branch name. `valueGetter` = `customer.name`. |
| Status | `status` | Visible | Yes (auto) | `StatusBadge` (shared status vocabulary + merchant colours). |
| Total | `total` | Visible | Yes (auto, numeric) | `formatMoney(total, currency)` + item count. |
| Date | `createdAt` | Visible | Yes — time comparator | **Default sort: descending (newest first).** Short date + time. |
| Driver | `driver` | Visible | Yes — `localeCompare` on name | Assigned: avatar + name (links to `/dashboard/drivers/:id`) + live status dot + **star rating** (shared `DriverRating`, shown when `rating > 0`) + active-order count + vehicle. Unassigned: an **Assign driver** button (or **Reattempt** when `failed`); `-` when `cancelled`/`delivered`. `valueGetter` = `driver.name`. |
| Type | `deliveryType` | Visible | Yes (auto) | `DELIVERY_TYPE_LABELS` (e.g. `standard` → "Dispatch now"). |
| Distance | `distance` | Visible | Yes (numeric) | Road distance in km from `useOrderRouteEta`. `valueGetter` returns `0` when there's no driver (so distance never reorders undispatched rows). Status-aware placeholders for delivered/cancelled/failed/undispatched. |
| ETA | `estimatedDelivery` | Visible | Yes (numeric) | Formatted ETA (`min` / `h m` / `d h m`), colour-coded (urgent ≤10 min amber, long >30 min grey). "Delivered" badge / `-` for terminal/undispatched. `valueGetter` = eta minutes (0 without a driver). |
| Source | `source` | **Hidden** | Yes (auto) | `SourceBadge` (Web / API / CSV / Phone / Integration / Customer). |
| SLA | `slaBreached` | **Hidden** | Yes (auto) | "Breached" (red, pulsing) / "On track" (green) pill; `-` for delivered/cancelled. |
| Payment | `paymentMethod` | **Hidden** | Yes (auto) | Capitalized method (Cash / Card / Online). |
| Tags | `tags` | **Hidden** | **No** (`sortable: false`) | `TagChips`. |
| Track | `id` | Visible (when `onTrack` provided) | **No** | Track button → opens the live-map Track modal; hover/focus tooltip shows driver + distance + ETA + status. `-` when `cancelled`. |

Notes:
- **Default visible** = Orders, Customer, Status, Total, Date, Driver, Type, Distance, ETA, Track. **Hidden by default** = Source, SLA, Payment, Tags (toggle them on via *Customize*).
- The `filter: false` flag set on a few columns (Status, Tags, Track) is a vestigial AG-Grid-style attribute — the current `DataTable` does **not** do per-column header filtering. All filtering is the Advanced Filters panel + the global search box.
- The Track column intentionally reuses `field: 'id'` with a unique column id so its sort state doesn't collide with the row id accessor.

## Column visibility (Customize)

- The toolbar **Customize** button opens a checklist of all toggleable data columns (the checkbox/actions/track columns are excluded).
- A column's `hide: true` sets its default-off state (Source, SLA, Payment, Tags).
- Choices persist to `localStorage` under `routeit-datatable-view:<pathname>:orders-export` (key derived from `csvFileName="orders-export"` + the current path), so a merchant's column layout survives reloads and is scoped per page.
- **Persistence is write-through**: each toggle immediately writes the hidden-column set to `localStorage`. The reload effect that re-reads the saved set is keyed on a stable **column-field signature** (`columnFieldsKey`), not the `columns` array reference — so a background data refresh that rebuilds `columns` (e.g. live ETA / driver-count updates) no longer resets the merchant's toggles. (Before this, toggles appeared to "not stick": a poll would rebuild `columns` and snap hidden columns back to their defaults.)
- If every data column is hidden, the body shows "No columns selected".

## Filters

Eight multi-select dimensions live in the **Advanced Filters** panel (toggled by the **Filter** button, which carries an active-count badge). A ninth dimension — the **date range** — sits in the toolbar centre as a `DateRangePicker`, not in the panel. **Clear all** (shown when the panel is open) resets everything.

| Filter | Control | Options |
|---|---|---|
| Status | Multi-select (with live counts + dot) | Pending, Assigned, In transit, Delivered, Failed, Cancelled |
| Delivery type | Multi-select | Dispatch now, Express, Scheduled, Food, Grocery, Parcel, Documents |
| Payment | Multi-select | Cash, Card, Online |
| Priority | Multi-select (dot) | Normal, High, Urgent |
| Source | Multi-select | Web, API, CSV, Phone, Integration, Customer |
| Tag | Multi-select, **searchable** | VIP, Fragile, Perishable, Signature required, Leave at door, Heavy, Urgent, Prepaid, Return, Gift |
| SLA | Multi-select (dot) | On track, Breached |
| Driver | Multi-select, **searchable** | The **live** driver roster (names from `availableDrivers`, not a static list) |
| Date range | `DateRangePicker` | `dateFrom` / `dateTo` (inclusive) |

How each filter is applied (`useFilteredOrders`, applied as AND across dimensions):
- **Status / Delivery type / Payment / Priority / Source** — `includes` match on the order's value.
- **Date** — `createdAt >= dateFrom 00:00:00` and `createdAt <= dateTo 23:59:59`.
- **Driver** — case-insensitive **substring** match of the order's driver name against any selected name.
- **Tag** — order has at least one of the selected tags.
- **SLA** — `on_track` ⇒ `!slaBreached` and status ∈ {pending, assigned, in_transit}; `breached` ⇒ `slaBreached === true`.

State & persistence:
- `FilterState` (`status`, `dateFrom`, `dateTo`, `deliveryType`, `paymentMethod`, `priority`, `driver`, `source`, `tag`, `sla`) lives in `OrdersView`.
- Persisted to `localStorage` under `routeit_orders_filters_v1` (`ORDERS_FILTERS_STORAGE_KEY`), debounced ~500 ms, read back on mount.
- `activeFilterCount` counts how many of the ten dimensions (8 lists + `dateFrom` + `dateTo`) are active; it drives the Filter-button badge.
- Trash is **not** a filter — it's URL-driven (`/dashboard/orders/trash`) and scoped server-side, so `useFilteredOrders` does no client-side trash filtering.

## Search

A single search box, but two code paths fed from the same input:
- **Table view** — `DataTable`'s internal `quickFilter` scans every value of each row (top-level values + one level into nested objects), case-insensitive.
- **Card view** — the same keystrokes also update `cardSearch`, which `useFilteredOrders.cardFilteredOrders` applies as a **field-scoped** match over: order number, customer name/email/phone/address, status, delivery type, payment method, priority, driver name, item names, and tags.

Selection survives a search: rows hidden by the quick filter but still selected are preserved (selection is keyed off the authoritative selection state, not the visible page).

## Sorting

- Click any sortable header to toggle **ascending → descending**; an `↑` / `↓` arrow marks the active column. Single-column sort only.
- **Default**: `createdAt` descending (`sort: 'desc'` on the Date column).
- Sorting runs across the **entire filtered set** and *then* paginates — so a sort reorders all rows, not just the current page.
- Custom comparators: Customer & Driver use `localeCompare` (avoids a numeric-sort misfire when row 0 has an empty name); Date uses timestamp difference; Distance & ETA are numeric.
- Not sortable: Tags, Track, the checkbox column, and the Actions column.

## Pagination

- Default page size **10**; options **10 / 25 / 50 / 100** (`paginationPageSizeOptions`).
- Footer: "Showing X–Y of N", a rows-per-page select, and numbered page buttons (with `…` collapsing for >7 pages).
- Page resets to 1 whenever the search text, the row count, or the page size changes.

## Row selection

- Multi-select (`rowSelection="multiple"`): a checkbox column plus a header "select all on page".
- **Shift-click** (on a checkbox or a row) range-selects.
- Selection is **lifted** to `OrdersView` (`selectedOrders`) and shared with the card grid, so it stays in sync across the table/card toggle and drives the bulk-actions bar.

## Bulk actions

`BulkActionsBar` appears above the table whenever ≥1 row is selected.

**Active view:** Assign driver*, Mark assigned, Mark on the way, Mark delivered, Mark failed*, Cancel*, Delete (→ trash), Clear selection.
**Trash view:** Restore, Delete forever, Clear selection.

\* Assign driver / Mark failed / Cancel are **single-selection only** (disabled unless exactly one row is selected).

- "Mark assigned / in transit / delivered" fire for every selected row in parallel (`Promise.allSettled`), gated by `VALID_TRANSITIONS`; if no selected order can legally reach the target status, a toast is shown instead of a silent no-op.
- Delete moves the selection to trash (active view) or hard-deletes (trash view).

## Row actions

Per-row action icons (auto-aligned in the Actions column; conditionally-hidden actions render an invisible placeholder so icons stay column-aligned across rows).

**Active view:**
- **View** → `/dashboard/orders/:id`
- **Edit** → `/dashboard/orders/:id/edit` — hidden for `delivered` / `cancelled`
- **Print label** — hidden for `cancelled`; disabled while a print job is in flight
- **Print invoice**
- **Assign / reassign driver** — one slot covering both cases; hidden for `delivered` / `cancelled`
- **Reattempt** — only for `failed`
- **Cancel** (danger) — hidden for `delivered` / `cancelled`
- **Delete** (danger) → trash

**Trash view:** **Restore**, **Delete forever** (danger).

## View modes & trash

- **Table ↔ Cards** toggle lives in `OrdersToolbar` (hidden on the Import tab). Card mode renders `OrderCardGrid` via the `DataTable` `bodyReplacement` slot, keeping the same toolbar, selection, and search.
- **Trash** is URL-driven (`/dashboard/orders/trash`): the toolbar swaps the Filter button for a "Trash" label + "Back to active" button, the kebab carries a "Trash" item with the trashed-order count badge, and each row gets a "Deleted on …" subtitle.

## Empty, loading & error states

- **Loading**: `DataTable`'s `loading` prop shows a spinner only when there are no rows yet — background (silent) polls don't flash the table.
- **No data**: "No orders found. Try adjusting your filters." when a filter/search is active, otherwise "No orders yet."
- **No columns**: "No columns selected" when every data column is toggled off.
- **Resilience**: a per-cell `CellErrorBoundary` renders a muted `-` if one cell renderer throws (instead of white-screening the page); a `BodyErrorBoundary` wraps the card-grid replacement.

## How it works (data flow)

```
useOrdersData ──> allOrders (live GET, 20s silent poll, branch- & trash-scoped server-side)
        │
        ▼
useFilteredOrders(allOrders, filters, cardSearch)
        ├─ filteredOrders      → table rows
        ├─ cardFilteredOrders  → card-grid rows
        ├─ statusCounts        → Status filter badges
        └─ driverOrderCounts   → Driver column ("N orders")
        │
        ▼
OrdersTable ──(getOrderColumns + handlers)──> DataTable
                                                ├─ sort   (across full set, then paginate)
                                                ├─ paginate
                                                ├─ quick-search
                                                ├─ column visibility (persisted)
                                                └─ row selection (lifted, shared w/ cards)
```

- Distance + ETA come from `useOrderRouteEta` (client-side, same routing source as the maps), passed in as `orderDistanceEta` and read by the Distance/ETA columns and the Track tooltip.
- The driver-filter options and the Driver column's status/vehicle both read the **live** `availableDrivers` roster the module already loads.

## Known gaps / gotchas

- Column-level `filter` flags are not wired (no per-header filtering); filtering = Advanced Filters panel + global search only.
- Merchant inline field edits (priority / notes / delivery type / customer) have no backend PATCH yet — they're held in `localOrderEditsRef` and re-applied after each poll.
- The Import-orders (CSV) tab and its batch list are documented in [Orders.md](modules/dashboard/Orders.md); they are a separate surface from this table.
