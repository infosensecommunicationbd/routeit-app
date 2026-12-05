import React, { useMemo } from 'react';
import type { DriverVehicleType } from '../../services/drivers';
import { useGoogleMapsApiKey, useGoogleMapsAuthFailed } from '../../services/mapProviderStore';
import { isUsablePoint } from '../../utils/coordinates';
import LeafletMap from './maps/LeafletMap';
import GoogleMap from './maps/GoogleMap';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type MapProviderSlug = 'google_maps' | 'mapbox' | 'openstreetmap' | 'here_maps' | 'baidu_maps';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  type?: 'driver' | 'pickup' | 'dropoff' | 'warehouse' | 'branch' | 'route-step' | 'user-location';
  /** Direction of travel in degrees (0 = north, 90 = east). Driver markers only. */
  heading?: number;
  color?: string;
  avatar?: string;
  /** Driver markers only — picks the vehicle icon shape. */
  vehicleType?: DriverVehicleType | null;
  /** Driver markers only — colours the outer ring (online/busy/offline). */
  driverStatus?: string | null;
  /**
   * Driver markers only — wraps the pin in an animated pulsing halo so the
   * eye lands on the "primary" driver in a crowded map (the recommended one
   * in auto mode, the manually picked one in manual mode).
   */
  pulse?: boolean;
  /**
   * Driver markers only — renders the pin at reduced opacity. Used for
   * offline drivers in the Add new order wizard so they're still visible
   * but visually subordinate to live ones.
   */
  dimmed?: boolean;
  /** Optional caption pill rendered just above the pin head — e.g.
   *  "Pickup · Ice Age" / "Drop off · Yono Sara" / "Driver · Roman wwe".
   *  Lets the merchant tell the role + identity of each pin at a
   *  glance without hovering. */
  caption?: string | null;
  /** Branch / route-step markers — small numbered chip (e.g. "1", "2"). */
  badge?: string | null;
  /** Branch markers only — compact 32 × 40 footprint for dense panels. */
  size?: 'md' | 'sm';
  /**
   * When true, the user can drag the marker to a new lat/lng. The renderer
   * fires `onDragEnd` with the resulting coordinates so the parent can
   * reverse-geocode and update its source state. Only pickup / dropoff
   * markers are expected to opt in — driver pins represent live positions
   * and shouldn't be moveable from the dispatch UI.
   */
  draggable?: boolean;
  /** Fires once the user releases a dragged marker. */
  onDragEnd?: (point: { lat: number; lng: number }) => void;
  /**
   * Pulses a soft red dashed ring around the pin to call attention to a
   * problem with this stop (e.g. dropoff falls outside the merchant's
   * delivery zone). Visual only — doesn't block interaction.
   */
  warning?: boolean;
}

export interface MapPolygon {
  id: string;
  /** Outer ring + optional inner rings (holes), in lat/lng. */
  rings: Array<Array<{ lat: number; lng: number }>>;
  color?: string;
  fillOpacity?: number;
  weight?: number;
  dashed?: boolean;
}

export interface MapRoute {
  id: string;
  points: Array<{ lat: number; lng: number }>;
  /**
   * Solid stroke colour. When omitted (and no `gradient` is provided) the
   * renderer falls back to the cyan→green default gradient.
   */
  color?: string;
  /**
   * Render the route as a smooth two-stop gradient along its length.
   * Takes precedence over `color`. The line is drawn as ~40 short
   * interpolated segments so the gradient stays continuous at every zoom
   * level. Dashed routes ignore `gradient` and stay single-colour because
   * gradients on dotted strokes read as visual noise.
   */
  gradient?: { from: string; to: string };
  /**
   * Render as a dashed "walking" line — used for the short connector between
   * a snapped road end and the actual pin when the destination sits off the
   * road network (pin on a building, courtyard, etc.). Dashed routes skip the
   * white casing and use a thinner stroke so they read as "this part isn't
   * routed by car".
   */
  dashed?: boolean;
  /**
   * Deprecated. Every solid route is drawn with a white outline.
   * Kept on the type only so existing callers compile while we sweep them;
   * the value is ignored.
   */
  solid?: boolean;
  /**
   * Pixel stroke weight for the colored line. When set, the route is
   * drawn at this width with NO white casing — used by the layered
   * driver→warehouse / warehouse→customer pair so a thinner blue line
   * sits inside the wider gray underneath, producing a "gray halo"
   * around the active leg where the two overlap. When omitted the
   * renderer falls back to its default casing+stroke combo.
   */
  weight?: number;
  /**
   * Render small directional arrows along the line. The route's draw
   * direction (first → last point) becomes the arrow direction.
   * Implemented with Google's built-in `icons` repeat on the Google
   * renderer and as Leaflet divIcons placed at fractional positions
   * along the polyline on the Leaflet renderer.
   */
  arrows?: boolean;
}

