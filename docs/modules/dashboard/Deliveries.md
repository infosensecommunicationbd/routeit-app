# Deliveries

> Module: `dashboard` · Source: [views/dashboard/deliveries/DeliveriesView.tsx](../../../views/dashboard/deliveries/DeliveriesView.tsx) · Route `/dashboard/deliveries` · Documented from current code

## Route(s)
- `/dashboard/deliveries` — merchant dashboard (apex `routeit.live` and tenant subdomain); nested under the authenticated dashboard shell in [App.tsx](../../../App.tsx) (`<Route path="deliveries" element={<DeliveriesView />} />`).
- Sibling route that lives in the same folder but is **not** this page: `/dashboard/deliveries/bulk-import` ([BulkImportView](../../../views/dashboard/deliveries/BulkImportView.tsx)). (The legacy `/dashboard/deliveries/advanced` view was removed — it duplicated this page.)

## Purpose
The live dispatch board for a merchant operator. It lists every order projected into a `Delivery` shape and pairs the list with a live map so the dispatcher can watch driver movement, assign/reassign drivers, and advance order status. The map is **lazy** — it stays a lightweight "Select a delivery" prompt until the dispatcher picks a delivery, and only then mounts the shared `DeliveryMap`, so simply opening the page issues no map-tile / traffic / Directions requests. The selected map uses the same primitives as the Add-Order wizard and the Orders "Track" modal, so the view of the route is identical across surfaces.

This is the merchant-facing deliveries view. The driver-app equivalent is `DriverDeliveriesView` (separate route `/driver/deliveries`).

## Layout & on-screen sections
Top-to-bottom, the page renders a flex column (`dashboard-page flex flex-col h-full`):

1. **Error banner** — only when `deliveriesError` is set; red bordered strip showing the fetch failure message.
2. **`StatusFilterBar`** (top bar) — status chips (`All` / `Active` / `Pending` / `Completed` / `Failed`) with live counts, a `DateRangePicker`, an `Auto-assign` toggle, and a `Rules` button.
3. **Split board** — a flex row sized to `calc(100vh - 180px)`:
   - **Left (40%): `DeliveryCardList`** — a toolbar (filter button, search, sort dropdown, Export CSV), an optional filters panel, and a scrollable list of `DeliveryCard`s. Hidden entirely when the map is in `full` mode.
   - **Right (60%): `MapPane` → `MapSection`** — the live tracking map. With nothing selected it shows a blue "Live tracking" header + a "Select a delivery" empty-state. With a delivery selected it renders the shared `DeliveryMap` (driver / warehouse / customer pins, two-leg road-snapped route, status bar, floating route-summary card). **For completed deliveries the live map is not loaded at all** — on the `Completed` filter, or whenever the selected delivery is already delivered, the right column shows a static `CompletedTrackingPanel` ("Delivered successfully") instead, so no map tiles or routing requests are issued for an ended order.
4. **Modals** (conditionally mounted at the bottom): `AssignDriverModal`, `AssignmentRulesModal`.

A selected card expands inline to show a `DeliveryDetailPanel`. Selection is driven from the card list only; selecting a card scrolls it into view (`data-delivery-card-id` + `scrollIntoView`) and drives the map into single-delivery mode.

