/**
 * Routing service — turns a sequence of waypoints into a road-snapped polyline,
 * road distance, and estimated duration.
 *
 * Source resolution (in order):
 *  1. Google Directions Service — when the Google Maps SDK is already
 *     loaded for the basemap, we route through it first. It uses the
 *     merchant's existing API key, has no rate-limit concerns at typical
 *     dispatcher volumes, and matches the polylines Google Maps draws
 *     natively. This is what we expect to succeed for the vast majority
 *     of routes.
 *  2. OSRM (`VITE_OSRM_BASE_URL`, or the public demo) — used when Google
 *     hasn't loaded yet (initial paint), errors out (NOT_FOUND, etc.),
 *     or the merchant is on a non-Google basemap (OSM, Mapbox, etc.).
 *  3. Distance-only haversine fallback — only used if both upstreams
 *     fail. The result is flagged `degraded: true` and intentionally
 *     carries no drawable polyline so maps never show a straight route.
 *
 * Resilience around OSRM:
 *  • 8 s request timeout — abort and fall back rather than block the UI.
 *  • One retry on 429 (rate limited) after a 1 s backoff.
 *
 * Callers should treat `RouteResult.degraded` as a hint, not an error.
 */

import { IMPLAUSIBLE_ROUTE_KM } from '../utils/formatRouteSummary';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface RouteLeg {
  /** Road-snapped polyline for this single leg (waypoint i → waypoint i+1). */
  geometry: Coordinates[];
  distanceKm: number;
  durationMin: number;
  /** True when `durationMin` already reflects live predictive traffic
   *  (Google `duration_in_traffic`). Consumers must NOT re-apply the
   *  synthetic time-of-day curve on top of it — pass this to
   *  `etaMinutesFor()` so the ETA is never double-counted. */
  trafficAware?: boolean;
}

export interface RouteResult {
  /** Continuous road-following polyline through every waypoint. Empty when
   *  degraded so consumers do not render a misleading straight segment. */
  geometry: Coordinates[];
  distanceKm: number;
  durationMin: number;
  /** Per-leg geometry — one entry per `waypoints[i] → waypoints[i+1]`
   *  pair, in input order. Lets callers colour each hop differently
   *  (e.g. first leg active, subsequent legs muted) without having to
   *  reconstruct the leg breakdown from the merged polyline. Empty
   *  on the haversine fallback. */
  legs?: RouteLeg[];
  /** True when distance/duration came from fallback math rather than a
   *  road-snapped result. Degraded results have no drawable geometry. */
  degraded?: boolean;
  /** True when `durationMin` (and each leg's) already reflects live
   *  predictive traffic from Google Directions (`duration_in_traffic`).
   *  When false/absent the duration is free-flow and consumers fold in
   *  the synthetic time-of-day curve via `etaMinutesFor()` for the
   *  surfaced ETA. OSRM and the haversine fallback are never
   *  traffic-aware (OSRM has no live-traffic source). */
  trafficAware?: boolean;
}

// Local Vite env shim — keeps the file standalone-typecheck clean without
// depending on `vite/client` ambient types being present at build time.
interface RoutingImportMetaEnv {
  readonly VITE_OSRM_BASE_URL?: string;
}
interface RoutingImportMeta {
  readonly env?: RoutingImportMetaEnv;
}

const DEFAULT_OSRM_BASE = 'https://router.project-osrm.org';
const OSRM_BASE: string =
  ((import.meta as unknown as RoutingImportMeta).env?.VITE_OSRM_BASE_URL)?.replace(/\/+$/, '') ||
  DEFAULT_OSRM_BASE;

const REQUEST_TIMEOUT_MS = 8000;
const RATE_LIMIT_BACKOFF_MS = 1000;

const buildCoordsParam = (waypoints: Coordinates[]): string =>
  waypoints.map((w) => `${w.lng.toFixed(6)},${w.lat.toFixed(6)}`).join(';');

// Legacy cache key — waypoint-coordinate string. Used by the non-order
// callers (PinPickerModal preview, Add-Order wizard, anything calling
// fetchRoute() without a cacheKey override). Keeping the shape lets us
// extend the cache with the new `order:<id>:<status>` keys below without
// breaking any existing call site.
const cacheKey = (waypoints: Coordinates[]): string => buildCoordsParam(waypoints);

/**
 * TTL (ms) for cache entries belonging to orders in a terminal status
 * (`delivered` / `cancelled` / `failed`). The legs aren't going to
 * change again — but the dispatcher might still page through ended
 * orders for the next 10 minutes while reviewing the day, and we want
 * the cached polyline to keep the map fast for that window without
 * holding it forever and bloating the in-memory cache.
 *
 * In-flight orders cache indefinitely (TTL = Infinity) — we invalidate
 * those via status transitions / the deviation watchdog instead.
 */
