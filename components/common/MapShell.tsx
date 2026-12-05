/**
 * Shared map shell.
 *
 * Every screen that renders a map in the app — Add new order, deliveries
 * board, order detail track, customer order tracking, driver app,
 * customer-side order modal, address preview — mounts this component. It
 * wraps `MapContainer` and adds the consistent UI chrome that used to be
 * inlined into each screen:
 *
 *   • Top-right "Map layers" panel (Pickup pin / Customer dropoffs / Driver
 *     marker / Route lines). Auto-hides toggles whose data isn't on the map
 *     so a customer-side address preview doesn't show a "Driver marker"
 *     toggle that does nothing.
 *   • Bottom dark status bar (Stops · Distance · ETA · driver chip). Hidden
 *     unless the parent supplies values.
 *   • Pin-selection mode (banner + Cancel/Confirm action bar + the locked
 *     map center while the user drags). Used by both Add new order and the
 *     customer-side create-order modal.
 *
 * Tweaking any of these in this one file propagates the change to every map
 * in the app — that's the point.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapContainer, {
  type MapContainerProps,
  type MapMarker,
  type MapPolygon,
  type MapRoute,
} from './MapContainer';
import MapSearchBar from './MapSearchBar';
import SharedToggleSwitch from './ToggleSwitch';
import { useMerchantMapProvider } from '../../services/mapProviderStore';
import { type MapStyle, setMapStyle, useMapStyle } from '../../services/mapStyleStore';

type LayerKey = 'pickup' | 'dropoffs' | 'driver' | 'route' | 'traffic' | 'heatmap';

type Visibility = Record<LayerKey, boolean>;

export interface MapShellStatusBarDriver {
  name: string;
  subtitle?: string;
  avatar?: string;
}

export interface MapShellStatusBar {
  stops?: number;
  distanceKm?: number;
  etaMinutes?: number;
  driver?: MapShellStatusBarDriver | null;
  /** Right-side slot — overrides the driver chip when present. */
  extra?: React.ReactNode;
}