## Components used
- [StatusFilterBar](../../../views/dashboard/deliveries/components/StatusFilterBar.tsx) — status chips, date range, auto-assign toggle + Rules button. Reuses shared [DateRangePicker](../../../views/dashboard/orders/components/DateRangePicker.tsx) and [ToggleSwitch](../../../components/common/ToggleSwitch.tsx).
- [DeliveryCardList](../../../views/dashboard/deliveries/main/components/DeliveryCardList.tsx) → [DeliveryCardListToolbar](../../../views/dashboard/deliveries/main/components/DeliveryCardListToolbar.tsx), [DeliveryFiltersPanel](../../../views/dashboard/deliveries/main/components/DeliveryFiltersPanel.tsx), [DeliveryCard](../../../views/dashboard/deliveries/main/components/DeliveryCard.tsx).
- [DeliveryCard](../../../views/dashboard/deliveries/main/components/DeliveryCard.tsx) — per-row card with status badge, driver row (name + shared [DriverRating](../../../components/common/DriverRating.tsx) star chip + vehicle), pickup→dropoff mini-route, a step-gated quick-actions menu (mark picked up → mark on the way → mark as delivered, plus mark failed and assign/reassign), and the inline [DeliveryDetailPanel](../../../views/dashboard/deliveries/components/DeliveryDetailPanel.tsx) when expanded (whose driver blocks also show `DriverRating`). Uses shared [ProfileAvatar](../../../components/common/ProfileAvatar.tsx). The driver's `rating` is layered onto `delivery.driver` from the roster by [useDeliveryResolvers](../../../views/dashboard/deliveries/main/useDeliveryResolvers.ts) — same source as the vehicle/avatar enrichment.
- [MapPane](../../../views/dashboard/deliveries/main/components/MapPane.tsx) — split/full layout wrapper; renders [TrackingHeader](../../../components/common/TrackingHeader.tsx) in full mode and wraps [MapSection](../../../views/dashboard/deliveries/components/MapSection.tsx).
- [CompletedTrackingPanel](../../../views/dashboard/deliveries/main/components/CompletedTrackingPanel.tsx) — static "Delivered successfully" panel rendered in the map slot (same 60% framing) when the map is suppressed for completed deliveries; mounts no map, so completed views issue zero tile/routing requests.
- [MapSection](../../../views/dashboard/deliveries/components/MapSection.tsx) — defers to shared [DeliveryMap](../../../components/common/DeliveryMap.tsx) (built on [MapShell](../../../components/common/MapShell.tsx)) when a delivery is selected; otherwise paints the "Select a delivery" empty state. `DeliveryMap` also renders the floating route-summary card (Driver → Warehouse, Warehouse → Customer distance/ETA) internally.
- Shared filter primitives [FilterButton / MultiSelectDropdown / ClearAllButton](../../../components/common/FilterDropdown.tsx).
- Dialogs: [AssignDriverModal](../../../views/dashboard/deliveries/dialogs/AssignDriverModal.tsx) (wraps shared [ReassignDriverModal](../../../components/common/ReassignDriverModal.tsx)), [AssignmentRulesModal](../../../views/dashboard/drivers/dialogs/AssignmentRulesModal.tsx) (imported from the drivers folder).

## Data & API
All page data is **live** (no mock data) except service-area polygons. Logic lives in the hooks under [main/](../../../views/dashboard/deliveries/main/):