export const TERMINAL_CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * TTL (ms) for live-traffic results (Google `duration_in_traffic`). Unlike
 * free-flow/OSRM durations — which carry no time-sensitive component and can
 * cache indefinitely — a traffic-aware duration is a snapshot of congestion
 * at the moment it was fetched. Capping its cache lifetime at 5 minutes means
 * the ETA re-reflects current traffic on the next read after it expires,
 * instead of freezing at first-fetch time. Still far cheaper than the
 * per-GPS-tick refetch the order-scoped cache was built to avoid (~12
 * refetches/hour/leg vs ~1200).
 */
export const TRAFFIC_CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheEntry {
  result: RouteResult;
  /** Absolute timestamp (ms) after which this entry is stale. Infinity
   *  for in-flight orders that we invalidate by status change instead. */
  expiresAt: number;
}

/**
 * Wrap a longitude value into the canonical [-180, 180] range. The map
 * basemap is happy to render markers at any wrapped longitude (Google
 * silently normalises for tile lookups), but downstream routing
 * services reject anything outside the standard range with
 * INVALID_REQUEST / ZERO_RESULTS — that's how we kept getting the
 * straight-line fallback drawn between pins that the user could see
 * just fine on the map. Defensive normalisation lets the same coords
 * flow into Directions / OSRM without round-tripping through bad
 * input. Latitude is left alone (legitimate values are already in
 * [-90, 90]; anything outside that is a real bug worth surfacing).
 */
const wrapLng = (lng: number): number => {
  if (!Number.isFinite(lng)) return lng;
  let n = lng;
  while (n > 180) n -= 360;
  while (n < -180) n += 360;
  return n;
};

const normaliseWaypoints = (waypoints: Coordinates[]): Coordinates[] =>
  waypoints.map((w) => ({ lat: w.lat, lng: wrapLng(w.lng) }));

// Cache shape supports both key formats:
//   • Legacy waypoint-string keys (`"-74.006,40.7128;-73.99,40.74"`) for
//     non-order callers (PinPickerModal preview, etc.) — unchanged.
//   • Order-scoped keys (`"order:<id>:<status>"`) for the dispatch view's
//     driver-position poller, so a route is computed once per status
//     transition instead of once per 3-second GPS tick. The status
//     component of the key is what flips on `assigned` → `picked_up`
//     and naturally invalidates the previous leg's entry without us
//     having to clear it manually.
const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<RouteResult>>();

/**
 * Build the order-scoped cache key. Exposed so callers (the
 * `useOrderRoute` hook) can keep their key derivation in sync with the
 * service layer without duplicating the format string.
 */
export const orderRouteCacheKey = (orderId: string, status: string): string =>
  `order:${orderId}:${status}`;

/**
 * Invalidate every cache entry tied to an order id — regardless of
 * which status the entry was filed under. Used by:
 *   • the deviation watchdog in `useOrderRoute` when the driver
 *     wanders >500 m off the cached polyline for >60 s (forces a
 *     refresh with the driver's actual current position as the start),
 *   • any future code path that knows a route is wrong (manual
 *     reassign mid-flight, address correction on an in-flight order).
 *
 * Walks the cache rather than tracking a per-order index because the
 * cache is small (~one entry per active leg) and the call is rare —
 * the watchdog only fires on real off-route incidents, not on every
 * render.
 */
export function invalidateOrderRoute(orderId: string): void {
  const prefix = `order:${orderId}:`;
  for (const key of Array.from(cache.keys())) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
  for (const key of Array.from(inflight.keys())) {
    if (key.startsWith(prefix)) inflight.delete(key);
  }
}

/**
 * Re-file an existing cache entry under a fresh TTL — used when an
 * order transitions into a terminal status. We don't want to re-fetch
 * the leg (the route can't change again) but we do want the cached
 * polyline to age out after the standard `TERMINAL_CACHE_TTL_MS`
 * window so the in-memory map doesn't grow unbounded across the
 * dispatcher's session. No-op when the key doesn't already have an
 * entry — terminal-state recomputes shouldn't make the first call.
 */
export function refreshOrderRouteTtl(key: string, ttlMs: number = TERMINAL_CACHE_TTL_MS): void {
  const entry = cache.get(key);
  if (!entry) return;
  cache.set(key, { result: entry.result, expiresAt: Date.now() + ttlMs });
}

// ----- OSRM v5 response shape (subset we read) -------------------------------
// https://project-osrm.org/docs/v5.24.0/api/#route-service

interface OsrmGeoJsonLineString {
  type: 'LineString';
  coordinates: Array<[number, number]>; // [lng, lat] pairs per GeoJSON spec
}

interface OsrmRoute {
  geometry: OsrmGeoJsonLineString;
  distance: number; // meters
  duration: number; // seconds
}

interface OsrmRouteResponse {
  code: string;
  routes?: OsrmRoute[];
}

/** Marker we throw internally so the retry path can distinguish 429s
 *  from generic failures without parsing error strings. */