export interface MapContainerProps {
  provider?: MapProviderSlug;
  /** Leave out the "showing OpenStreetMap" corner note. For hosts that keep
   *  their own bar along the bottom of the map, where it would overlap. */
  hideFallbackNotice?: boolean;
  center?: { lat: number; lng: number };
  zoom?: number;
  markers?: MapMarker[];
  routes?: MapRoute[];
  /** Filled polygons (e.g. delivery service-area boundaries). */
  polygons?: MapPolygon[];
  /** Heatmap data points (e.g. driver supply density). */
  heatmapPoints?: Array<{ lat: number; lng: number; weight?: number }>;
  /**
   * Tile theme for the basemap. Standard = OSM/Google roadmap (default),
   * Dark = Carto dark / Google dark style, Satellite = Esri imagery /
   * Google hybrid. Persisted by the merchant via the Map style switcher
   * in the MapShell chrome.
   */
  tileTheme?: 'standard' | 'dark' | 'satellite';
  className?: string;
  style?: React.CSSProperties;
  onMarkerClick?: (marker: MapMarker) => void;
  onMapClick?: (point: { lat: number; lng: number }) => void;
  interactive?: boolean;
  fitBounds?: Array<{ lat: number; lng: number }>;
  /** Bump this to force the renderer to re-apply the current `fitBounds`
   *  (re-frame) even when the points are unchanged — e.g. a "Navigate to
   *  pickup" button that should re-center the camera on every click. */
  recenterNonce?: number;
  /**
   * When set, renders a fixed marker at the visual center of the map. The pin
   * never moves on screen — the map slides underneath it. Use with
   * `onMoveEnd` to capture the lat/lng the user is pointing at.
   */
  centerPin?:
    | { type: 'pickup' | 'dropoff'; color?: string }
    | { type: 'branch'; avatar?: string | null; fallbackText?: string; badge?: string | null; size?: 'md' | 'sm' }
    | null;
  /** Fires whenever the map finishes panning or zooming. */
  onMoveEnd?: (center: { lat: number; lng: number }) => void;
  /**
   * Overlay Google's live traffic layer (green/yellow/red road tinting).
   * Off by default — useful for active-delivery monitoring and the driver
   * app, but on a route-preview map the green wash competes with the
   * route line for attention. Has no effect on the Leaflet renderer.
   */
  showTraffic?: boolean;
}

/**
 * Parity contract for every map renderer.
 *
 * Every map renderer must implement this interface. Behavior MUST be
 * identical across renderers — same pin positions, same route colors,
 * same callback firing conditions, same dark-mode flip. Run
 * `docs/MAP_PARITY_CHECK.md` as the manual verification checklist when
 * adding a new renderer (Mapbox, HERE, Baidu, …) or modifying an
 * existing one (Leaflet, Google Maps).
 *
 * The interface is the union of props both shipped renderers accept
 * today, expressed as the existing `MapContainerProps` minus the
 * `provider` discriminator (which `MapContainer` strips before
 * delegating). Treat any new prop added to `MapContainerProps` as
 * automatically part of the contract — every renderer must honour it
 * or document the divergence in its top-of-file "Provider-specific
 * notes" block.
 */
export type MapRenderer = Omit<MapContainerProps, 'provider'>;

/* ------------------------------------------------------------------ */
/*  Fallback to the keyless renderer                                   */
/* ------------------------------------------------------------------ */

