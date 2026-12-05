# Driver deliveries

> Module: `driver` · Source: [views/tenant/driver/DriverDeliveriesView.tsx](../../../views/tenant/driver/DriverDeliveriesView.tsx) · Route `/driver/dashboard/deliveries` · Documented from current code

## Route(s)
- `/driver/dashboard/deliveries` — tenant subdomain (driver dashboard); guarded by `ActorGuard allowedActors={['tenant_driver']}` (login path `/driver/login`) and nested inside `DriverDashboardLayout` (see [App.tsx](../../../App.tsx) lines 443–457).

## Purpose
The signed-in driver's working board for their assigned deliveries. It is the screen a driver lives on during a shift: it lists every active run (assigned / picked up / in transit), shows a live route map for the selected delivery, and exposes the per-stop actions — mark picked up, start delivery, mark delivered (with proof-of-delivery), report an issue, and cancel-before-pickup.

`DriverDeliveriesView` is a thin wrapper: it sets the page height and renders [`DriverDeliveriesPane`](../../../views/tenant/driver/deliveries/components/DriverDeliveriesPane.tsx), which owns all of the state, data fetching, and layout described below.

## Layout & on-screen sections
Top to bottom (`DriverDeliveriesPane`):

1. **Status chips bar** ([`StatusChipsBar`](../../../views/tenant/driver/deliveries/pane/components/StatusChipsBar.tsx)) — a wrapping row of count chips spanning the whole lifecycle (`All`, `Active`, `Assigned`, `Picked up`, `On the way`, `Delivered`, `Failed`, `Cancelled`), a `DateRangePicker` (reused from the merchant orders module), and a split/table **view-mode toggle** (two SVG icons) on the right. `Failed` and `Cancelled` are separate buckets — they are different outcomes and are never worded as each other.
2. **Body**, switched by view mode:
   - **Split view** (default) — a two-column flex row:
     - **Left 40%** — a white card panel with a [`DeliveryFilters`](../../../views/tenant/driver/deliveries/pane/components/DeliveryFilters.tsx) header (filter toggle + search box + collapsible distance slider and status multi-select), then a scrollable [`DeliveryList`](../../../views/tenant/driver/deliveries/pane/components/DeliveryList.tsx) of [`DeliveryCard`](../../../views/tenant/driver/deliveries/pane/components/DeliveryCard.tsx)s. Each card shows order number, status pill, ETA, a Google Maps icon, the customer row, and a pickup→dropoff route preview. Clicking a card expands it inline to the full [`DriverDeliveryDetailPanel`](../../../views/tenant/driver/deliveries/components/DriverDeliveryDetailPanel.tsx) — order header with priority pill, scheduled strip, route, a multi-stop run sheet (every dropoff with contact, notes, handoff chip, proof flag and completion state), payment callout (cash to collect, or "Already paid" with the order value for prepaid orders), tip highlight, notes, parcel chips plus the full item manifest with an order total, earnings breakdown, order-information tiles (created, delivery type, payment), customer card, status stepper, time tracking, the proof-of-delivery photo once delivered, and the action buttons.
     - **Right 60%** ([`MapPanel`](../../../views/tenant/driver/deliveries/pane/components/MapPanel.tsx)) — when a delivery is selected, a `TrackingHeader` plus the shared [`DeliveryMap`](../../../components/common/DeliveryMap.tsx) (`viewerRole='driver'`) with the two-leg route, driver/pickup/dropoff pins, service-area polygons, and a `Stops · Distance · ETA` status strip. With no selection it shows a blue-header "Live tracking" panel with a "Select a delivery" empty state.
   - **Table view** ([`DeliveryTable`](../../../views/tenant/driver/deliveries/table/DeliveryTable.tsx)) — a full-width [`DataTable`](../../../components/common/DataTable.tsx) of `DriverOrder` rows with column toggle, CSV export, pagination, a filter panel, multi-row selection + bulk-action bar, and a kebab "Cancelled orders" section.