class OsrmRateLimitError extends Error {}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * One shot at OSRM with an external AbortSignal. Used by the retrying
 * caller below; throws OsrmRateLimitError on 429 so the caller can decide
 * whether to retry once.
 */
async function fetchOsrmOnce(waypoints: Coordinates[], signal: AbortSignal): Promise<RouteResult> {
  const coords = buildCoordsParam(normaliseWaypoints(waypoints));
  const url = `${OSRM_BASE}/route/v1/driving/${coords}?overview=full&geometries=geojson&alternatives=false`;
  const response = await fetch(url, { signal });
  if (response.status === 429) {
    throw new OsrmRateLimitError('OSRM rate limited (429)');
  }
  if (!response.ok) {
    throw new Error(`OSRM request failed: ${response.status}`);
  }
  const data = (await response.json()) as OsrmRouteResponse;
  if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
    throw new Error(`OSRM returned no route (code=${data.code})`);
  }
  const route = data.routes[0];
  const geometry: Coordinates[] = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  return {
    geometry,
    distanceKm: route.distance / 1000,
    durationMin: route.duration / 60,
  };
}

/**
 * Wraps fetchOsrmOnce with: an 8 s timeout (whichever signal aborts first
 * wins), and one retry-after-1s on 429. Other errors propagate so the
 * outer fetchRoute() can fall back to distance-only totals.
 */
async function fetchOsrmWithRetry(
  waypoints: Coordinates[],
  externalSignal?: AbortSignal,
): Promise<RouteResult> {
  const attempt = async (): Promise<RouteResult> => {
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), REQUEST_TIMEOUT_MS);
    const onExternalAbort = () => timeoutController.abort();
    if (externalSignal) {
      if (externalSignal.aborted) timeoutController.abort();
      else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
    try {
      return await fetchOsrmOnce(waypoints, timeoutController.signal);
    } finally {
      clearTimeout(timeoutId);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    }
  };

  try {
    return await attempt();
  } catch (err) {
    if (err instanceof OsrmRateLimitError) {
      await sleep(RATE_LIMIT_BACKOFF_MS);
      return attempt();
    }
    throw err;
  }
}

/**
 * Shared straight-line → ETA estimate, used by EVERY surface that has to
 * show a duration before (or without) a road-snapped result: this file's
 * degraded fallback, useRoute / useOrderRouteEta loading fallbacks, and
 * the driver home card. One constant set so the same order can never
 * show two different fallback ETAs on two screens — the previous drift
 * had 40 km/h here, ~14.3 km/h in the map hooks, and 28 km/h on the
 * driver home card for the same conceptual number.
 *
 * ~4.2 min/km ≈ 14.3 km/h — a conservative urban door-to-door average
 * (includes stops, lights, parking), deliberately pessimistic for the
 * same underpromise/overdeliver reason as `applyTrafficFactor`.
 */
export const FALLBACK_ETA_MIN_PER_KM = 4.2;
/** Floor so very short legs still show a sensible ETA instead of "1 min". */
export const FALLBACK_ETA_FLOOR_MIN = 5;

export function estimateFallbackEtaMin(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  return Math.max(FALLBACK_ETA_FLOOR_MIN, Math.round(distanceKm * FALLBACK_ETA_MIN_PER_KM));
}

/**
 * Distance-only fallback when routing is unreachable. We keep total
 * Haversine distance and a coarse duration so summary chips stay useful,
 * but we return no geometry. A fallback line that joins pins directly is
 * visually indistinguishable from a bad route and should never be drawn.
 */
function distanceOnlyFallback(waypoints: Coordinates[]): RouteResult {
  const distanceKm = haversineTotalKm(waypoints);
  // Past the road-route cap the haversine total is almost certainly a
  // geocode error — return an empty, zeroed degraded result so no
  // surface shows the bogus intercontinental distance.
  if (distanceKm > IMPLAUSIBLE_ROUTE_KM) {
    return { geometry: [], legs: [], distanceKm: 0, durationMin: 0, degraded: true };
  }
  return {
    geometry: [],
    legs: [],
    distanceKm,
    durationMin: estimateFallbackEtaMin(distanceKm),
    degraded: true,
  };
}

// ----- Google Directions response shape (subset we read) ---------------------
// https://developers.google.com/maps/documentation/javascript/reference/directions
//
// We deliberately keep these interfaces narrow: only the fields this file
// actually reads. The JS SDK ships its own ambient types (`google.maps.*`)
// but they aren't installed here and the runtime shapes vary slightly across
// SDK versions (esp. step.polyline, step.path), so we re-declare the
// minimum surface area and probe defensively.

/** Google's `LatLng` object — `lat`/`lng` are functions on the SDK class but
 *  `LatLngLiteral` exposes them as numbers. We accept both shapes. */
interface GoogleLatLngLike {
  lat: number | (() => number);
  lng: number | (() => number);
}

/** Encoded polyline payload — JS SDK is inconsistent: some versions emit
 *  `step.polyline` as a plain encoded string, others as `{ points: string }`. */
