# Map surfaces inventory

Every map the user can see in the app, where it lives, what data it
shows, and which shared chrome it uses. **Keep this file in sync** when
you add or remove a map surface — the goal is one authoritative list so
chrome / pin / route / palette decisions stay consistent.

The canonical reference is the **Add new order** wizard map
(`AdvancedCreateOrderView`). Every other map should match it for:

- Pin captions (`Pickup · …`, `Drop off · …`, `Rider · …`)
- Route line color (active `#2548AB`, upcoming `#94A3B8`)
- White stroke casing weight (10) under the colored stroke (6)
- "Route summary" floating card top-left (per-leg breakdown,
  numbered chips matching leg color)
- Right-edge controls (Map layers panel, zoom +/-, fullscreen, GPS
  recenter) — all mounted by `MapShell`

Anything intentionally different is called out in **Notes** for that row.

## Component layers (top-down)

```
Page (eg. AdvancedCreateOrderView / TrackOrderModal / DeliveriesView)
  ├─ TrackingHeader   ─ white "Tracking · #order · customer · status" strip
  └─ DeliveryMap        ─ status-aware wrapper: pins+legs from order
       └─ OrderMapPanel ─ blue "LIVE tracking" header + fullscreen toggle
            └─ MapShell ─ floating chrome (search, layers, GPS, zoom)
                 └─ MapContainer ─ provider router (Leaflet / Google / …)
                      └─ LeafletMap | GoogleMap   ← actual tile + pin renderer
```

Lower layers don't reach up — DeliveryMap is the highest level abstraction
for status-driven order maps. Pages that don't have a single order to
follow (eg. driver fleet view, settings location picker) drop down a
layer.

## Surfaces

### Operational route maps (use the full chrome stack)

| # | Surface | File | Builds | Notes |
|---|---|---|---|---|
| 1 | Add order wizard side-pane | [views/dashboard/orders/advancedCreate/components/OrderMapPane.tsx](views/dashboard/orders/advancedCreate/components/OrderMapPane.tsx) (marker/route logic in [hooks/useOrderMap.tsx](views/dashboard/orders/advancedCreate/hooks/useOrderMap.tsx)) | `MapShell` directly (custom marker + route logic for the multi-step wizard) | Canonical reference. Builds pin captions + numbered route-step chips in `useOrderMap`. |
| 2 | Orders → Track modal | [views/dashboard/orders/dialogs/TrackOrderModal.tsx](views/dashboard/orders/dialogs/TrackOrderModal.tsx) | `DeliveryMap` (`hideHeader`) | Hosting modal supplies its own white header (order number + close + Copy tracking link). |
| 3 | Orders → Order Detail modal | [views/dashboard/orders/dialogs/OrderDetailModal.tsx](views/dashboard/orders/dialogs/OrderDetailModal.tsx) | `DeliveryMap` | Standard OrderMapPanel blue header. |
| 4 | Deliveries selected delivery | [views/dashboard/deliveries/DeliveriesView.tsx](views/dashboard/deliveries/DeliveriesView.tsx) → [components/MapSection.tsx](views/dashboard/deliveries/components/MapSection.tsx) | `DeliveryMap` | Fullmap mode (`hideHeader`) renders a Track-modal-style white header from the page. |
| 5 | Driver app — selected delivery | [views/tenant/driver/deliveries/components/DriverDeliveriesPane.tsx](views/tenant/driver/deliveries/components/DriverDeliveriesPane.tsx) | `DeliveryMap` (`viewerRole: 'driver'`) | Replaces the Route summary card with a "Navigate to pickup/customer" CTA in the same top-left slot. |
| 6 | Customer order tracking (logged in) | [views/tenant/customer/CustomerOrderTrackingView.tsx](views/tenant/customer/CustomerOrderTrackingView.tsx) | `DeliveryMap` (`viewerRole: 'customer'`) | Pin captions + status pill use shopper-friendly copy ("On the way", not "EN ROUTE"). |
| 7 | Public tracking page | [views/tracking/PublicTrackView.tsx](views/tracking/PublicTrackView.tsx) | `DeliveryMap` (`viewerRole: 'customer'`, `disableFullscreen`, `hideLayerToggle`) + `TrackingHeader` | Token-resolved order; no merchant chrome. |

### Fleet / aggregate maps (drop the per-order `DeliveryMap`)

| # | Surface | File | Builds | Notes |
|---|---|---|---|---|
| 8 | Driver app — fleet view (no delivery selected) | [views/tenant/driver/deliveries/components/DriverDeliveriesPane.tsx](views/tenant/driver/deliveries/components/DriverDeliveriesPane.tsx) | `OrderMapPanel` | One pin per active assignment. No single status / route legs, so we drop down to OrderMapPanel and skip DeliveryMap. |
| 9 | Deliveries empty state | [views/dashboard/deliveries/components/MapSection.tsx](views/dashboard/deliveries/components/MapSection.tsx) | (no map) | Empty-state prompt ("Select a delivery") — intentionally renders no map until the dispatcher selects a row. |