const PROVIDER_NAMES: Record<MapProviderSlug, string> = {
  google_maps: 'Google Maps',
  mapbox: 'Mapbox',
  openstreetmap: 'OpenStreetMap',
  here_maps: 'HERE Maps',
  baidu_maps: 'Baidu Maps',
};

/**
 * Providers the merchant can select but that have no renderer yet. These used
 * to paint a dark "Provider integration coming soon" card — which turned EVERY
 * map in the app (dispatch, driver navigation, tracking) into a dead grey box
 * for that tenant, with no way for the user to tell why or recover. Falling
 * back to keyless OpenStreetMap keeps every surface usable; the notice below
 * keeps the substitution visible rather than silent.
 */
const UNSUPPORTED_PROVIDERS: ReadonlySet<MapProviderSlug> = new Set<MapProviderSlug>([
  'mapbox',
  'here_maps',
  'baidu_maps',
]);

type FallbackReason = 'unsupported' | 'auth_failed' | 'not_set_up';

const FALLBACK_REASON_TEXT: Record<FallbackReason, string> = {
  unsupported: "isn't available yet",
  auth_failed: "couldn't be loaded",
  // Google Maps is selected but no key reaches this page. The map used to be
  // replaced by an error card naming a build setting — shown to customers and
  // drivers who can do nothing about it. A working map with a quiet note is
  // the same treatment a rejected key already gets.
  not_set_up: "isn't set up yet",
};

/** Unobtrusive corner note explaining why the map on screen isn't the selected
 *  provider. Sits bottom-left, clear of Leaflet's zoom control (top-left) and
 *  attribution (bottom-right). */
const FallbackNotice: React.FC<{ provider: MapProviderSlug; reason: FallbackReason }> = ({ provider, reason }) => (
  <p
    className="pointer-events-none absolute bottom-2 left-2 z-[500] max-w-[85%] rounded-md bg-white/90 px-2 py-1 text-[10px] font-medium text-gray-600 shadow-sm dark:bg-slate-900/90 dark:text-slate-300"
    role="status"
  >
    {`${PROVIDER_NAMES[provider]} ${FALLBACK_REASON_TEXT[reason]} — showing OpenStreetMap`}
  </p>
);

/* ------------------------------------------------------------------ */
/*  Coordinate sanitation                                              */
/* ------------------------------------------------------------------ */

/**
 * Drop everything that can't be placed on a map before it reaches a renderer.
 *
 * This is the one gate every map in the app passes through, so it's the one
 * place worth spending the check: a `0, 0` marker (Null Island, open water in
 * the Gulf of Guinea) is what a failed geocode or an uninitialised column
 * leaves behind, and both renderers will faithfully plot it, fit the camera to
 * it, and hand the user a plain blue pane. Filtering here makes such an order
 * behave exactly like one with no coordinates at all — the empty/no-location
 * path every surface already handles — instead of pointing at the ocean.
 *
 * Deliberately NOT done per call-site: the repo rule is one map language
 * across every surface, and a guard scattered over dozens of views drifts.
 */
/** Return `original` whenever nothing was dropped. The renderers key their
 *  imperative marker/route effects on prop identity, so handing back a fresh
 *  array on every render would make each one tear down and rebuild its layers
 *  for no reason. */
function keepIdentity<T>(original: readonly T[], filtered: T[]): T[] {
  return filtered.length === original.length ? (original as T[]) : filtered;
}

function usableMarkers(markers?: MapMarker[]): MapMarker[] | undefined {
  if (!markers) return markers;
  return keepIdentity(markers, markers.filter((m) => isUsablePoint(m)));
}

function usableRoutes(routes?: MapRoute[]): MapRoute[] | undefined {
  if (!routes) return routes;
  const cleaned = routes
    .map((r) => {
      const points = keepIdentity(r.points, r.points.filter((p) => isUsablePoint(p)));
      return points === r.points ? r : { ...r, points };
    })
    // A leg that lost a waypoint isn't a shorter route, it's a different one —
    // and a single remaining point can't be drawn at all, so drop the line and
    // let the surface read as "no route yet".
    .filter((r) => r.points.length >= 2);
  return cleaned.length === routes.length && cleaned.every((r, i) => r === routes[i])
    ? routes
    : cleaned;
}