- **Orders → deliveries** ([useDeliveriesData.ts](../../../views/dashboard/deliveries/main/useDeliveriesData.ts) `useDeliveries`): `GET /platform/merchant/orders?per_page=100&sort_by=created_at&sort_dir=desc` via [services/orders.ts](../../../services/orders.ts) `fetchOrders`. Rows are projected through `apiOrderToDelivery` ([helpers.ts](../../../views/dashboard/deliveries/main/helpers.ts)), and in parallel through `apiOrderToRouteEtaOrder` into `routeOrders` (a route-plan projection that keeps the FULL multi-stop list, which the `Delivery` shape collapses to a single dropoff). **Polls every 20s** (silent refresh) so status/assignment changes made elsewhere surface here.
- **Card distance + ETA** ([DeliveriesView.tsx](../../../views/dashboard/deliveries/DeliveriesView.tsx) → [useDeliveryResolvers.ts](../../../views/dashboard/deliveries/main/useDeliveryResolvers.ts)): the shared [`useOrderRouteEta`](../../../utils/useOrderRouteEta.ts) hook (road-snapped via `services/routing`) runs over `routeOrders` + the driver roster's coords — the SAME hook + inputs the merchant Orders table uses, so a delivery card here and the order row there always show the same numbers. `useDeliveryResolvers` layers the result onto each `Delivery` (`distance`/`duration` + a live route-based `dropoff.estimatedTime` for active on-demand rows). The old projection hardcoded `distance: 0` and a fabricated `created + 30 min` ETA; those are gone (ended rows keep the real delivered timestamp, scheduled rows their slot).
- **Live driver positions** (`useDriverPositions`): `GET /platform/merchant/dispatch/driver-positions[?since=<iso>]` via [services/dispatch.ts](../../../services/dispatch.ts) `fetchDriverPositions`. **Adaptive polling**: 3s when any delivery is active (`assigned`/`picked_up`/`in_transit`), 30s when idle; uses a server-clock `since` cursor for deltas and does a full resync every 20 ticks to prune offline drivers. The server only treats a GPS fix as live for 10 minutes (`Driver::hasFreshLocation`, `LIVE_LOCATION_TTL_MINUTES`, matching the presence decay); past that — here, on the dispatch roster and on the order map — the driver is plotted at their saved home location instead, so a days-old or coarse fix no longer pins them where they are not.
- **Customer avatar lookup** (`useCustomerAvatarLookup`): one-shot `GET /platform/merchant/customers?per_page=200` via [services/customers.ts](../../../services/customers.ts) `fetchCustomers`; indexed by phone/email for dropoff pins.
- **Driver roster** (`useDriverRoster`): one-shot `GET /platform/merchant/drivers?per_page=200` via [services/drivers.ts](../../../services/drivers.ts) `fetchDrivers`; supplies avatar/vehicle and home-coord fallback positions.
- **Tenant warehouses** (`useTenantWarehouses`): one-shot `GET /platform/merchant/settings` via [services/settings.ts](../../../services/settings.ts) `fetchMerchantSettings`, filtered to `location_type === 'warehouse'` (fallback anchor for orders without an inline warehouse block).
- **Merchant brand** ([services/merchantBrand.ts](../../../services/merchantBrand.ts) `useMerchantBrand`): name + logo for warehouse/pickup pins (sourced from `fetchMerchantSettings`).
- **Assign / reassign driver** ([AssignDriverModal](../../../views/dashboard/deliveries/dialogs/AssignDriverModal.tsx)): loads candidates via `fetchDrivers({ per_page: 100 })`, then `PATCH /platform/merchant/orders/:id/status` via `updateOrderStatus` with `{ status: 'assigned', driver_id, driver_name }`. The order id is resolved from the `Delivery` row via `resolveDeliveryOrderId` ([helpers.ts](../../../views/dashboard/deliveries/main/helpers.ts)), shared with the status quick-actions below.
- **Status quick-actions** ([DeliveriesView.tsx](../../../views/dashboard/deliveries/DeliveriesView.tsx) `handleStatusChange`): Mark picked up / on the way / delivered / failed `PATCH /platform/merchant/orders/:id/status` via `updateOrderStatus`, optimistically advancing the row + selected panel and rolling back on error. The change propagates to the assigned driver's portal and the customer status push. `picked_up` is accepted server-side alongside assigned/in_transit/delivered/cancelled/failed.
- **Auto-assign settings** ([DeliveriesView.tsx](../../../views/dashboard/deliveries/DeliveriesView.tsx)): the Auto-assign toggle + the Rules modal load from `GET /platform/merchant/drivers/dispatch-settings` on mount and persist via `PUT` on change ([services/drivers.ts](../../../services/drivers.ts) `fetchDispatchSettings` / `updateDispatchSettings`), optimistic with rollback.
- **Route geometry**: the two route legs are road-snapped by `useRoute` ([utils/useRoute.ts](../../../utils/useRoute.ts)), which uses Google Directions / OSRM (cached per waypoint pair). Distances/ETAs in the status bar and the map's route-summary card come from these legs.
- **Service-area polygons** ([services/serviceArea.ts](../../../services/serviceArea.ts) `useServiceAreaPolygons`): **localStorage-backed, no backend yet** (key `routeit:service_area_polygons`). Returns `[]` when unset, so the coverage overlay is empty until an admin stashes polygons. Tracked as a backend gap.


## State & interactions
Key state lives in `DeliveriesView` and the filter hook [useDeliveryFilters.ts](../../../views/dashboard/deliveries/main/useDeliveryFilters.ts):