export interface MapShellPinSelection {
  type: 'pickup' | 'dropoff';
  /** Override the default banner title (e.g. "Pinning dropoff 2"). */
  title?: string;
  /** Live reverse-geocoded address shown in the bottom action bar. */
  address?: string;
  /** Fallback label rendered when no address is available yet (e.g. "12.3456, 78.9012"). */
  coordinatesLabel?: string;
  /** Caption above the address in the bottom action bar. Defaults to
   *  "Pickup location" / "Dropoff location" from `type`; a picker pinning
   *  neither (an address form) passes its own. */
  locationLabel?: string;
  /** Show a spinner inside the Confirm button while the address is loading. */
  loading?: boolean;
  /** True once the user has moved the map at least once (enables Confirm). */
  hasDraft?: boolean;
  /** Center the map should lock to while pinning. */
  locked?: { lat: number; lng: number } | null;
  /** Suppress the floating "Pinning…" banner that normally renders
   *  inside the map. Hosting modals (e.g. MapPickerModal) already show
   *  the same title/subtitle in their own header — opting out keeps
   *  the map view clear of duplicate copy. Default false. */
  hideTitleBanner?: boolean;
  onMoveEnd: (point: { lat: number; lng: number }) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

type PassThroughKeys =
  | 'provider'
  | 'center'
  | 'zoom'
  | 'fitBounds'
  | 'recenterNonce'
  | 'className'
  | 'style'
  | 'interactive'
  | 'onMarkerClick'
  | 'onMapClick'
  | 'showTraffic';

export interface MapShellSearchBar {
  /** Where to recenter when the user picks a result. Defaults to recentering
   *  the parent's `center` and zooming in. Pin-selection mode auto-redirects
   *  the pick to `pinSelection.onMoveEnd` so the draft jumps to the place. */
  onPick?: (point: { lat: number; lng: number; displayName?: string }) => void;
  /** Override the default placeholder copy. */
  placeholder?: string;
  /** Value to mirror into the search box — keeps it in sync with the pinned
   *  address in pin-selection mode so the box and the footer never diverge. */
  syncedValue?: string;
}

export interface MapShellProps extends Pick<MapContainerProps, PassThroughKeys> {
  markers?: MapMarker[];
  routes?: MapRoute[];
  /** Polygon overlays (e.g. delivery service-area boundary). Rendered
   *  beneath markers so pins still pop on top of a coverage shape. */
  polygons?: MapPolygon[];
  /** Heatmap data points (typically online-driver locations). When
   *  non-empty, the layer panel auto-includes a "Driver supply" toggle. */
  heatmapPoints?: Array<{ lat: number; lng: number; weight?: number }>;
  /** Show the Standard / Dark / Satellite picker next to the layer panel.
   *  Default true on interactive maps. The selection is persisted via
   *  `useMapStyle` so it survives reloads and shares across tabs. */
  styleSwitcher?: boolean;
  /** Show the floating "Map layers" panel. Default true. */
  layerToggle?: boolean;
  /** Render the bottom dark status bar (Stops · Distance · ETA · driver). */
  statusBar?: MapShellStatusBar | null;
  /** Active pin-placement session. Renders banners, action bar, and centerPin. */
  pinSelection?: MapShellPinSelection | null;
  /** Custom node rendered at the top-left when not in pin-selection mode. */
  topLeftAction?: React.ReactNode;
  /** Floating search-on-map chip (top-center). When omitted, no search bar. */
  searchBar?: MapShellSearchBar | null;
  /** Show the "Use my location" GPS button (bottom-right). Pass `true` to
   *  let the GPS pick reuse the same handler as `searchBar.onPick`, or
   *  pass an object with a custom `onPick` to handle GPS separately. */
  myLocation?: boolean | { onPick: (point: { lat: number; lng: number }) => void };
  /** Show the camera controls (zoom +/-, recenter route, fullscreen).
   *  Sits on the right edge below the layer panel. Default true on
   *  interactive maps. */
  cameraControls?: boolean;
  /** Toggles the parent's fullscreen state. When provided, MapShell shows a
   *  fullscreen / collapse button as part of the camera controls. The icon
   *  reflects `isFullscreen`. */
  onFullscreenToggle?: () => void;
  isFullscreen?: boolean;
  /** Wrapper className. Defaults to filling the parent. */
  wrapperClassName?: string;
}

// Driver supply (heatmap) was removed from the picker — the merchant
// reported it added noise without earning its real estate. The
// underlying heatmap renderer is still supported via `heatmapPoints`
// for any future opt-in surface; it's just not surfaced as a toggle.
const LAYER_DEFINITIONS: Array<{ key: LayerKey; label: string; colors: string[] }> = [
  { key: 'pickup', label: 'Pickup pin', colors: ['bg-emerald-500'] },
  { key: 'dropoffs', label: 'Customer dropoffs', colors: ['bg-cyan-500'] },
  { key: 'driver', label: 'Driver marker', colors: ['bg-[#2548AB]'] },
  // Two-tone pill mirrors Add Order's current-leg blue + planned-leg slate.
  { key: 'route', label: 'Route lines', colors: ['bg-[#2548AB]', 'bg-slate-500'] },
  // Three-stop pill maps to Google's free-flow / slow / jammed traffic colours
  // so the merchant can guess what the toggle controls without flipping it.
  { key: 'traffic', label: 'Traffic & jams', colors: ['bg-emerald-500', 'bg-amber-500', 'bg-red-500'] },
];

// Only the Standard basemap is exposed to the merchant. Dark + Satellite
// were removed in production because they clashed with the route gradients
// (dark drowned the cyan→green leg colours, satellite's green tiles fought
// the route fill) and merchants reported flipping back to Standard every
// time they ended up on one of them by accident. The MapStyle type still
// allows all three so any saved-but-now-unsupported value gets normalised
// back to Standard on read instead of crashing the picker.
const STYLE_OPTIONS: Array<{ value: MapStyle; label: string; preview: string }> = [
  { value: 'standard', label: 'Standard', preview: 'bg-slate-200' },
];

const formatCoordinate = (point: { lat: number; lng: number } | null | undefined): string => {
  if (!point) return '';
  return `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
};

// Compact wrapper over the shared ToggleSwitch (size="sm") for the dense map
// layers panel — keeps the small footprint while staying visually consistent.
const ToggleSwitch: React.FC<{ checked: boolean; onChange: () => void }> = ({ checked, onChange }) => (
  <SharedToggleSwitch checked={checked} onChange={() => onChange()} size="sm" />
);

const MapShell: React.FC<MapShellProps> = ({
  provider,
  center,
  zoom,
  markers = [],
  routes = [],
  polygons,
  heatmapPoints,
  styleSwitcher = true,
  fitBounds,
  recenterNonce,
  className,
  style,
  interactive = true,
  onMarkerClick,
  onMapClick,
  layerToggle = true,
  statusBar = null,
  pinSelection = null,
  topLeftAction = null,
  searchBar = null,
  myLocation = false,
  cameraControls = true,
  onFullscreenToggle,
  isFullscreen = false,
  wrapperClassName,
  showTraffic = false,
}) => {
  // The traffic toggle's initial state mirrors the parent's `showTraffic`
  // prop — call sites that opt in (the add-order wizard, active-delivery
  // monitoring) get traffic on; everything else stays off until the
  // merchant flips the toggle.
  const [visibility, setVisibility] = useState<Visibility>({
    pickup: true,
    dropoffs: true,
    driver: true,
    route: true,
    traffic: showTraffic,
    heatmap: true,
  });
  const mapStyle = useMapStyle();
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  // Refs on the wrapper of each dropdown so the outside-click handler
  // can tell "click landed inside the open menu" from "click landed
  // anywhere else" — without those, clicks elsewhere on the page left
  // the menu open, and subsequent clicks on map controls sometimes
  // landed on the still-open dropdown content instead of registering
  // on the button the merchant intended.
  const styleMenuWrapRef = useRef<HTMLDivElement>(null);
  const layerPanelWrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!styleMenuOpen && !panelOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (styleMenuOpen && styleMenuWrapRef.current && !styleMenuWrapRef.current.contains(target)) {
        setStyleMenuOpen(false);
      }
      if (panelOpen && layerPanelWrapRef.current && !layerPanelWrapRef.current.contains(target)) {
        setPanelOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [styleMenuOpen, panelOpen]);
  const [gpsPending, setGpsPending] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  // The merchant's resolved GPS coords (after they tap the locate-me
  // chip). Drives the "you are here" pin we drop on the map so the
  // user sees a clear visual confirmation that the action succeeded —
  // and so subsequent taps still feel responsive even when
  // `getCurrentPosition` returns the same cached coords.
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  // User-driven zoom override. Stays null until the merchant clicks +/-,
  // at which point we override the parent's `zoom` prop with our local
  // value and pass that down to the renderer. Resets to null whenever the
  // parent intentionally changes its zoom prop (e.g. step advance) so we
  // don't fight the wizard's auto-zoom logic.
  const [zoomOverride, setZoomOverride] = useState<number | null>(null);
  const lastParentZoomRef = useRef<number | undefined>(zoom);
  useEffect(() => {
    if (lastParentZoomRef.current !== zoom) {
      lastParentZoomRef.current = zoom;
      setZoomOverride(null);
    }
  }, [zoom]);
  const effectiveZoom = zoomOverride ?? zoom;
  const handleZoomIn = useCallback(() => {
    setZoomOverride((current) => {
      const base = current ?? zoom ?? 12;
      return Math.min(19, base + 1);
    });
  }, [zoom]);
  const handleZoomOut = useCallback(() => {
    setZoomOverride((current) => {
      const base = current ?? zoom ?? 12;
      return Math.max(2, base - 1);
    });
  }, [zoom]);
  // The search-on-map chip just forwards picks to the parent. The parent
  // owns both the pin-session branch (where it should usually redirect the
  // pick into the active draft) and the no-session branch (recenter the
  // map, or whatever else makes sense in context). Keeping MapShell out of
  // that decision avoids fighting parent state when the parent already
  // controls `pinSelection.locked`.
  const handleSearchPick = useCallback(
    (point: { lat: number; lng: number; displayName?: string }) => {
      searchBar?.onPick?.(point);
    },
    [searchBar],
  );

  // Map-clicks while in pin selection should drop the pin draft right at
  // the click location — even faster than dragging. We wrap the caller's
  // onMapClick so non-pinning use cases keep working.
  const effectiveOnMapClick = useCallback(
    (point: { lat: number; lng: number }) => {
      if (pinSelection) {
        pinSelection.onMoveEnd(point);
        return;
      }
      onMapClick?.(point);
    },
    [pinSelection, onMapClick],
  );

  // GPS recenter — minimal flow with timeout and graceful permission denial.
  // Forwards the resolved point to the same `searchBar.onPick` handler so
  // the parent has a single decision site for "the user wants the map to
  // go to this lat/lng" regardless of whether it came from search or GPS.
  const handleMyLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setGpsPending(true);
    setGpsError(null);
    const myLocationConfig: { onPick: (p: { lat: number; lng: number }) => void } | null =
      myLocation && typeof myLocation !== 'boolean' ? myLocation : null;
    const customPick = myLocationConfig?.onPick ?? null;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsPending(false);
        // Always build a fresh object literal so React's
        // reference-equality state check fires even when the device
        // returned the same lat/lng twice in a row — earlier the
        // second tap quietly no-op'd because the prior `userLocation`
        // state already matched. We also re-set userLocation
        // unconditionally so the "you are here" pin gets re-rendered
        // every tap (visually confirms the action succeeded even when
        // the camera doesn't actually have to move).
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        setUserLocation({ ...point });
        if (customPick) {
          customPick(point);
        } else {
          searchBar?.onPick?.(point);
        }
      },
      (err) => {
        setGpsPending(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('Location permission denied.');
        } else if (err.code === err.TIMEOUT) {
          setGpsError('Locating timed out. Try again.');
        } else {
          setGpsError('Could not determine your location.');
        }
        window.setTimeout(() => setGpsError(null), 4000);
      },
      // maximumAge: 0 forces a fresh GPS lookup on every tap so the
      // spinner shows + the parent's onPick fires reliably even when
      // the user is hammering the button. The 8 s timeout still keeps
      // the UI from blocking forever.
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    );
  }, [searchBar, myLocation]);

  // Fall back to whatever the merchant has selected in Settings → Map
  // provider. Call sites can still override by passing an explicit prop
  // (e.g. an admin preview that always shows OSM).
  const merchantProvider = useMerchantMapProvider();
  const effectiveProvider = provider ?? merchantProvider;

  // Auto-hide layer toggles whose category has no data on this map. Keeps the
  // panel relevant per-screen — e.g. the customer address preview won't show
  // a "Driver marker" toggle that does nothing. Traffic is only available
  // on Google Maps; OSM/Mapbox/HERE/Baidu render no traffic tiles, so we
  // hide the toggle on those providers instead of showing a no-op control.
  const present = useMemo<Record<LayerKey, boolean>>(
    () => ({
      pickup: markers.some((m) => m.type === 'pickup'),
      dropoffs: markers.some((m) => m.type === 'dropoff'),
      driver: markers.some((m) => m.type === 'driver'),
      route: routes.length > 0,
      traffic: effectiveProvider === 'google_maps',
      heatmap: !!heatmapPoints && heatmapPoints.length > 0,
    }),
    [markers, routes, effectiveProvider, heatmapPoints],
  );

  const layerOptions = useMemo(
    () => LAYER_DEFINITIONS.filter((l) => present[l.key]),
    [present],
  );

  // Filter markers by per-type visibility. Unknown types (warehouse,
  // branch, user-location, undefined) fall through to "always visible"
  // so a toggle for a type we don't know about never silently hides
  // them. The "you are here" GPS pin is appended at the end so it
  // always paints on top of pickup/dropoff/driver pins.
  const filteredMarkers = useMemo(
    () => {
      const base = markers.filter((m) => {
        if (m.type === 'pickup') return visibility.pickup;
        if (m.type === 'dropoff') return visibility.dropoffs;
        if (m.type === 'driver') return visibility.driver;
        if (m.type === 'route-step') return visibility.route;
        return true;
      });
      if (userLocation) {
        base.push({
          id: 'mapshell-user-location',
          lat: userLocation.lat,
          lng: userLocation.lng,
          type: 'user-location',
        });
      }
      return base;
    },
    [markers, visibility.pickup, visibility.dropoffs, visibility.driver, visibility.route, userLocation],
  );

  const filteredRoutes = useMemo(
    () => (visibility.route ? routes : []),
    [routes, visibility.route],
  );

  // Stable callback so child rows don't get a fresh handler every
  // render — the open layer panel's toggles and the outside-click
  // listener both keep working reliably across rapid re-renders.
  const toggleLayer = useCallback(
    (key: LayerKey) => setVisibility((prev) => ({ ...prev, [key]: !prev[key] })),
    [],
  );

  // While pin-selection is active, lock the map's center so the user's pan
  // isn't yanked back by parent-driven `center` updates.
  const effectiveCenter = pinSelection?.locked ?? center;

  // The pin draft address shown in the bottom bar — falls back to the
  // coordinate label so the user always sees *something*.
  const pinDraftLabel =
    pinSelection?.address?.trim() ||
    pinSelection?.coordinatesLabel ||
    (pinSelection?.locked ? formatCoordinate(pinSelection.locked) : '') ||
    'Move the map to pin a location';

  const showLayerPanel = layerToggle && layerOptions.length > 0;
  // Status-bar values are accepted via the `statusBar` prop but no
  // longer rendered (see the trailing comment near where the bar used
  // to mount). Keeping the prop avoids breaking every consumer.
  void statusBar;

  return (
    <div className={`relative h-full w-full overflow-hidden ${wrapperClassName ?? ''}`}>
      <MapContainer
        provider={effectiveProvider}
        // The pin bar runs along the bottom of the map in pin mode.
        hideFallbackNotice={!!pinSelection}
        center={effectiveCenter}
        zoom={effectiveZoom}
        markers={filteredMarkers}
        routes={filteredRoutes}
        polygons={polygons}
        heatmapPoints={visibility.heatmap ? heatmapPoints : undefined}
        tileTheme={mapStyle}
        fitBounds={fitBounds}
        recenterNonce={recenterNonce}
        className={className ?? 'h-full w-full'}
        style={style}
        interactive={interactive}
        onMarkerClick={onMarkerClick}
        onMapClick={effectiveOnMapClick}
        centerPin={pinSelection ? { type: pinSelection.type } : null}
        onMoveEnd={pinSelection ? pinSelection.onMoveEnd : undefined}
        showTraffic={visibility.traffic && effectiveProvider === 'google_maps'}
      />

      {/* Floating search-on-map chip — only rendered while the merchant
          is actively pinning a location. Outside of pin mode the search
          chip just covered the map without a clear job (the address
          autocomplete on the form already handles "search for an
          address"), so we hide it to keep the map chrome quiet. */}
      {searchBar && pinSelection && (
        <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-4">
          <MapSearchBar
            onPick={handleSearchPick}
            // The caller's own placeholder wins — `searchBar.placeholder` was
            // declared but never read, so a picker pinning neither a pickup
            // nor a dropoff had no way out of this wording.
            placeholder={searchBar.placeholder ?? `Search to drop the ${pinSelection.type === 'pickup' ? 'pickup' : 'dropoff'}…`}
            syncedValue={searchBar.syncedValue}
          />
        </div>
      )}

      {/* Top overlay: pin-mode banner + topLeftAction.
          Map layers used to live here; it now sits at the bottom of the
          right-edge camera stack so the zoom +/- chips read as the
          primary nav and the wider layer panel anchors below them. */}
      {(pinSelection || topLeftAction) && (
        <div
          className={`pointer-events-none absolute inset-x-0 z-10 flex flex-col gap-3 py-3 pl-3 ${
            showLayerPanel ? 'pr-[15rem]' : 'pr-16'
          } ${searchBar && pinSelection ? 'top-14' : 'top-0'}`}
        >
          <div className="flex items-start justify-between gap-3">
            {pinSelection && !pinSelection.hideTitleBanner ? (
              <div className="pointer-events-auto max-w-sm rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-xl backdrop-blur">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  {pinSelection.title ||
                    (pinSelection.type === 'pickup' ? 'Pinning pickup' : 'Pinning dropoff')}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  Move the map to your location, then confirm.
                </p>
              </div>
            ) : topLeftAction ? (
              <div className="pointer-events-auto">{topLeftAction}</div>
            ) : (
              <div />
            )}

            {/* Style switcher hidden — Standard is the only supported
                basemap (see STYLE_OPTIONS comment). The `styleSwitcher`
                prop is kept for forward compatibility, but with a single
                option the picker would be a no-op control taking up
                space alongside the layer panel. */}
            {styleSwitcher && interactive && !pinSelection && STYLE_OPTIONS.length > 1 && (
              <div ref={styleMenuWrapRef} className={`pointer-events-auto ml-auto relative ${styleMenuOpen ? 'z-30' : ''}`}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setStyleMenuOpen((prev) => !prev);
                    setPanelOpen(false);
                  }}
                  aria-label="Map style"
                  aria-expanded={styleMenuOpen}
                  title="Map style"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/70 bg-white/95 px-2.5 text-[11px] font-medium text-slate-700 shadow-lg backdrop-blur transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
                >
                  <span className={`h-2.5 w-2.5 rounded-full ring-1 ring-white/60 ${STYLE_OPTIONS.find((o) => o.value === mapStyle)?.preview ?? 'bg-slate-200'}`} />
                  {STYLE_OPTIONS.find((o) => o.value === mapStyle)?.label ?? 'Standard'}
                  <svg className="h-3 w-3 text-slate-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m19 9-7 7-7-7" />
                  </svg>
                </button>
                {styleMenuOpen && (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    className="absolute right-0 mt-1.5 flex flex-col gap-0.5 rounded-xl border border-white/70 bg-white/95 p-1 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 z-30 min-w-[120px]"
                  >
                    {STYLE_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMapStyle(option.value);
                          setStyleMenuOpen(false);
                        }}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] font-medium transition ${
                          mapStyle === option.value
                            ? 'bg-[#2548AB]/10 text-[#2548AB] dark:bg-[#2548AB]/30 dark:text-cyan-200'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className={`h-3 w-3 rounded-full ring-1 ring-white/60 ${option.preview}`} />
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      )}

      {/* Right-edge control stack — Map layers panel sits at the very
          top (wider than the camera chips so it naturally indents to
          the left while right-aligning with them), followed by zoom +,
          zoom -, optional fullscreen, and the "locate me" GPS chip.
          One vertical column anchored to the top right. */}
      {interactive && (cameraControls || myLocation || showLayerPanel) && (
        <div className="pointer-events-none absolute right-3 top-3 z-10 flex flex-col items-end gap-1.5">
          {gpsError && (
            <div className="pointer-events-auto rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg">
              {gpsError}
            </div>
          )}

          {showLayerPanel && (
            <div ref={layerPanelWrapRef} className={`pointer-events-auto w-[14rem] relative ${panelOpen ? 'z-30' : ''}`}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPanelOpen((prev) => !prev);
                  setStyleMenuOpen(false);
                }}
                aria-expanded={panelOpen}
                className="flex h-8 w-full items-center justify-between rounded-lg border border-white/70 bg-white/95 px-3 text-left shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"
              >
                <p className="text-[10px] font-medium text-gray-500 dark:text-slate-300">Map layers</p>
                <svg
                  className={`h-3.5 w-3.5 text-gray-500 dark:text-slate-300 transition-transform ${
                    panelOpen ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m19 9-7 7-7-7" />
                </svg>
              </button>

              {panelOpen && (
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  className="mt-1.5 w-full space-y-1 rounded-xl border border-white/70 bg-white/95 p-2 shadow-lg backdrop-blur z-30 dark:border-slate-700 dark:bg-slate-900/95"
                >
                  {layerOptions.map((layer) => (
                    <div
                      key={layer.key}
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLayer(layer.key);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          toggleLayer(layer.key);
                        }
                      }}
                      className={`flex min-h-[32px] w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition focus:outline-none ${
                        visibility[layer.key]
                          ? 'border-[#2548AB]/20 bg-[#2548AB]/5'
                          : 'border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {layer.colors.length === 1 ? (
                          <span className={`h-2 w-2 rounded-full ${layer.colors[0]}`} />
                        ) : (
                          <span className="inline-flex h-2 w-4 overflow-hidden rounded-full ring-1 ring-white/60">
                            {layer.colors.map((c, i) => (
                              <span key={i} className={`h-full flex-1 ${c}`} />
                            ))}
                          </span>
                        )}
                        <p className="text-[11px] font-medium text-gray-800 dark:text-slate-200">{layer.label}</p>
                      </div>
                      <ToggleSwitch
                        checked={visibility[layer.key]}
                        onChange={() => toggleLayer(layer.key)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {cameraControls && (
            <>
              <button
                type="button"
                onClick={handleZoomIn}
                aria-label="Zoom in"
                title="Zoom in"
                className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/80 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                aria-label="Zoom out"
                title="Zoom out"
                className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/80 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 12h-15" />
                </svg>
              </button>
              {onFullscreenToggle && !pinSelection && (
                <button
                  type="button"
                  onClick={onFullscreenToggle}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/80 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
                >
                  {isFullscreen ? (
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9 3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5 5.25 5.25" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                    </svg>
                  )}
                </button>
              )}
            </>
          )}
          {myLocation && (
            <button
              type="button"
              onClick={handleMyLocation}
              disabled={gpsPending}
              aria-label="Use my location"
              title="Use my location"
              className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/80 bg-white/95 text-[#2548AB] shadow-md backdrop-blur transition hover:bg-white disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/95 dark:text-cyan-400"
            >
              {gpsPending ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-[#2548AB]" aria-hidden="true" />
              ) : (
                // Crosshair "locate me" icon — outer circle + four cardinal
                // ticks + a filled centre dot. Mirrors the convention every
                // mainstream map app uses (Google Maps, Apple Maps, Waze).
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="3.5" />
                  <circle cx="12" cy="12" r="8" />
                  <path strokeLinecap="round" d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                  <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
                </svg>
              )}
            </button>
          )}
        </div>
      )}

      {/* Bottom overlay: pin action bar OR status bar */}
      {pinSelection && (
        <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col gap-2 rounded-xl border border-white/80 bg-white/95 px-4 py-3 shadow-xl backdrop-blur sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {pinSelection.locationLabel ?? (pinSelection.type === 'pickup' ? 'Pickup location' : 'Dropoff location')}
            </p>
            <p
              className="mt-0.5 truncate text-[13px] font-medium text-slate-900"
              title={pinDraftLabel}
            >
              {pinDraftLabel}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={pinSelection.onCancel}
              className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={pinSelection.onConfirm}
              disabled={pinSelection.hasDraft === false}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#2548AB] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pinSelection.loading && (
                <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
              )}
              Confirm location
            </button>
          </div>
        </div>
      )}

      {/* Bottom Stops/Distance/ETA/driver status bar was removed per
          merchant feedback — it duplicated information already shown
          in the wizard's footer + Route summary card and ate vertical
          space the merchant wanted for the map itself. The
          `statusBar` prop and types stay in place so callers don't
          need code changes; the values are simply ignored at render
          time. */}
    </div>
  );
};

export default MapShell;
export type { MapMarker, MapPolygon, MapRoute } from './MapContainer';