function usablePolygons(polygons?: MapPolygon[]): MapPolygon[] | undefined {
  if (!polygons) return polygons;
  const cleaned = polygons
    .map((poly) => {
      const rings = poly.rings
        .map((ring) => keepIdentity(ring, ring.filter((p) => isUsablePoint(p))))
        // Fewer than three vertices is no longer an area.
        .filter((ring) => ring.length >= 3);
      return rings.length === poly.rings.length && rings.every((r, i) => r === poly.rings[i])
        ? poly
        : { ...poly, rings };
    })
    .filter((poly) => poly.rings.length > 0);
  return cleaned.length === polygons.length && cleaned.every((p, i) => p === polygons[i])
    ? polygons
    : cleaned;
}

function usableHeatmap(points?: MapContainerProps['heatmapPoints']): MapContainerProps['heatmapPoints'] {
  if (!points) return points;
  return keepIdentity(points, points.filter((p) => isUsablePoint(p)));
}

function usableFitBounds(points?: MapContainerProps['fitBounds']): MapContainerProps['fitBounds'] {
  if (!points) return points;
  const usable = keepIdentity(points, points.filter((p) => isUsablePoint(p)));
  // One bogus point in the fit set drags the camera across an ocean, so an
  // empty set is better than a poisoned one — the renderer then keeps the
  // center/zoom it was given.
  return usable.length > 0 ? usable : undefined;
}

/* ------------------------------------------------------------------ */
/*  Main MapContainer — routes to the correct renderer                 */
/* ------------------------------------------------------------------ */

const MapContainer: React.FC<MapContainerProps> = (props) => {
  const { provider = 'openstreetmap', hideFallbackNotice = false, ...raw } = props;
  const googleAuthFailed = useGoogleMapsAuthFailed();
  // Resolved key (admin preview → platform → build-time). The hook re-renders
  // when the platform key arrives, so a first visit that starts on the
  // fallback switches to Google by itself once the key is known.
  const googleMapsKey = useGoogleMapsApiKey();

  // Sanitize here, once, so every renderer sees the same already-plottable
  // geometry and no surface can forget the check.
  const markers = useMemo(() => usableMarkers(raw.markers), [raw.markers]);
  const routes = useMemo(() => usableRoutes(raw.routes), [raw.routes]);
  const polygons = useMemo(() => usablePolygons(raw.polygons), [raw.polygons]);
  const heatmapPoints = useMemo(() => usableHeatmap(raw.heatmapPoints), [raw.heatmapPoints]);
  const fitBounds = useMemo(() => usableFitBounds(raw.fitBounds), [raw.fitBounds]);
  // Undefined, not 0,0 — the renderers then fall back to their own default view.
  const center = raw.center && !isUsablePoint(raw.center) ? undefined : raw.center;
  const rest: MapRenderer = { ...raw, center, markers, routes, polygons, heatmapPoints, fitBounds };

  // Every substitution is decided HERE, not per call-site, so the whole app
  // switches together — the repo rule is that one provider language holds
  // across all surfaces.
  const fallbackReason: FallbackReason | null = UNSUPPORTED_PROVIDERS.has(provider)
    ? 'unsupported'
    : provider === 'google_maps' && googleAuthFailed
      ? 'auth_failed'
      : provider === 'google_maps' && !googleMapsKey
        ? 'not_set_up'
        : null;

  if (fallbackReason) {
    // The wrapper takes the caller's box so the map keeps its layout, and
    // gives the notice a positioned ancestor to anchor to.
    return (
      <div className={`relative overflow-hidden ${rest.className || ''}`} style={rest.style}>
        <LeafletMap {...rest} className="h-full w-full" style={undefined} />
        {!hideFallbackNotice && <FallbackNotice provider={provider} reason={fallbackReason} />}
      </div>
    );
  }

  switch (provider) {
    case 'google_maps':
      return <GoogleMap {...rest} />;
    case 'openstreetmap':
    default:
      return <LeafletMap {...rest} />;
  }
};

export default MapContainer;