3. **Overlays** (rendered above either view): proof-of-delivery modal, report-issue dialog, cancel modal, and inline auto-clearing notices.

## Components used
- [`DriverDeliveriesPane`](../../../views/tenant/driver/deliveries/components/DriverDeliveriesPane.tsx) — orchestrator (state, fetch, modals, layout).
- [`StatusChipsBar`](../../../views/tenant/driver/deliveries/pane/components/StatusChipsBar.tsx), [`DeliveryFilters`](../../../views/tenant/driver/deliveries/pane/components/DeliveryFilters.tsx), [`DeliveryList`](../../../views/tenant/driver/deliveries/pane/components/DeliveryList.tsx), [`DeliveryCard`](../../../views/tenant/driver/deliveries/pane/components/DeliveryCard.tsx), [`MapPanel`](../../../views/tenant/driver/deliveries/pane/components/MapPanel.tsx), [`RouteSummary`](../../../views/tenant/driver/deliveries/pane/components/RouteSummary.tsx), [`ReportIssueNotice`](../../../views/tenant/driver/deliveries/pane/components/ReportIssueNotice.tsx).
- [`DriverDeliveryDetailPanel`](../../../views/tenant/driver/deliveries/components/DriverDeliveryDetailPanel.tsx) and its sub-cards under `detailPanel/components/` (`HeaderCard`, `RouteSection`, `StopsSection`, `PaymentCallout`, `TipHighlight`, `DeliveryNotes`, `ParcelSection`, `ItemsSection`, `EarningsBreakdown`, `CustomerCard`, `OrderInfoSection`, `StatusProgress`, `ProofSection`, `ActionButtons`).
- Table stack: [`DeliveryTable`](../../../views/tenant/driver/deliveries/table/DeliveryTable.tsx), [`DeliveryColumns`](../../../views/tenant/driver/deliveries/table/DeliveryColumns.tsx), [`DeliveryTableFilters`](../../../views/tenant/driver/deliveries/table/DeliveryTableFilters.tsx), [`DeliveryBulkActionsBar`](../../../views/tenant/driver/deliveries/table/DeliveryBulkActionsBar.tsx).
- Shared: [`DataTable`](../../../components/common/DataTable.tsx), [`DeliveryMap`](../../../components/common/DeliveryMap.tsx) + [`MapShell`](../../../components/common/MapShell.tsx), [`TrackingHeader`](../../../components/common/TrackingHeader.tsx), [`ProfileAvatar`](../../../components/common/ProfileAvatar.tsx), [`FilterDropdown`](../../../components/common/FilterDropdown.tsx) (`FilterButton`, `MultiSelectDropdown`, `ClearAllButton`), `DateRangePicker` from the orders module.

## Data & API
Live data via [`services/driverApp.ts`](../../../services/driverApp.ts) against the `/driver/*` API (base `VITE_ROUTEIT_API_BASE_URL`, default `http://routeit-api.test/api`; bearer token + `X-Tenant-Domain` headers).