- **`selectedStatus`** — `all` / `active` / `pending` / `delivered` / `failed`; defaults to `active`, or to `location.state.filter` when navigated with a deep-link state. The `Active` chip's count includes `pending` rows, but `Pending` is also selectable as its own chip.
- **Date range** — defaults to **All dates** (unfiltered) so a just-created order is always visible; picking a range filters by pickup time. (The old "last 30 days" default was computed from the UTC day, which silently hid orders created after UTC midnight.) The status count chips are computed from the date-windowed set, so All/Active/… always match what the card list can show.
- **Card-list filters** (filters panel): distance range slider (0–15 km), multi-select driver filter, multi-select status filter (`assigned`/`picked_up`/`in_transit`), plus a free-text search (order id / driver / pickup / dropoff) and a sort dropdown (ETA asc/desc, distance asc/desc). The distance slider and the ETA/distance sort now operate on the real `useOrderRouteEta` values (above), not the old zeroed placeholders — the slider skips rows whose distance is still unknown (`<= 0`) so an in-flight route never silently drops a row. `activeFilterCount` drives the Clear-all button.
- **`selectedDelivery`** — clicking a card toggles selection; selecting is what **mounts** the live map (single-delivery mode: 3 pins + 2-leg route + status bar) and expands the card's inline detail panel. With nothing selected the map slot stays a no-map "Select a delivery" prompt, so the page loads no map tiles until the operator picks a delivery. Selection is card-list-driven only — the map does not feed selection back.
- **`hideMap`** (`selectedStatus === 'delivered' || selectedDelivery?.status === 'delivered'`) — completed deliveries are an ended state with nothing to track, so when true the live `MapPane` is **not mounted** and `CompletedTrackingPanel` takes its slot. This deliberately avoids loading Google Maps tiles / Directions requests for delivered orders (a performance optimisation), and it triggers both on the `Completed` filter and when a delivered order is the active selection on any other filter. `failed`/`cancelled` still load the map (their overlay carries the Reassign action + last-known driver pin).
- **`mapMode`** (`split` | `full`) — the floating Expand/Collapse button toggles a fullscreen map overlay (`fixed inset-0 z-50`); the card list unmounts in `full` mode and the selected card re-scrolls into view on collapse.
- **`autoDispatch`** + **`dispatchRules`** — the toggle and the Rules modal stay in sync (`autoAssignNearest` mirrors the toggle). Seeded from `GET /platform/merchant/drivers/dispatch-settings` on mount and persisted via `PUT` on change (optimistic, rolls back on failure).
- **Quick actions** (per card menu): the status options are step-gated to the lifecycle Pending → Driver assigned → Picked up → On the way → Delivered — the menu shows **Mark as picked up** before pickup, then **Mark on the way** (`in_transit`) once picked up, then **Mark as delivered** only once the order is on the way; **Mark as failed** stays available until a terminal state. All persist via `PATCH .../status` (optimistic + rollback). Assign/Reassign driver opens `AssignDriverModal`. The menu closes on an outside click (a `mousedown` listener, not the old full-screen `fixed inset-0` overlay), so opening it no longer swallows wheel events / blocks scrolling the card and map panes.
- **Export CSV** — `exportDeliveriesToCsv(cardDeliveries)` builds and downloads a `deliveries-<date>.csv` of the currently visible (filtered) rows, client-side. The **ETA** column exports real times only — the delivered time for an ended row, the scheduled slot for a scheduled row, or the measured route ETA for an active row (only when a route resolved, `duration > 0`) — and is left blank otherwise (failed / unmeasured rows), mirroring the card's header-time precedence. It no longer falls back to the order's creation timestamp.

## Dialogs & modals
- **`AssignDriverModal`** ([dialogs/AssignDriverModal.tsx](../../../views/dashboard/deliveries/dialogs/AssignDriverModal.tsx)) — opened by the card menu / map reassign button. Loads driver candidates, renders the shared `ReassignDriverModal`, and on confirm PATCHes the order to `assigned` with the chosen driver, updating local state.
- **`AssignmentRulesModal`** ([drivers/dialogs/AssignmentRulesModal.tsx](../../../views/dashboard/drivers/dialogs/AssignmentRulesModal.tsx)) — opened by the `Rules` button. Toggles four auto-assign rules (auto-assign nearest, prioritize highest-rated, round-robin, respect zone restrictions). Persists to the dispatch-settings endpoint on save; `autoAssignNearest` syncs back to the page's Auto-assign toggle.