type GooglePolylineLike = string | { points?: string } | null | undefined;

interface GoogleDirectionsStep {
  polyline?: GooglePolylineLike;
  encoded_lat_lngs?: string;
  path?: GoogleLatLngLike[];
}

interface GoogleDirectionsLeg {
  steps?: GoogleDirectionsStep[];
  distance?: { value?: number; text?: string };
  duration?: { value?: number; text?: string };
  /** Predictive traffic-aware duration. Only populated when the request
   *  set `drivingOptions.departureTime`; `value` is seconds including
   *  typical congestion for that departure time. */
  duration_in_traffic?: { value?: number; text?: string };
}

interface GoogleDirectionsRoute {
  legs?: GoogleDirectionsLeg[];
  overview_polyline?: GooglePolylineLike;
  overview_path?: GoogleLatLngLike[];
}

interface GoogleDirectionsResult {
  routes?: GoogleDirectionsRoute[];
}

// Minimal Google Maps SDK surface we touch at runtime. Constructed objects
// (LatLng, DirectionsService) are only invoked through the real SDK, so we
// type the constructors loosely.

interface GoogleLatLngCtor {
  new (lat: number, lng: number): GoogleLatLngLike;
}

interface GoogleDirectionsServiceInstance {
  route(
    request: {
      origin: GoogleLatLngLike;
      destination: GoogleLatLngLike;
      waypoints?: Array<{ location: GoogleLatLngLike; stopover: boolean }>;
      optimizeWaypoints?: boolean;
      travelMode: unknown;
      /** Setting `departureTime` is what makes Directions return the
       *  traffic-aware `duration_in_traffic` on each leg. `trafficModel`
       *  defaults to best-guess when omitted. */
      drivingOptions?: { departureTime: Date; trafficModel?: unknown };
    },
    callback: (result: GoogleDirectionsResult | null, status: string) => void,
  ): void;
}

interface GoogleDirectionsServiceCtor {
  new (): GoogleDirectionsServiceInstance;
}

interface GoogleMapsNamespace {
  DirectionsService?: GoogleDirectionsServiceCtor;
  LatLng: GoogleLatLngCtor;
  TravelMode: { DRIVING: unknown };
  geometry?: {
    encoding?: {
      decodePath?: (encoded: string) => GoogleLatLngLike[];
    };
  };
}

interface GoogleNamespace {
  maps?: GoogleMapsNamespace;
}

interface WindowWithGoogle {
  google?: GoogleNamespace;
}

// ----- Google SDK availability, failure memory and request throttle ----------
// Routing is imported by `services/settings`, which `mapProviderStore` imports
// in turn, so the store and loader are pulled in lazily (dynamic import) to
// avoid an import cycle and to keep non-Google stores from ever touching them.

/** How long a route request waits for the SDK to finish loading before it
 *  gives up on Google for THAT request (and uses the fallback). A slow load is
 *  not a failure, so it is not remembered. */
export const GOOGLE_SDK_WAIT_MS = 6000;
/** Most Directions requests a page may have in flight at once. A list of 25
 *  orders would otherwise fire dozens at the same instant and trip Google's
 *  per-second quota (and cost the same either way). */
export const GOOGLE_MAX_CONCURRENT_ROUTES = 4;
/** Directions statuses that mean "this key cannot use Directions at all"
 *  (API not enabled, key restricted, quota gone). Retrying per row would only
 *  repeat the refusal, so these switch Google routing off for the session. */
const GOOGLE_KEY_LEVEL_STATUSES = new Set([
  'REQUEST_DENIED',
  'OVER_QUERY_LIMIT',
  'OVER_DAILY_LIMIT',
]);

class GoogleKeyLevelError extends Error {}

// Remembered for the page session only (not persisted): fixing the key and
// reloading brings Google routing back.
let googleRoutingFailed = false;
let sdkLoadPromise: Promise<boolean> | null = null;

const hasDirections = (): boolean =>
  typeof window !== 'undefined' &&
  !!(window as unknown as WindowWithGoogle).google?.maps?.DirectionsService;

/** Whether Google routing was switched off this session (see above). */
export const isGoogleRoutingDisabled = (): boolean => googleRoutingFailed;

/** Test hook: forget the session failure and any cached SDK-load attempt. */
export function resetGoogleRoutingState(): void {
  googleRoutingFailed = false;
  sdkLoadPromise = null;
  googleActive = 0;
  googleQueue.length = 0;
}

/**
 * Make the Google SDK available for routing, loading it through the app's one
 * shared loader when (and only when) the store is on Google Maps, a key exists
 * and Google has not failed this session. Resolves true when Directions can be
 * used now. Never rejects.
 */