- **Split-view list** ([`useDeliveriesPaneData`](../../../views/tenant/driver/deliveries/pane/useDeliveriesPaneData.ts)): `fetchDriverOrders('all')` → `GET /driver/orders?filter=all`, so the chip counts and the rows come from one dataset (the default chip is still `Active`, so the board opens on live runs and the map only pins what the chip selects). Polled on mount and **every 20 s**. Rows projected to the shared `Delivery` shape via `toDelivery` (id prefixed `api-<id>`); raw `DriverOrder` and customer name stashed in lookup maps. Mock seed (`driverDeliveries`) only fills in on the *first* failure and *only* in `import.meta.env.DEV`.
- **Table view** ([`DeliveryTable`](../../../views/tenant/driver/deliveries/table/DeliveryTable.tsx)): `fetchDriverOrders('all')` → `GET /driver/orders?filter=all`, also polled **every 20 s** (independent of the split-view fetch).
- **Status transitions**: `updateDriverOrderStatus(id, status)` → `PATCH /driver/orders/{id}/status` for `picked_up` / `in_transit` (optimistic with rollback), and for the final `delivered` flip inside the POD modal. **Mark failed** now persists a real `failed` status (the driver endpoint accepts `failed`; the backend stamps `failed_by_driver_id` / `failed_at` so the order stays in this driver's history) in **both** the split view (`DriverDeliveriesPane.handleStatusChange`) and the table view. A failed delivery is distinct from a cancellation, so the merchant, customer, and public tracker all show "Failed" rather than "Cancelled". Status chips/labels across the driver app come from the shared [services/orderStatus.ts](../../../services/orderStatus.ts) vocabulary so they read identically to the other surfaces.
- **Cancel**: `cancelDriverOrder(pk, { reasonCode, reason })` → `POST /driver/orders/{id}/cancel` (only valid while `assigned`).
- **Proof of delivery** ([`ProofOfDeliveryModal`](../../../views/tenant/driver/deliveries/ProofOfDeliveryModal.tsx)): `requestDeliveryOtp` → `POST /driver/orders/{id}/otp/request`; `verifyDeliveryOtp` → `POST /driver/orders/{id}/otp/verify`; `submitProofOfDelivery` (multipart photo + geotag) → `POST /driver/orders/{id}/proof-of-delivery`; then `updateDriverOrderStatus(id, 'delivered')`.
- **Report issue** ([`ReportIssueDialog`](../../../views/tenant/driver/deliveries/pane/components/ReportIssueDialog.tsx)): `createTenantTicket` ([`services/support.ts`](../../../services/support.ts)) → `POST /auth/support-tickets` (`category: 'delivery'`, `order_ref` attached).
- **Brand / driver context**: `fetchTenantAuthConfig(domain)` ([`services/tenant.ts`](../../../services/tenant.ts)) for the merchant logo/name on the pickup pin; `fetchDriverProfile` → `GET /driver/me` for vehicle type and home-address GPS fallback.
- **Map enrichment**: `useServiceAreaPolygons` ([`services/serviceArea.ts`](../../../services/serviceArea.ts)) for coverage rings; `useRoute` ([`utils/useRoute.ts`](../../../utils/useRoute.ts)) for OSRM road-snapped legs; `haversineDistanceKm` ([`services/routing.ts`](../../../services/routing.ts)) to reject impossible cross-continent frames. The driver's own "You" pin comes from `navigator.geolocation.watchPosition` (live) with `/driver/me` home address as the offline fallback.

The card-search customer-name match in [`useFilteredDeliveries`](../../../views/tenant/driver/deliveries/pane/useFilteredDeliveries.ts) still reads from `mockOrders` (mock lookup), so search matches order number / pickup / dropoff reliably but only matches names for mock-backed rows.

## State & interactions
- **View mode** — `viewMode: 'split' | 'table'` toggled in the status bar.
- **Status chip** — `selectedStatus` (`all` | `active` | any `Delivery['status']`, i.e. `assigned` | `picked_up` | `in_transit` | `delivered` | `failed` | `cancelled`); `active` = assigned + picked_up + in_transit. Counts come from `statusCounts`, computed off the same list the views render.
- **Date range** — `dateStart` / `dateEnd` (intentionally **not** defaulted to today, so the list always matches the chip counts); filters on pickup time in split view, on `created_at` in the table.
- **Card filters** ([`useFilteredDeliveries`](../../../views/tenant/driver/deliveries/pane/useFilteredDeliveries.ts)) — free-text search, a 0–15 km distance slider, and a status multi-select; `activeFilterCount` badges the filter button. List is sorted by numeric order id.
- **Selection** — clicking a card toggles `selectedDelivery` (re-click collapses). Selecting drives the right map: two-leg route, auto-fit over driver/pickup/dropoff, route-summary card, and status strip.
- **Navigate** — "Navigate to pickup/customer" frames the active leg in the in-app map (`focusNextStop` builds the frame from the live legs); when no in-app route resolves it falls back to the device-native maps app (`openInMaps`, iOS `maps://` / Android `geo:` / Google Maps). The card-header pin and the panel's "Open full route in Google Maps" always hand off to Google Maps directly.
- **Status actions** ([`ActionButtons`](../../../views/tenant/driver/deliveries/detailPanel/components/ActionButtons.tsx)) — `Mark picked up` (assigned→picked_up), `Mark on the way` (picked_up→in_transit), `Mark delivered` (opens POD modal), `Mark failed` (post-pickup; persisted as a real `failed` status), `Cancel order` (assigned only), `Report issue`. picked_up / in_transit / failed are optimistic with rollback + an error notice.
- **Deep-link** — `?orderId=NN` (e.g. from a layout "View delivery" toast) carries the raw backend order id. Projected rows use ids of the form `api-<orderId>`, so the pane selects the row matching `api-NN` once, then strips the param via `setSearchParams(..., { replace: true })`.
- **Table bulk actions** — multi-select rows enable `Mark as picked up`, `Mark as on the way` (both `Promise.allSettled` optimistic with per-row reconcile), and `Cancel` (assigned-only, optimistic). Kebab toggles a dedicated "Cancelled orders" section (`filter=all` rows where status === cancelled), with a rose banner and "Back to deliveries".

## Dialogs & modals
- **Proof of delivery** ([`ProofOfDeliveryModal`](../../../views/tenant/driver/deliveries/ProofOfDeliveryModal.tsx)) — opens on "Mark delivered" for an API-backed row. Camera capture via `getUserMedia` (with file-upload fallback), best-effort geotag, optional 6-digit customer OTP (request + verify), then submits the photo and flips status to `delivered`. On success `onCompleted` updates the local row.
- **Report a problem** ([`ReportIssueDialog`](../../../views/tenant/driver/deliveries/pane/components/ReportIssueDialog.tsx)) — issue-type select + optional notes (≤500 chars), submitted as a tenant support ticket scoped to the order. On success shows a green inline notice.
- **Cancel order** ([`DriverCancelOrderModal`](../../../views/tenant/driver/deliveries/DriverCancelOrderModal.tsx)) — preset reason chips (`customer_unreachable`, `address_inaccessible`, `vehicle_issue`, `personal_emergency`, `safety_concern`, `other`) + free text (required when `other`). Only reachable for `assigned` orders. On confirm, the row is dropped from the local list.
- **Table detail modal** ([`DeliveryTable`](../../../views/tenant/driver/deliveries/table/DeliveryTable.tsx)) — "View details" on a table row opens a centered modal that renders the same `DriverDeliveryDetailPanel`. Note: from this modal `delivered`/`assigned` transitions are skipped (the driver is steered to split view for the POD flow), and Navigate hands off to the native maps app rather than the in-app map.

## Empty, loading & error states
- **First load** — `DeliveryList` shows a spinner + "Loading deliveries…" while `deliveriesLoading` and there are no rows yet.
- **No rows after filtering** — `DeliveryList` shows a box icon + "No deliveries found"; `DeliveryTable` shows a context-aware `noRowsMessage` (`No deliveries found.` / `No deliveries match the current filters.` / `No cancelled orders.` / `Failed to load deliveries: …`).
- **No selection** — `MapPanel` renders the "Select a delivery" placeholder.
- **Fetch error** — `liveError` is captured but not surfaced as a banner in split view (the last good list is preserved on transient failures; dev gets the mock seed only on the first failure). The table surfaces the error in its no-rows message.
- **Action failures** — status-update and cancel errors surface as a rose `ReportIssueNotice` banner (auto-clears after 4 s); POD and report-issue errors render inline inside their modals.

## File map
```
views/tenant/driver/
  DriverDeliveriesView.tsx          # thin wrapper → DriverDeliveriesPane
  deliveries/
    components/
      DriverDeliveriesPane.tsx      # orchestrator (state, fetch, modals, layout)
      DriverDeliveryDetailPanel.tsx # expanded per-delivery detail
    DriverCancelOrderModal.tsx
    ProofOfDeliveryModal.tsx
    pane/
      types.ts  constants.ts  helpers.ts
      useDeliveriesPaneData.ts      # 20s poll of /driver/orders?filter=all + brand + GPS
      useFilteredDeliveries.ts      # chip/date/distance/status/search filtering + counts
      useMapData.ts                 # markers, two-leg routes, fit-bounds, DeliveryMap props
      components/
        StatusChipsBar.tsx  DeliveryFilters.tsx  DeliveryList.tsx  DeliveryCard.tsx
        MapPanel.tsx  RouteSummary.tsx  ReportIssueDialog.tsx  ReportIssueNotice.tsx
        HeaderStats.tsx             # header stat tiles (headerStats computed; not mounted by the pane)
    detailPanel/
      types.ts  constants.ts  helpers.ts
      components/
        HeaderCard.tsx  RouteSection.tsx  StopsSection.tsx  PaymentCallout.tsx
        TipHighlight.tsx  DeliveryNotes.tsx  ParcelSection.tsx  ItemsSection.tsx
        EarningsBreakdown.tsx  CustomerCard.tsx  OrderInfoSection.tsx
        StatusProgress.tsx  ProofSection.tsx  ActionButtons.tsx
    table/
      DeliveryTable.tsx             # 20s poll of /driver/orders?filter=all
      DeliveryColumns.tsx  DeliveryTableFilters.tsx  DeliveryBulkActionsBar.tsx
```

## Notes
- **Two independent 20 s polls** run when both views have been visited — `useDeliveriesPaneData` backs the split view, `DeliveryTable` backs the table. Both request `filter=all` (they do not share state); loading different scopes previously made the chip counts disagree with the table rows, so a `Failed 8` chip selected an empty list.
- **No global toast system** in the driver app yet — success/error feedback is a custom inline `ReportIssueNotice` banner that auto-clears.
- `headerStats` (today's totals) is computed in `useFilteredDeliveries` and a `HeaderStats` component exists, but the current pane does **not** render a header-stats row — the stats bar is the chip row only. Treat `HeaderStats` as available-but-unmounted.
- The split-view map uses the same shared `DeliveryMap` (`viewerRole='driver'`) as the merchant Track modal and customer tracking page, so leg colors / status logic stay consistent across surfaces (per the map-provider-consistency convention). Per-delivery routes only draw on selection; the aggregate view is pins-only to avoid overlapping cross-continent strokes from test-geocoded addresses.
- `distance`/`duration` are enriched from the shared [`useOrderRouteEta`](../../../utils/useOrderRouteEta.ts) hook in `DriverDeliveriesPane` (projected via `driverOrderToRouteEtaOrder`, keyed `api-<id>`) — the SAME source the merchant Orders table and dispatcher board use, so the card "km"/ETA agree with what the merchant sees for that order. `toDelivery` seeds them to `0` (= "not yet known"); the card renders `–` (via `formatRouteDistance`) rather than a literal "0 km" until the route resolves, and the 0–15 km distance filter skips rows whose distance is still `<= 0`. The card-header ETA chip shows the live route ETA (or the delivered timestamp for ended runs) — the old `now + 30 min` fabrication (which re-slid forward on every refetch) was removed. The map status strip still computes its own real distance/ETA from the road legs.
- **Cancel** is gated to `assigned` (its dedicated `/cancel` endpoint rejects later states); **"Mark failed"** is offered post-pickup and persists a real `failed` status via the status endpoint (the backend allows `picked_up`/`in_transit` → `failed` and records driver attribution), matching the table view.
- **Pickup address contract**: `DriverOrder.stops` are the customer DROPOFFS — the pickup origin is the dedicated `pickup_address` field. `toDelivery` and the table's Pickup column both read `pickup_address`; reading `stops[0]` labels the first dropoff as the pickup (that bug shipped once — don't reintroduce it).
- The detail panel reached information parity with the merchant order page (items manifest, multi-stop run sheet, order info tiles, POD evidence, prepaid total) using fields already on the `DriverOrder` payload; each section self-hides on legacy payloads that lack its data.