## Empty, loading & error states
- **No deliveries match the filters** — the card list renders a centered truck icon + "No deliveries found".
- **No delivery selected** — the map shows a blue "Live tracking" header and a centered "Select a delivery" prompt (`MapSection` empty branch).
- **Completed delivery** — on the `Completed` filter, or when a delivered order is selected, the map slot shows the static `CompletedTrackingPanel`: an emerald "Delivery complete" header and a centered "Delivered successfully" message. No live map is loaded.
- **Loading** — on first load, while `deliveriesLoading` is true and no rows have arrived yet, the card column shows an inline "Loading deliveries…" loader (`InlineLoader`). Once rows exist the list renders and the 20s background refresh is silent (no spinner).
- **Error** — fetch failures set `deliveriesError`, rendering the red banner at the top; the list is cleared. Driver-position / roster / avatar / warehouse fetch failures fail silently (no banner) and degrade gracefully (initials fallback, home-coord pins, etc.).
- **Routing unavailable** — the map's route-summary card shows an inline amber "Road route unavailable. Line hidden." (or blue "Finding road route…") chip when the road geometry can't be resolved; the map never draws a straight fallback line.

## File map
```
views/dashboard/deliveries/
  DeliveriesView.tsx           ← this page (composition root)
  BulkImportView.tsx           ← separate route /dashboard/deliveries/bulk-import
  components/
    StatusFilterBar.tsx        ← top status chips + date + auto-assign
    MapSection.tsx             ← DeliveryMap vs empty-state switch
    DeliveryDetailPanel.tsx    ← inline expanded card detail
  dialogs/
    AssignDriverModal.tsx      ← reassign wrapper (PATCH order status)
  main/
    useDeliveriesData.ts       ← orders/positions/roster/customers/warehouses hooks
    useDeliveryFilters.ts      ← status/date/distance/driver/search/sort state
    useDeliveryResolvers.ts    ← coord/avatar/warehouse/driver-pos lookups
    useDeliveryMapData.ts      ← markers, routes, status bar, fit-bounds, legs
    useGeocodeFallback.ts      ← geocodes orders missing lat/lng
    helpers.ts                 ← apiOrderToDelivery, status colors, CSV export
    constants.ts, types.ts
    components/
      DeliveryCardList.tsx, DeliveryCard.tsx, DeliveryCardListToolbar.tsx,
      DeliveryFiltersPanel.tsx, MapPane.tsx,
      CompletedTrackingPanel.tsx ← static "Delivered" panel (no map) for completed views
  bulkImport/                  ← belongs to BulkImportView, not this page
```

## Notes
- **Map provider consistency**: the page deliberately renders the same `DeliveryMap` / `MapShell` primitives as the Add-Order wizard and the Orders Track modal — single-delivery selection produces a pixel-for-pixel match. No parallel/thumbnail provider.
- **Lazy map mount**: with nothing selected the right column renders only a "Select a delivery" prompt — no `DeliveryMap`, so zero map-tile / traffic / Directions requests fire on a plain page visit. The map mounts on the first card selection and unmounts back to the prompt on deselect.
- **Two-leg route model**: selected mode draws Driver → Warehouse (active blue, hidden after pickup) and Warehouse → Customer (gray preview before pickup, blue after).
- **Status changes persist**: the card quick-actions menu PATCHes `/platform/merchant/orders/:id/status` (optimistic + rollback), so Mark picked up / Mark on the way (`in_transit`) / delivered / failed reach the assigned driver's portal and fire the customer status push. The menu is step-gated to the Pending → Picked up → On the way → Delivered lifecycle (delivered is offered only once a row is on the way). `picked_up` and `in_transit` are accepted server-side alongside the other statuses. The auto-assign toggle + Rules modal likewise round-trip through the dispatch-settings endpoint.
- **Service-area polygons are localStorage-only** — no backend column yet (see [services/serviceArea.ts](../../../services/serviceArea.ts)); the coverage overlay is empty for most tenants.
- `AssignmentRulesModal` is imported from the **drivers** dialogs folder, not the deliveries folder.
- The older `docs/.../ProgressReportView` description mentions a "DataTable beneath the map" — that is stale; the current design is the 40/60 card-list + map split documented above, with no DataTable.
