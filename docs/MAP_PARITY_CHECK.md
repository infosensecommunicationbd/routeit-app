# Map provider parity check

Run after any change to `components/common/maps/LeafletMap.tsx`,
`components/common/maps/GoogleMap.tsx`, `components/common/MapContainer.tsx`,
or the `MapRenderer` interface. Also run before merging a new renderer
(Mapbox, HERE, Baidu).

The merchant picks a map provider in `/dashboard/settings` → Integrations.
Every map in the app must look and behave identically regardless of which
provider is active. This checklist is the manual smoke test.

## Setup

1. Open `/dashboard/settings` → Integrations → set **Map provider** to
   **OpenStreetMap**. Reload.
2. Visit `/dashboard/deliveries` with at least one in-flight order.
   Screenshot the dispatch map. Keep the same delivery selected.
3. Switch **Map provider** to **Google Maps**. Reload.
4. Screenshot the same dispatch map.

## Checklist (pixel / behaviour diff between the two screenshots)

### Pins
- [ ] Pickup pin renders at the same lat/lng with the same head + tail
- [ ] Dropoff pin renders at the same lat/lng with the same head + tail
- [ ] Driver pin renders at the same lat/lng, same status ring color
      (online / busy / offline)
- [ ] Driver pin with a photo on file shows the photo in the centre plus
      the small vehicle badge (bottom-right, rotating to heading) on both
      renderers — every role's map, not just customer tracking
- [ ] Driver pin without a photo falls back to the full-size rotating
      vehicle icon on both renderers
- [ ] Branch pin renders at the same lat/lng with the same badge chip
- [ ] Route-step numbered pin renders with the same badge text and color
- [ ] User-location pin ("you are here") shows the blue dot + pulsing halo
- [ ] Pin caption pills ("Pickup · ...", "Drop off · ...") appear above
      the pin head in both renderers
- [ ] Warning ring (out-of-zone marker) pulses with the same red dashed
      halo on both renderers

### Driver animation
- [ ] Driver marker tweens smoothly between positions over ~800 ms
      (ease-out) — no teleport
- [ ] Non-driver markers snap to new positions without animation
- [ ] Pulsing halo on the primary driver pin loops at the same cadence

### Routes
- [ ] Solid route polyline color matches between renderers
- [ ] White casing under the route polyline matches
- [ ] Dashed walking-connector style is visually distinct from solid
      routes at every zoom level (Leaflet uses a dash pattern; Google
      uses repeating dots — both must read as "this leg isn't road-routed")
- [ ] Gradient routes default to the cyan→green palette when no color
      is set
- [ ] Layered-stroke routes (`weight` explicitly set) opt out of the
      white casing on both renderers
- [ ] Directional arrows render at ~25 / 50 / 75 % of route length on
      both renderers when `arrows: true`

### Camera + viewport
- [ ] `fitBounds` honors ~50 px padding on both renderers
- [ ] `fitBounds` caps at zoom 15 (max) and 6 (min) on both renderers
- [ ] Steady-state polling does NOT re-fire `fitBounds` (driver position
      updates leave the user's manual zoom / pan intact)
- [ ] Manual zoom +/- chips work even when `fitBounds` is active
- [ ] World-copy lockdown — no duplicated pins on wide monitors at the
      lowest zoom level
- [ ] `interactive: false` disables drag + zoom on both renderers

### Layers
- [ ] Layer toggle pills (pickups / dropoffs / driver / route / traffic
      / heatmap) — same set, same default state. Toggles are handled at
      the MapShell layer; renderers just respect the resulting arrays.
- [ ] Heatmap layer renders with similar density when `heatmapPoints` is
      passed. Both renderers now share the same simpleheat look (soft radial
      brush + blue→red gradient, radius 32 / blur 22): Leaflet draws it with
      Leaflet.heat, and Google draws it with a custom canvas overlay since the
      Maps JavaScript API removed its native heatmap layer in v3.65.
- [ ] Traffic layer renders road tinting on Google Maps when
      `showTraffic` is set; Leaflet silently accepts the prop without
      drawing (no native OSM traffic source — documented limitation)
- [ ] Service-area polygons render with the same fill color, fill
      opacity, stroke color, and stroke weight

### Center-pin overlay (pickers)
- [ ] `centerPin` shows a fixed pin at the visual centre of the map
- [ ] Pin lifts / drops on pan start / pan end on both renderers
- [ ] Branch variant ("pin a branch on the map") renders the same way
      on both

### Callbacks
- [ ] `onMapClick` fires with the same lat/lng on a click
- [ ] `onMarkerClick` fires with the marker object on a click
- [ ] `onMoveEnd` fires once after pan / zoom settles (not while panning)
- [ ] Draggable pickup / dropoff pins fire `onDragEnd` with the dropped
      lat/lng on both renderers

### Theme
- [ ] `tileTheme: 'dark'` swaps cleanly without remounting (Leaflet
      switches to CARTO dark tiles; Google switches to the dark JSON
      style + roadmap basemap)
- [ ] `tileTheme: 'satellite'` swaps cleanly (Leaflet uses Esri imagery;
      Google uses hybrid)
- [ ] `tileTheme: 'standard'` returns to the muted base palette without
      reloading the map

### Search + fullscreen (MapShell layer)
- [ ] Search bar position is unchanged when toggling providers
- [ ] Fullscreen toggle works in both
- [ ] `disableFullscreen`, `hideHeader`, `hideLayerToggle` props are
      handled at the MapShell / DeliveryMap / OrderMapPanel layer and
      are NOT renderer concerns — verify by checking the public track
      page (`disableFullscreen + hideLayerToggle`) and the order detail
      modal (`hideHeader`).

## Modal parity

Same checklist for `LocationViewerModal` and `PinPickerModal` (Phase 2's
shared singletons). Open each modal once with Google Maps active and once
with OpenStreetMap active; the chrome, pin behaviour, search box, and
"confirm location" button must be visually and functionally identical.