### Single-pin viewer / picker (intentionally minimal chrome)

| # | Surface | File | Builds | Notes |
|---|---|---|---|---|
| 10 | Location viewer (shared singleton) | [components/common/MapModalProvider.tsx](components/common/MapModalProvider.tsx) | `MapContainer` directly | Read-only "show me this pin" overlay used by Settings / customer / driver detail. No route summary, no layer panel — only one pin to look at. |
| 11 | Pin-on-map picker (shared singleton) | [components/common/MapPickerModal.tsx](components/common/MapPickerModal.tsx) | `MapShell` (`pinSelection`, `layerToggle: false`) | Center-pin overlay + Confirm/Cancel bar. Used by add-driver, add-customer, add-order (pickup/dropoff pin), Settings → Locations. |

## TrackingHeader (the white strip above the map)

Every focused-on-one-order map surface renders the same strip via
[components/common/TrackingHeader.tsx](components/common/TrackingHeader.tsx):

```
Tracking · #ICAG-1023 · John Smith   [Assigned]      [Copy tracking link] [Close]
```

Required: `orderNumber`. Optional: `customerName`, `status`, `trackingUrl`,
`onCollapse`, `onClose`. Status pill colors are owned by
`TrackingHeader`'s internal map; do not re-implement the status → color
logic at the call site.

Surfaces that mount it:

| Surface | Right-side controls |
|---|---|
| TrackOrderModal | Copy tracking link, Close |
| DeliveriesView fullmap | Copy tracking link, Collapse |
| PublicTrackView | (none — customer is already on the link) |
| CustomerOrderTrackingView | (none — customer is logged in) |
| DriverDeliveriesPane selected | (none) |

Surfaces NOT mounting it (and why): `AdvancedCreateOrderView` — the
wizard's parent header already shows the step + order context, and the
order doesn't have a number until it's created. `OrderDetailModal`
"Delivery route" section — the parent modal already shows order number +
customer + status in its top bar; the section header serves the unique
role of providing the chevron collapse affordance.

Every caller of `TrackingHeader` MUST pass `hideHeader` to its
`DeliveryMap` so the inner blue "Live tracking · LIVE" bar doesn't stack
underneath the white strip.

## Pin caption convention

Every order-map pin renders a small white pill above the head so the
merchant can identify the pin's role + identity at a glance without
hovering. The wording is fixed across every surface:

| Pin type | Caption format |
|---|---|
| Pickup (single warehouse) | `Pickup · {brand name}` |
| Pickup (multi-warehouse merchant) | `Pickup · {brand name} #{N}` |
| Dropoff (single stop) | `Drop off · {customer name}` |
| Dropoff (multi-stop) | `Drop off {N} · {customer name}` |
| Driver | `Rider · {driver name}` |

`DeliveryMap` sets these on every marker it builds, so all consumers
(Track modal, Order Detail, Deliveries, Driver app, Customer tracking,
Public tracking) get them automatically. The Add-Order wizard sets the
same captions in its `useOrderMap` hook because it doesn't go through
`DeliveryMap`.

The pill itself is rendered by `MapPins.ts` (`captionLayer` in
`circlePinHtml` + `driverPinHtml`). Change the style once there to
update every map.

## Pin imagery convention

One rule on every surface and both renderers:

| Pin | Centre imagery | Fallback |
|---|---|---|
| Pickup | Merchant logo (`merchantBrand.logoUrl` / payload avatar) | Gradient circle + "P" |
| Dropoff | Customer photo (first stop) | Initials / stop number |
| Driver | Driver photo, with the vehicle icon shrunk to a small bottom-right badge (badge rotates to heading) | Full-size rotating vehicle icon |

The driver-photo mode engages whenever the marker carries an avatar URL —
there is no per-role gate (the old `showAvatar` opt-in flag was removed).
Every caller passes the photo it has: merchant surfaces pass the roster /
map-data avatar, the driver app passes the signed-in driver's own profile
photo (`useOwnDriverPosition`), customer + public tracking pass the payload
`avatar_url`.

## Route line palette

Single source of truth is `ROUTE_COLORS` in
`components/common/MapPins.ts` (`driverToPickup` = active brand blue,
`planned` = upcoming slate). `DeliveryMap`, the add-order wizard's
constants, and the driver pane's constants all import from it — no
surface keeps its own hex literal.

| Role | Color | Stroke weight | Casing |
|---|---|---|---|
| Active leg (driver → pickup, or driver → customer after pickup) | `#2548AB` (brand blue, `ROUTE_COLORS.driverToPickup`) | 6 | 10 white |
| Upcoming / planned leg | `#94A3B8` (slate-400, `ROUTE_COLORS.planned`) | 6 | 10 white |
| Pending preview (no driver yet) | `#94A3B8` dashed | 6 | none |
| Off-road walking connector | matches leg color, dashed | 4 | none |

The customer create-order wizard also draws its pickup → dropoff preview
line (road-snapped via the shared `useRoute`, active brand blue) — it no
longer renders pins without a line.