async function ensureGoogleSdk(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (googleRoutingFailed) return false;
  const store = await import('./mapProviderStore');
  if (store.isGoogleMapsAuthFailed()) return false;
  if (hasDirections()) return true;
  // OpenStreetMap (or any other provider): never inject a Google script.
  if (store.getMerchantMapProvider() !== 'google_maps') return false;
  const apiKey = store.getGoogleMapsApiKey();
  if (!apiKey) return false;

  if (!sdkLoadPromise) {
    sdkLoadPromise = (async () => {
      try {
        const { loadGoogleMaps } = await import('../components/common/maps/googleMapsLoader');
        const maps = await loadGoogleMaps(apiKey);
        // With `loading=async` the routes classes come from importLibrary.
        if (!maps?.DirectionsService && typeof maps?.importLibrary === 'function') {
          await maps.importLibrary('routes');
        }
        return hasDirections();
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('[routing] Google Maps SDK could not load, using fallback routing:', err);
        googleRoutingFailed = true;
        return false;
      }
    })();
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), GOOGLE_SDK_WAIT_MS);
  });
  try {
    return await Promise.race([sdkLoadPromise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// Simple FIFO gate so only a few Directions requests run at once.
let googleActive = 0;
const googleQueue: Array<() => void> = [];

function acquireGoogleSlot(signal?: AbortSignal): Promise<() => void> {
  return new Promise((resolve, reject) => {
    const release = () => {
      googleActive -= 1;
      const next = googleQueue.shift();
      if (next) next();
    };
    const start = () => {
      googleActive += 1;
      resolve(release);
    };
    if (googleActive < GOOGLE_MAX_CONCURRENT_ROUTES) {
      start();
      return;
    }
    const waiter = () => {
      if (signal?.aborted) {
        // Skip a cancelled waiter without spending a slot or a billed request.
        const next = googleQueue.shift();
        reject(new DOMException('Aborted', 'AbortError'));
        if (next) next();
        return;
      }
      start();
    };
    googleQueue.push(waiter);
  });
}

/**
 * Resolve a route through Google Directions Service. Returns null when
 * the SDK isn't loaded yet so the caller can fall through to OSRM.
 * Throws on AbortSignal so callers can distinguish "cancelled" from
 * "service unavailable". All other Directions errors (ZERO_RESULTS,
 * NOT_FOUND, REQUEST_DENIED, etc.) bubble as rejections — the caller
 * decides whether to retry through OSRM or fall back to distance-only totals.
 */
async function fetchGoogleRoute(
  waypoints: Coordinates[],
  externalSignal?: AbortSignal,
  withTraffic: boolean = true,
): Promise<RouteResult | null> {
  if (typeof window === 'undefined') return null;
  // Load the SDK on demand (Google stores only) and honour the session
  // failure memory, so list pages without a map still get Google routes.
  if (!(await ensureGoogleSdk())) return null;
  const gmaps = (window as unknown as WindowWithGoogle)?.google?.maps;
  if (!gmaps?.DirectionsService) return null;

  if (externalSignal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  const releaseSlot = await acquireGoogleSlot(externalSignal);
  // The session may have been switched off while this request queued.
  if (googleRoutingFailed) {
    releaseSlot();
    return null;
  }

  // Wrap any out-of-range longitudes so Directions accepts them.
  // Without this, pins that the user could see fine on the basemap
  // (Google auto-wraps for tile lookups) silently rejected at the
  // Directions API and fell through to the haversine fallback.
  const wp = normaliseWaypoints(waypoints);
  const service = new gmaps.DirectionsService();
  const origin = new gmaps.LatLng(wp[0].lat, wp[0].lng);
  const destination = new gmaps.LatLng(
    wp[wp.length - 1].lat,
    wp[wp.length - 1].lng,
  );
  const middle = wp.slice(1, -1).map((w) => ({
    location: new gmaps.LatLng(w.lat, w.lng),
    stopover: true,
  }));

  return new Promise<RouteResult>((resolve, reject) => {
    let aborted = false;
    const onAbort = () => {
      aborted = true;
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (externalSignal) externalSignal.addEventListener('abort', onAbort, { once: true });

    service.route(
      {
        origin,
        destination,
        waypoints: middle,
        // optimizeWaypoints stays false — the wizard already runs its
        // own priority-aware optimiser; letting Google reorder would
        // override the merchant's intent (e.g. high-priority stop
        // first).
        optimizeWaypoints: false,
        travelMode: gmaps.TravelMode.DRIVING,
        // Ask for live predictive traffic. Setting departureTime to "now"
        // makes Directions return `duration_in_traffic` per leg (real
        // current congestion, best-guess model). Omitted on the free-flow
        // retry so a key that rejects drivingOptions still gets a route.
        ...(withTraffic ? { drivingOptions: { departureTime: new Date() } } : {}),
      },
      (result, status) => {
        releaseSlot();
        if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
        if (aborted) return;
        if (GOOGLE_KEY_LEVEL_STATUSES.has(status)) {
          // The key itself cannot use Directions — stop asking this session.
          googleRoutingFailed = true;
          reject(new GoogleKeyLevelError(`Google Directions refused the key (status=${status})`));
          return;
        }
        if (status !== 'OK' || !result?.routes?.length) {
          reject(new Error(`Google Directions returned status=${status}`));
          return;
        }
        const route = result.routes[0];
        const toCoord = (p: GoogleLatLngLike): Coordinates => ({
          lat: typeof p.lat === 'function' ? p.lat() : p.lat,
          lng: typeof p.lng === 'function' ? p.lng() : p.lng,
        });
        // Decode an encoded polyline string via the geometry library
        // we already load with the SDK. Returns empty if unavailable
        // or input is bad.
        const decodePolyline = (encoded: string | undefined | null): Coordinates[] => {
          if (!encoded) return [];
          const enc = gmaps.geometry?.encoding;
          if (!enc?.decodePath) return [];
          try {
            const decoded: GoogleLatLngLike[] = enc.decodePath(encoded);
            return decoded.map(toCoord);
          } catch {
            return [];
          }
        };
        // Resolve a single coordinate sequence for a step. Prefer the
        // step's own polyline (encoded string is the wire format Google
        // Maps draws from natively), fall back to the decoded `path`
        // array, then to nothing. That ordering matters: in some SDK
        // versions `step.path` is sparse / not populated for every
        // step even though `step.polyline.points` always is.
        // The JS SDK is inconsistent across versions: some emit
        // `step.polyline` as a plain encoded string, others as
        // `{ points: string }`. Accept either shape so the encoded
        // path is the preferred source of truth and we don't silently
        // fall through to the (sometimes-sparse) `step.path` array.
        const encodedFromPolyline = (poly: GooglePolylineLike): string | null => {
          if (typeof poly === 'string') return poly;
          if (poly && typeof poly.points === 'string') return poly.points;
          return null;
        };
        const stepGeometryFor = (step: GoogleDirectionsStep | undefined): Coordinates[] => {
          const encoded = encodedFromPolyline(step?.polyline) ?? step?.encoded_lat_lngs ?? null;
          const decoded = decodePolyline(encoded);
          if (decoded.length >= 2) return decoded;
          const path: GoogleLatLngLike[] = step?.path ?? [];
          if (path.length >= 2) return path.map(toCoord);
          return [];
        };
        const rawLegs: GoogleDirectionsLeg[] = route.legs ?? [];
        const perLeg: RouteLeg[] = [];
        // Whether ANY leg came back with a real traffic-aware duration.
        // Drives the result-level `trafficAware` flag so consumers know
        // not to fold in the synthetic time-of-day curve on top.
        let anyTraffic = false;
        for (const leg of rawLegs) {
          const steps: GoogleDirectionsStep[] = leg?.steps ?? [];
          const legCoords: Coordinates[] = [];
          for (const step of steps) {
            for (const c of stepGeometryFor(step)) legCoords.push(c);
          }
          // Prefer the traffic-aware duration when Directions returned it;
          // fall back to the free-flow duration otherwise.
          const legTrafficSec = leg?.duration_in_traffic?.value;
          const legHasTraffic = typeof legTrafficSec === 'number' && legTrafficSec > 0;
          if (legHasTraffic) anyTraffic = true;
          const legSec = legHasTraffic ? legTrafficSec! : (leg?.duration?.value ?? 0);
          perLeg.push({
            geometry: legCoords,
            distanceKm: (leg?.distance?.value ?? 0) / 1000,
            durationMin: legSec / 60,
            trafficAware: legHasTraffic || undefined,
          });
        }
        // Top-level merged geometry — decode the route's
        // `overview_polyline` first because it's the same string Google
        // Maps uses to draw its own polylines (smooth, every bend, no
        // sparse-step gotchas). Fall back to walking step paths and
        // finally the pre-decoded `overview_path` when that string
        // isn't available for any reason.
        const overviewDecoded = decodePolyline(encodedFromPolyline(route?.overview_polyline));
        const stitchedFromSteps = perLeg.flatMap((l) => l.geometry);
        const overviewPath: GoogleLatLngLike[] = route.overview_path ?? [];
        const geometry: Coordinates[] = overviewDecoded.length >= 2
          ? overviewDecoded
          : stitchedFromSteps.length >= 2
            ? stitchedFromSteps
            : overviewPath.length >= 2
              ? overviewPath.map(toCoord)
              : wp.slice();
        // If the only thing we ended up with is the raw waypoints
        // (just origin/destination, no intermediate road bends), flag
        // the result as degraded and suppress geometry so consumers
        // never draw a misleading straight line through the map.
        const isWaypointsOnly = geometry.length === wp.length
          && geometry.every((c, idx) => Math.abs(c.lat - wp[idx].lat) < 1e-6 && Math.abs(c.lng - wp[idx].lng) < 1e-6);
        const distanceMeters = rawLegs.reduce((s, l) => s + (l?.distance?.value ?? 0), 0);
        // Total prefers each leg's traffic-aware duration, matching the
        // per-leg breakdown above so the summed ETA equals the sum of the
        // leg ETAs.
        const durationSeconds = rawLegs.reduce((s, l) => {
          const t = l?.duration_in_traffic?.value;
          return s + (typeof t === 'number' && t > 0 ? t : (l?.duration?.value ?? 0));
        }, 0);
        resolve({
          geometry: isWaypointsOnly ? [] : geometry,
          distanceKm: distanceMeters / 1000,
          durationMin: durationSeconds / 60,
          legs: isWaypointsOnly ? [] : perLeg,
          degraded: isWaypointsOnly || undefined,
          trafficAware: anyTraffic || undefined,
        });
      },
    );
  });
}

/**
 * Fetch a road-snapped route for a sequence of waypoints. At least 2 waypoints
 * required. Returns a cached result when called with the same waypoints.
 * Never rejects — on any failure, returns a distance-only fallback flagged
 * `degraded: true` so maps can hide the line and keep useful totals.
 *
 * Caching:
 *   • By default the cache key is derived from the waypoint coordinates
 *     (`buildCoordsParam`) — same shape we've always used for the
 *     wizard/pin-picker previews.
 *   • Pass `options.cacheKey` to override (e.g. the order-scoped key
 *     `order:<id>:<status>` used by `useOrderRoute`). This is the lever
 *     that lets the dispatch view's 3 s driver poller share a cache
 *     entry across every tick instead of re-hitting OSRM whenever the
 *     driver's GPS twitches by ±10 m.
 *   • Pass `options.ttlMs` to expire the entry after a window
 *     (`TERMINAL_CACHE_TTL_MS` is the standard choice for terminal
 *     statuses). Omit it to cache indefinitely — the default for
 *     in-flight orders, which we invalidate via status transitions.
 */
/**
 * How much of Google a route request may use. Every Google Directions request
 * is billed to the platform's key, and the live-traffic variant costs more.
 *
 *  - `full`      — live traffic, then free-flow (map pages: one route in view).
 *  - `free-flow` — a single request without live traffic. For a route that
 *                  does not change, such as an order's pickup → drop-off trip.
 *  - `off`       — never ask Google. For a route that keeps changing, such as
 *                  a moving driver's leg on a list of many orders, where every
 *                  ~110 m of movement would otherwise be another billed request.
 */
export type GoogleRouteMode = 'full' | 'free-flow' | 'off';

export async function fetchRoute(
  waypoints: Coordinates[],
  options: { signal?: AbortSignal; cacheKey?: string; ttlMs?: number; google?: GoogleRouteMode } = {},
): Promise<RouteResult> {
  if (waypoints.length < 2) {
    throw new Error('fetchRoute requires at least 2 waypoints');
  }
  const googleMode: GoogleRouteMode = options.google ?? 'full';
  const baseKey = options.cacheKey ?? cacheKey(waypoints);
  // A restricted mode is cached apart from the full one, so a list's cheaper
  // answer is never handed to a map page that asked for live traffic.
  const key = googleMode === 'full' ? baseKey : `${baseKey}|${googleMode}`;
  const googleAttempts = googleMode === 'off' ? [] : googleMode === 'free-flow' ? [false] : [true, false];
  const cached = cache.get(key);
  if (cached) {
    // Expire stale terminal-state entries lazily on read — saves us
    // running a background sweep just to evict a couple of entries
    // that aren't hurting anyone until they're actually requested.
    if (cached.expiresAt > Date.now()) return cached.result;
    cache.delete(key);
  }
  const existing = inflight.get(key);
  if (existing) return existing;
  const promise = (async (): Promise<RouteResult> => {
    let degradedGoogleFallback: RouteResult | null = null;
    // Prefer Google Directions when the SDK is loaded — uses the
    // merchant's existing API key and is far more reliable than the
    // public OSRM demo for cross-state US routes (the previous
    // bottleneck). Try it twice: first WITH live traffic
    // (`drivingOptions.departureTime`) for a real `duration_in_traffic`
    // ETA, then WITHOUT it if that specific request errors — some
    // restricted keys reject drivingOptions, and a free-flow Google route
    // (+ synthetic curve downstream) still beats dropping to OSRM. Fall
    // through to OSRM only on a non-abort failure of both; OSRM in turn
    // falls through to the haversine distance-only fallback.
    for (const withTraffic of googleAttempts) {
      try {
        const google = await fetchGoogleRoute(waypoints, options.signal, withTraffic);
        // SDK not loaded — no point retrying Google, go straight to OSRM.
        if (google === null) break;
        if (!google.degraded) return google;
        // Google routed but returned no drawable geometry (waypoints-only).
        // A free-flow retry won't add geometry, so stop retrying Google.
        degradedGoogleFallback = google;
        // eslint-disable-next-line no-console
        console.warn('[routing] Google Directions returned no drawable geometry, trying OSRM');
        break;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        // eslint-disable-next-line no-console
        console.warn(`[routing] Google Directions (${withTraffic ? 'traffic' : 'free-flow'}) failed:`, err);
        // A refused key will refuse the free-flow retry too — don't pay for it.
        if (err instanceof GoogleKeyLevelError) break;
        // On the traffic attempt, loop once more without drivingOptions;
        // on the free-flow attempt, fall through to OSRM.
      }
    }
    try {
      return await fetchOsrmWithRetry(waypoints, options.signal);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      // eslint-disable-next-line no-console
      console.warn('[routing] OSRM failed, using distance-only fallback:', err);
      return degradedGoogleFallback && degradedGoogleFallback.distanceKm > 0
        ? degradedGoogleFallback
        : distanceOnlyFallback(waypoints);
    }
  })()
    .then((result) => {
      // Don't cache degraded results — we want the next caller to
      // retry the live service.
      if (!result.degraded) {
        // TTL resolution:
        //   • Caller-supplied ttlMs wins (e.g. the 10-min terminal-order
        //     window) — the caller knows the route can't change again.
        //   • Otherwise, a live-traffic result (Google duration_in_traffic)
        //     must AGE OUT so the ETA re-reflects current congestion instead
        //     of freezing at first-fetch time. Without this cap the infinite
        //     cache would serve an 08:30 rush-hour ETA at 11:30. The geometry
        //     re-fetch this triggers every few minutes is cheap and keeps the
        //     driver marker's polyline current too.
        //   • Free-flow / OSRM / haversine results carry no time-sensitive
        //     component (the synthetic curve is applied fresh at read time),
        //     so they cache indefinitely as before.
        const expiresAt =
          options.ttlMs != null && Number.isFinite(options.ttlMs)
            ? Date.now() + options.ttlMs
            : result.trafficAware
              ? Date.now() + TRAFFIC_CACHE_TTL_MS
              : Number.POSITIVE_INFINITY;
        cache.set(key, { result, expiresAt });
      }
      inflight.delete(key);
      return result;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });
  inflight.set(key, promise);
  return promise;
}

/** Haversine straight-line distance in km — used as fallback only. */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const value =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function haversineTotalKm(points: Coordinates[]): number {
  if (points.length < 2) return 0;
  return points.slice(1).reduce((total, point, index) => total + haversineDistanceKm(points[index], point), 0);
}

/**
 * Multiply a free-flow OSRM duration by a conservative time-of-day curve
 * so the ETA shown to the user reflects typical traffic instead of the
 * 4 AM road-snapped optimum. This is the no-API-key fallback for the
 * traffic-aware ETA — when the merchant has Google Maps configured we
 * prefer `google.maps.DirectionsService.duration_in_traffic`, but the
 * curve here keeps the ETA honest for OSM-only setups.
 *
 *   • 1.40 ×  weekday morning peak (07:00 – 09:00 local)
 *   • 1.40 ×  weekday evening peak (16:00 – 19:00 local)
 *   • 1.20 ×  weekday daytime shoulder (06:00 – 22:00, outside peaks)
 *   • 1.10 ×  weekend daytime (06:00 – 22:00, any day Sat/Sun)
 *   • 1.00 ×  overnight (22:00 – 06:00)
 *
 * The curve is intentionally simple and tilted toward "slightly
 * pessimistic." Underpromise / overdeliver is better dispatch UX than
 * an ETA the driver can't hit.
 */
export function applyTrafficFactor(durationMin: number, when: Date = new Date()): number {
  if (!Number.isFinite(durationMin) || durationMin <= 0) return durationMin;
  const factor = trafficFactorFor(when);
  return durationMin * factor;
}

export function trafficFactorFor(when: Date = new Date()): number {
  const day = when.getDay(); // 0 = Sun, 6 = Sat
  const hour = when.getHours();
  const isWeekend = day === 0 || day === 6;
  const isOvernight = hour < 6 || hour >= 22;
  if (isOvernight) return 1.0;
  if (isWeekend) return 1.1;
  // Weekday daytime: peak vs shoulder
  if ((hour >= 7 && hour < 9) || (hour >= 16 && hour < 19)) return 1.4;
  return 1.2;
}

/**
 * The ETA minutes to SURFACE for a routed leg/route duration — the single
 * chokepoint every distance/ETA consumer uses so traffic is never
 * double-counted or under-counted.
 *
 *   • trafficAware (Google `duration_in_traffic`) → the duration is
 *     already live-traffic-adjusted; surface it as-is.
 *   • otherwise (OSRM / free-flow Google / haversine fallback) → fold in
 *     the synthetic time-of-day curve so a free-flow number still reads
 *     as a realistic door-to-door ETA.
 *
 * Returns minutes (float); callers round on display via
 * `formatRouteDuration`.
 */
export function etaMinutesFor(
  durationMin: number,
  trafficAware?: boolean,
  when: Date = new Date(),
): number {
  if (!Number.isFinite(durationMin) || durationMin <= 0) return 0;
  return trafficAware ? durationMin : applyTrafficFactor(durationMin, when);
}