Renderer-side weights are set in
[components/common/maps/LeafletMap.tsx](components/common/maps/LeafletMap.tsx)
and
[components/common/maps/GoogleMap.tsx](components/common/maps/GoogleMap.tsx).
Run [docs/MAP_PARITY_CHECK.md](docs/MAP_PARITY_CHECK.md) after any
renderer change.

## "Route summary" floating card

Top-left card with the per-leg breakdown:

```
Route summary                              ▾
  ① Driver → Pickup       1,439 km   19h 35m   free-flow 16h 19m
  ② Pickup → Stop 1: J…     8.3 km     16 min   free-flow 13 min
```

Shared via [components/common/RouteSummaryCard.tsx](components/common/RouteSummaryCard.tsx).
Collapsed/expanded state persists across surfaces via
`localStorage["routeit_route_summary_collapsed"]`. Numbered chip in
each row matches the leg's on-map color.

Surfaces that render it: Add Order, Track modal, Order Detail, Deliveries
selected, Customer tracking, Public tracking, and the driver app — all
three roles get the same card (the driver-only navigate pill that used to
replace it was removed; the delivery card's Navigate button covers that
action).

## Distance & ETA single source

- **Lists / cards / tiles** (merchant Orders table + card grid, dispatcher
  board, driver deliveries pane + home card, customer orders list + cards +
  dashboard panel + order-details tiles): the shared `useOrderRouteEta`
  hook. The customer surfaces feed it the coordinates from their own
  payloads (list rows carry `pickup_lat/lng`, `dropoff_lat/lng`, per-stop
  coords; the details page projects them from map-data).
- **Live maps**: callers pass the same numbers into `DeliveryMap`'s
  `distanceKm`/`etaMinutes` props wherever the page already computes them
  (dispatch board, driver pane), so the in-map status bar can never
  disagree with the cards next to it. When no value is passed, DeliveryMap
  sums its own OSRM legs.
- **Formatting**: only `utils/formatRouteSummary.ts`
  (`formatRouteDistance` / `formatRouteDuration`) — no local `toFixed`,
  `X Km`, or hand-rolled h/m builders.
- Every surface with a real order passes `orderId` to `DeliveryMap` so
  OSRM lookups key on `${orderId}:${leg}:${status}` and driver-position
  polls never re-fetch the polyline.

## Right-edge controls (set by MapShell)

| Control | When it renders |
|---|---|
| Map layers panel | When at least one of `pickup` / `dropoffs` / `driver` / `route` / `traffic` / `heatmap` data is on the map |
| Zoom + / − | Always on interactive maps |
| Fullscreen | When the page supplies `onFullscreenToggle` (Add Order, Deliveries fullmap) |
| GPS recenter | When the page sets `myLocation` (Add Order, Deliveries, Driver app, pin-picker) |
| Map style switcher | Hidden in production — only `Standard` is supported; switcher reappears automatically if `STYLE_OPTIONS.length > 1` |

## Bottom status bar

Removed from the chrome per merchant feedback (duplicated info from the
Route summary card + wizard footer). The `statusBar` prop on `MapShell`
is kept on the type so existing call sites compile but the values are
ignored at render time.

`OrderMapPanel` still forwards a status bar prop for backwards compat;
`DeliveryMap` no longer asks for one.

## Adding a new map surface

1. **Does it follow a single order through its lifecycle?**
   Use `DeliveryMap`. You'll get pin captions, route legs, status
   overlays, and the Route summary card for free.
2. **Is it a fleet / aggregate view (many active orders, no single
   status)?** Use `OrderMapPanel` directly and supply your own marker
   list.
3. **Is it a single-pin viewer?** Use `MapModalProvider.openLocationViewer`.
4. **Is it a single-pin picker?** Use `MapModalProvider.openPinPicker`.
5. **Is it something else entirely (weird custom chrome)?** Add a row
   here justifying the divergence so the next person knows it was
   intentional, then mount `MapShell` directly.

## Verification checklist

After any change to map chrome / pins / routes / palette, re-run
[docs/MAP_PARITY_CHECK.md](docs/MAP_PARITY_CHECK.md) (Leaflet vs Google
parity) and visually confirm the four "should match" items below across
every surface in the table above:

- [ ] Pickup pin shows `Pickup · …` caption pill + the merchant logo
- [ ] Dropoff pin shows `Drop off · …` caption pill + the customer photo
      (first stop)
- [ ] Driver pin shows `Rider · …` caption pill + the driver's photo with
      the small vehicle badge (vehicle-icon-only pin means no photo is on
      file — verify the profile, not the map)
- [ ] Active leg line is brand blue (`#2548AB`), upcoming leg is slate
      (`#94A3B8`), both with the same stroke weight + white casing;
      pending preview is dashed slate
- [ ] Route summary card is top-left with numbered chips colored to
      match the legs — on merchant, driver, and customer alike
- [ ] Distance/ETA in the map status bar matches the card/table next to
      it (both read the shared `useOrderRouteEta` value)
