import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Coordinates,
  RouteLeg,
  RouteResult,
  estimateFallbackEtaMin,
  etaMinutesFor,
  fetchRoute,
  haversineDistanceKm,
  haversineTotalKm,
  invalidateOrderRoute,
  orderRouteCacheKey,
  refreshOrderRouteTtl,
} from '../services/routing';
import { IMPLAUSIBLE_ROUTE_KM } from './formatRouteSummary';

// Skip the road-routing call entirely for waypoint sets whose
// straight-line total exceeds this threshold. Google Directions /
// OSRM both refuse intercontinental driving routes (no drivable path
// across oceans), and waiting through their full timeout chain on
// such a request blocks the "Finding road route..." note for ~30 s
// before the retries give up.
//
// Unified with the whole-journey cap the compact list cells use
// (`useOrderRouteEta`) and `IMPLAUSIBLE_ROUTE_KM` so a map leg and the list
// figure for the same order never disagree — one silently road-routing while
// the other flips to haversine. 3000 km still comfortably rejects the
// ~12 000 km intercontinental garbage while letting a genuinely long single
// leg road-route.
const MAX_ROAD_ROUTE_KM = IMPLAUSIBLE_ROUTE_KM;

export interface WalkingSegment {
  from: Coordinates;
  to: Coordinates;
}

export interface UseRouteState {
  /** Road-snapped geometry to render on the map. Empty while the route is
   *  loading or degraded, so consumers never draw a pin-to-pin straight line. */
  geometry: Coordinates[];
  /** Per-leg breakdown — one entry for every `waypoints[i] →
   *  waypoints[i+1]` pair, in input order. Surfaces road-snapped
   *  geometry per hop so consumers can colour each leg differently
   *  (e.g. first leg active, subsequent legs muted). Empty while loading
   *  or when the route degraded to the haversine fallback. */
  legs: RouteLeg[];
  /** Distance in km — road distance on success, Haversine total while loading/fallback. */
  distanceKm: number;
  /** Duration in minutes — API duration on success, estimated at ~14 km/h while loading/fallback. */
  durationMin: number;
  /** The ETA we surface to the merchant. When the routing source returned
   *  live predictive traffic (Google `duration_in_traffic`) this IS that
   *  real number; otherwise it's the free-flow duration folded through the
   *  conservative time-of-day curve. Resolved once via `etaMinutesFor()`
   *  so traffic is never double-counted. */
  etaWithTrafficMin: number;
  /** True when `durationMin` / `etaWithTrafficMin` already reflect live
   *  predictive traffic (see `RouteResult.trafficAware`). Lets per-leg
   *  consumers avoid re-applying the synthetic curve. */
  trafficAware: boolean;
  /** True when the geometry came from the routing API; false for fallback. */
  snapped: boolean;
  /** Short segments connecting the snapped road geometry back to the actual
   *  request waypoints when the destination (or origin) sits off the road
   *  network — typical when the pin is on a building rather than the curb.
   *  Render these as dashed "walking" lines so the user can see the link
   *  between the road end and the real pin instead of a gap. Empty when
   *  the snapped geometry reaches the waypoints exactly. */
  walkingSegments: WalkingSegment[];
  loading: boolean;
  error: string | null;
}

// Anything below ~5 m wouldn't be visually distinguishable from the snapped
// route at typical zoom levels — skip drawing a tail for those.
const WALKING_TAIL_MIN_KM = 0.005;
// Upper bound for a walking connector. A genuine "the pin isn't exactly on the
// road" gap is short (metres to ~1 km). A multi-hundred-km gap instead means
// the snapped geometry doesn't belong to these waypoints — e.g. a just-
// reassigned driver whose new position is bridged to the PREVIOUS driver's
// still-cached polyline. Drawing a tail there paints a straight cross-country
// line from the driver to the old route (exactly the artifact the merchant
// reported), so beyond this cap we draw NO tail and let the route re-snap.
const WALKING_TAIL_MAX_KM = 3;

const stableKey = (waypoints: Coordinates[]): string =>
  waypoints.map((w) => `${w.lat.toFixed(5)},${w.lng.toFixed(5)}`).join('|');

const fallbackFromWaypoints = (waypoints: Coordinates[]): UseRouteState => {
  const rawKm = haversineTotalKm(waypoints);
  // Beyond the plausibility cap the pair is almost certainly a geocode
  // error (a cross-continent dropoff from a bad address pin). Zero the
  // totals — the same contract `distanceOnlyFallback` (services/routing.ts)
  // and `useOrderRouteEta.haversineFallback` already apply — so the map's
  // route-summary card agrees with the Orders-list Distance/ETA cells ('–')
  // instead of painting a 13,000 km walking-speed ETA for the same order.
  const distanceKm = rawKm > MAX_ROAD_ROUTE_KM ? 0 : rawKm;
  const durationMin = distanceKm > 0 ? estimateFallbackEtaMin(distanceKm) : 0;
  return {
    // Keep fallback totals for summaries, but expose no geometry. Any
    // drawable fallback would be a straight pin-to-pin segment, which is
    // exactly what the map must avoid.
    geometry: [],
    legs: [],
    distanceKm,
    durationMin,
    // Haversine fallback is never traffic-aware — fold in the synthetic curve.
    etaWithTrafficMin: durationMin > 0 ? etaMinutesFor(durationMin, false) : 0,
    trafficAware: false,
    snapped: false,
    walkingSegments: [],
    loading: false,
    error: null,
  };
};

const buildWalkingSegments = (waypoints: Coordinates[], geometry: Coordinates[]): WalkingSegment[] => {
  if (geometry.length === 0 || waypoints.length === 0) return [];
  const tails: WalkingSegment[] = [];
  const firstSnapped = geometry[0];
  const lastSnapped = geometry[geometry.length - 1];
  const firstWaypoint = waypoints[0];
  const lastWaypoint = waypoints[waypoints.length - 1];
  const headGap = haversineDistanceKm(firstWaypoint, firstSnapped);
  if (headGap > WALKING_TAIL_MIN_KM && headGap <= WALKING_TAIL_MAX_KM) {
    tails.push({ from: firstWaypoint, to: firstSnapped });
  }
  const tailGap = haversineDistanceKm(lastSnapped, lastWaypoint);
  if (tailGap > WALKING_TAIL_MIN_KM && tailGap <= WALKING_TAIL_MAX_KM) {
    tails.push({ from: lastSnapped, to: lastWaypoint });
  }
  return tails;
};

/**
 * React hook that resolves a road-snapped route for the given waypoints.
 * Always returns useful distance/ETA immediately, then exposes drawable
 * geometry only after a routing provider returns a road-following path.
 */
export function useRoute(waypoints: Coordinates[] | null | undefined): UseRouteState {
  const key = useMemo(() => (waypoints && waypoints.length >= 2 ? stableKey(waypoints) : ''), [waypoints]);
  const emptyState: UseRouteState = {
    geometry: [],
    legs: [],
    distanceKm: 0,
    durationMin: 0,
    etaWithTrafficMin: 0,
    trafficAware: false,
    snapped: false,
    walkingSegments: [],
    loading: false,
    error: null,
  };
  const [state, setState] = useState<UseRouteState>(() =>
    waypoints && waypoints.length >= 2
      ? { ...fallbackFromWaypoints(waypoints), loading: true }
      : emptyState,
  );
  const latestKeyRef = useRef<string>('');

  useEffect(() => {
    latestKeyRef.current = key;
    if (!waypoints || waypoints.length < 2) {
      setState(emptyState);
      return;
    }

    // Distance-only short-circuit for routes that no provider will ever
    // return road geometry for (e.g. a 12,000 km Asia → US "delivery"
    // built from bad test coords). Without the gate, we'd burn the
    // full Google + OSRM + retry chain on every render and keep the
    // "Finding road route..." note up for ~30 s before falling back.
    // Skip the network round-trips entirely: pin + summary totals are
    // useful, the line was always going to be hidden, the note flips
    // straight to "Road route unavailable" so the merchant knows.
    const haversineKm = haversineTotalKm(waypoints);
    if (haversineKm > MAX_ROAD_ROUTE_KM) {
      setState({ ...fallbackFromWaypoints(waypoints), loading: false });
      return;
    }

    setState({ ...fallbackFromWaypoints(waypoints), loading: true });
    const controller = new AbortController();
    // One retry on a degraded result. Handles the common race where
    // the wizard renders before the Google SDK script has finished
    // downloading: by the second attempt the SDK is up and Directions
    // returns a proper road-snapped polyline. Beyond a single retry
    // we're chasing diminishing returns — if both attempts fail, the
    // route is genuinely unrouteable and further retries just keep the
    // "Finding road route..." note up while burning provider quota.
    const RETRY_SCHEDULE_MS = [2000];
    let retryHandle: ReturnType<typeof setTimeout> | null = null;
    let retryIndex = 0;

    const applyResult = (result: RouteResult) => {
      const snapped = !result.degraded;
      const legs: RouteLeg[] = snapped && result.legs && result.legs.length > 0
        ? result.legs
        : [];
      const willRetry = !snapped && retryIndex < RETRY_SCHEDULE_MS.length && latestKeyRef.current === key;
      setState({
        geometry: snapped ? result.geometry : [],
        legs,
        distanceKm: result.distanceKm,
        durationMin: result.durationMin,
        // Real traffic ETA when Google returned duration_in_traffic; else
        // free-flow folded through the time-of-day curve. No double-count.
        etaWithTrafficMin: etaMinutesFor(result.durationMin, result.trafficAware),
        trafficAware: !!result.trafficAware,
        snapped,
        walkingSegments: snapped ? buildWalkingSegments(waypoints, result.geometry) : [],
        loading: willRetry,
        error: snapped || willRetry ? null : 'Road routing unavailable - route line hidden',
      });
      // Schedule another attempt while the result is still degraded
      // and the hook is still mounted on this same waypoint set.
      if (willRetry) {
        const delay = RETRY_SCHEDULE_MS[retryIndex];
        retryIndex += 1;
        retryHandle = setTimeout(() => {
          if (latestKeyRef.current !== key || controller.signal.aborted) return;
          fetchRoute(waypoints, { signal: controller.signal })
            .then((next) => {
              if (latestKeyRef.current !== key) return;
              applyResult(next);
            })
            .catch((err) => {
              if (latestKeyRef.current !== key) return;
              if (err?.name === 'AbortError') return;
              // Quietly keep the prior degraded state visible: pins and
              // summary totals stay up, while the route line waits for
              // road-snapped geometry. Logging only so devs can see retries.
              // eslint-disable-next-line no-console
              console.warn('[useRoute] retry failed:', err);
            });
        }, delay);
      }
    };

    fetchRoute(waypoints, { signal: controller.signal })
      .then((result: RouteResult) => {
        if (latestKeyRef.current !== key) return;
        applyResult(result);
      })
      .catch((err) => {
        if (latestKeyRef.current !== key) return;
        if (err?.name === 'AbortError') return;
        setState({ ...fallbackFromWaypoints(waypoints), error: err?.message ?? 'Routing failed' });
      });

    return () => {
      controller.abort();
      if (retryHandle != null) clearTimeout(retryHandle);
    };
  }, [key]);

  return state;
}

// ───────────────────────── useOrderRoute ──────────────────────────────
//
// Order-scoped variant of `useRoute` that the dispatch view's per-order
// map uses. The core problem this solves: the driver-position poller
// fires every ~3 s, and the legacy `useRoute` cache is keyed on the
// waypoint coordinates — driver GPS twitches by ±10 m on every tick,
// so the key changes every poll and we re-hit OSRM each time. For 5
// active deliveries that was ~6,000 OSRM calls/hour for routes that
// should be computed once per status transition.
//
// `useOrderRoute` keys the cache on `${orderId}:${leg}:${status}`
// instead — one entry per (order, leg, status) tuple. Driver GPS
// jitter no longer invalidates the polyline — the cache only
// refreshes when:
//   • status transitions (`assigned` → `picked_up` flips the key →
//     cache miss → one OSRM call → cache hit on every subsequent
//     poll until the next status change), or
// • the deviation watchdog notices the driver has been >500 m off
//     the cached polyline for >60 s continuously (rare; only on real
//     off-route incidents, not pin-twitch noise).
//
// Terminal statuses (`delivered` / `cancelled` / `failed`) keep
// reusing the last computed route — they're not going to change
// again, and the dispatcher might still page through them for a few
// minutes after the fact. The cache entry expires after
// `TERMINAL_CACHE_TTL_MS` to avoid permanent in-memory bloat.
//
// Driver marker movement is NOT an input to this hook — that path
// lives in LeafletMap.tsx / GoogleMap.tsx with the 800 ms tween. This
// hook only owns the road-snapped polyline.

/** Order-status enum the hook accepts. Matches DeliveryMap's
 *  `DeliveryMapStatus` minus `null` (a hook with no status has no
 *  route to compute, so the caller should skip the hook entirely). */
export type OrderRouteStatus =
  | 'pending'
  | 'assigned'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'failed'
  | 'cancelled';

const TERMINAL_STATUSES: ReadonlySet<OrderRouteStatus> = new Set([
  'delivered',
  'cancelled',
  'failed',
]);

/** Deviation watchdog config. Tuned to be quiet on the common case
 *  (driver weaving inside the road corridor, GPS jitter, gentle
 *  detours) and only fire when the polyline is genuinely wrong.
 *
 *  • DEVIATION_DISTANCE_KM = 0.5 km — well outside the radius any
 *    legitimate snapping noise produces. A real off-route driver is
 *    usually hundreds of metres away from the cached polyline on the
 *    very first deviating ping.
 *  • DEVIATION_HOLD_MS = 60_000 — must remain off-route for a full
 *    minute. A momentary detour around an accident, a wrong turn the
 *    driver quickly corrects, or a single GPS spike won't trigger a
 *    refetch. */
const DEVIATION_DISTANCE_KM = 0.5;
const DEVIATION_HOLD_MS = 60_000;
// A driver more than this far off a DRIVER-anchored leg's polyline didn't take
// a detour — they were REASSIGNED (or teleported by bad GPS). Skip the 60s hold
// and re-snap immediately so a reassign updates the route live, instead of
// leaving the previous driver's route (bridged by a straight line) on the map
// until the operator manually reloads the page.
const REASSIGN_DISTANCE_KM = 25;

/**
 * Which leg of the delivery this hook resolves. DeliveryMap renders
 * up to two legs in parallel while a driver is inbound to the
 * warehouse (driver→warehouse + the planned warehouse→customer
 * preview), so we let the caller spin up one hook per leg, each with
 * its own status-scoped cache entry.
 *
 *  • driver:   driver → warehouse. Only active while `assigned`. The
 *              start vertex is the driver's *initial* position at the
 *              moment the cache miss fired; subsequent GPS pings do
 *              NOT rebuild the polyline — the driver marker tweens
 *              along the stored polyline instead. The deviation
 *              watchdog will eventually trigger a refresh if the
 *              driver wanders >500 m off-route for >60 s.
 *  • delivery: warehouse → customer. Active for the planned preview
 *              (`pending` / `assigned`) and the live route after
 *              pickup (`picked_up` / `in_transit`). Origin is the
 *              warehouse for the entire lifecycle — fixed by design.
 *              The driver marker moves along this stored polyline.
 */
export type OrderRouteLeg = 'driver' | 'delivery';

export interface UseOrderRouteParams {
  /** Stable identifier — usually the order id. Required because the
   *  cache key is `order:${orderId}:${leg}:${status}`; without it
   *  we'd be back to keying on the waypoint string and the GPS-jitter
   *  problem. When null the hook short-circuits and returns the empty
   *  state — useful for callers (DeliveryMap) that conditionally have
   *  an order id (Track-modal vs preview-only surfaces). */
  orderId: string | null;
  /** Which leg to resolve. See `OrderRouteLeg` doc for semantics. */
  leg: OrderRouteLeg;
  /** Current order status. Transitions are the *only* normal trigger
   *  for cache invalidation (the watchdog is the rare-edge backup). */
  status: OrderRouteStatus;
  /** Pickup pin (warehouse origin for the delivery leg). May be
   *  undefined for orders without a fixed pickup; in that case the
   *  driver→warehouse leg returns empty. */
  pickup?: Coordinates | null;
  /** Same as `pickup` — kept under a separate name because callers
   *  often have a `warehouseLocation` and a wider `pickup` object
   *  with extra metadata. Either works; we prefer `warehouse` when
   *  both are set. */
  warehouse?: Coordinates | null;
  /** Customer destination (single-stop). Required for any drawable leg when
   *  `dropoffs` is not supplied. */
  dropoff?: Coordinates | null;
  /** Full ordered destination list for a MULTI-stop delivery. When supplied
   *  (length ≥ 1) it takes precedence over `dropoff`, and the delivery leg
   *  routes warehouse/driver → stop1 → stop2 → … → last, so the drawn line
   *  connects every stop instead of running straight to the final one. Pass
   *  the *remaining* (not-yet-completed) stops so a completed stop drops out
   *  and the line re-routes. Fixed dropoff coords only — never the driver. */
  dropoffs?: Array<Coordinates | null> | null;
  /** Current driver position. Used for the driver→warehouse leg's
   *  start coord (`assigned` only) AND for the deviation watchdog.
   *  Position updates DO NOT invalidate the cache — that's the
   *  entire point of this hook. */
  driverPosition?: Coordinates | null;
}

/**
 * Haversine distance from a point to the nearest *vertex* of a
 * polyline. Not strictly the nearest-point-on-segment distance, but a
 * vertex distance is the right granularity for a 500 m / 60 s
 * watchdog — OSRM polylines have a vertex roughly every 20–50 m on
 * city streets, so a driver who's >500 m from every vertex is
 * indisputably off-route. The simpler vertex math also dodges the
 * spherical projection edge cases the segment-distance formula
 * trips on near the poles / antimeridian.
 */
function distanceToPolylineKm(point: Coordinates, polyline: Coordinates[]): number {
  if (polyline.length === 0) return Number.POSITIVE_INFINITY;
  let min = Number.POSITIVE_INFINITY;
  for (const vertex of polyline) {
    const d = haversineDistanceKm(point, vertex);
    if (d < min) min = d;
  }
  return min;
}

/**
 * Resolve the road-snapped leg for an order, keyed on
 * `${orderId}:${leg}:${status}` so the driver-position poller
 * doesn't keep busting the cache. See the section header above for
 * the full rationale.
 *
 * Returns the same `UseRouteState` shape as `useRoute` — drop-in
 * compatible at every consumer site (only the input arg list differs).
 */
export function useOrderRoute(params: UseOrderRouteParams): UseRouteState {
  const { orderId, leg, status, pickup, warehouse, dropoff, dropoffs, driverPosition } = params;

  // Prefer `warehouse` when both are passed; `pickup` is a friendlier
  // name for callers that already have a single warehouse-or-pickup
  // coord. Either way, this is the pickup vertex for the delivery
  // leg.
  const warehouseCoord = warehouse ?? pickup ?? null;
  const isTerminal = TERMINAL_STATUSES.has(status);

  // Rounded driver position (~110 m grid, 3 decimals) used as the post-pickup
  // delivery-leg origin + cache-key tag. Rounding keeps the drawn line
  // attached to the driver as they travel without busting the OSRM cache on
  // every 3-second GPS tick. The ~110 m grid deliberately matches the rounding
  // every list/tile feeds `useOrderRouteEta` (customer details / orders list /
  // driver home) so the map's route-summary distance/ETA equals the numbers on
  // the cards next to it — same origin in, same road route out.
  const roundedDriver = useMemo<Coordinates | null>(() => {
    if (!driverPosition) return null;
    return {
      lat: Math.round(driverPosition.lat * 1000) / 1000,
      lng: Math.round(driverPosition.lng * 1000) / 1000,
    };
  }, [driverPosition?.lat, driverPosition?.lng]);

  // The ordered destination list this leg routes through. A multi-stop order
  // passes the full remaining-stops array (`dropoffs`); single-stop callers
  // pass just `dropoff`. Routing through every stop is what makes a multi-stop
  // line connect all stops instead of drawing straight to the final one.
  const destinations = useMemo<Coordinates[]>(() => {
    if (dropoffs && dropoffs.length > 0) {
      return dropoffs.filter((d): d is Coordinates => !!d);
    }
    return dropoff ? [dropoff] : [];
  }, [dropoffs, dropoff]);

  // ── Waypoint resolution per (leg, status) ─────────────────────
  //
  //  • driver leg:
  //      assigned → [driver, warehouse]
  //      else     → null  (leg invisible)
  //  • delivery leg:
  //      pending / assigned       → [warehouse, dropoff]   (preview / planned)
  //      picked_up / in_transit   → [warehouse, dropoff]   (live; origin stays
  //                                                         warehouse so the
  //                                                         cached polyline
  //                                                         survives every
  //                                                         driver-position
  //                                                         poll; the driver
  //                                                         marker tweens
  //                                                         along it)
  //      terminal                 → null  (reuse last good via lastResultRef)
  //
  // The crucial design decision: the *delivery* leg never uses
  // `driverPosition` as a waypoint. That's what kept invalidating the
  // cache on every 3-second GPS tick. The driver marker moves along
  // the stored polyline; we don't redraw the polyline to chase the
  // marker.
  const waypoints = useMemo<Coordinates[] | null>(() => {
    if (!orderId) return null;
    if (isTerminal) return null;
    if (leg === 'driver') {
      if (status !== 'assigned') return null;
      // Use the rounded driver origin (not the raw pos) so a driver REASSIGN
      // changes the waypoints AND the cache key below, forcing an immediate
      // road-snapped refetch from the new driver. The key omits the raw
      // position, so without this the previous driver's polyline lingered —
      // with a straight tail bridging the new driver to it — until the 60s
      // deviation watchdog fired. ~110m rounding still absorbs GPS jitter.
      if (!roundedDriver || !warehouseCoord) return null;
      return [roundedDriver, warehouseCoord];
    }
    // leg === 'delivery'
    if (destinations.length === 0) return null;
    // Pre-pickup the parcel is still at the warehouse, so the planned /
    // preview leg runs warehouse → stop1 → … → last.
    if (status === 'pending' || status === 'assigned') {
      if (!warehouseCoord) return null;
      return [warehouseCoord, ...destinations];
    }
    // After pickup the parcel is ON the driver, so the ACTIVE leg must start
    // at the driver — otherwise the line floats detached from the driver pin
    // (the merchant flagged exactly this: line drawn warehouse→customer while
    // the driver sits far away, mislabelled "Driver → Customer"). Anchor at
    // the driver's live position (rounded ~1 km so the cache survives GPS
    // jitter); fall back to the warehouse only when there's no driver fix yet.
    if (status === 'picked_up' || status === 'in_transit') {
      const origin = roundedDriver ?? warehouseCoord;
      if (!origin) return null;
      return [origin, ...destinations];
    }
    return null;
  }, [orderId, leg, status, isTerminal, driverPosition, roundedDriver, warehouseCoord, destinations]);

  // When the caller has no order id (preview surfaces, the Add Order
  // wizard, etc.) we still need a stable key string so the cache hooks
  // remain wired — but it never matches a real entry because the
  // waypoints memo above returns null and we never reach fetchRoute.
  // Post-pickup the delivery leg's origin moves with the driver (see the
  // waypoints memo), so the cache key must fold in the rounded origin —
  // otherwise the first fetch's polyline would be reused for the whole trip
  // and the line would never follow the driver.
  // Whether this leg's origin is the (moving) driver — driver→pickup while
  // assigned, and driver→customer post-pickup. Used by the deviation watchdog
  // below to decide whether an off-route driver means a reassign.
  //
  // Deliberately NOT folded into the cache key. Keying on the rounded driver
  // position re-fetched the route on essentially every GPS tick, so the line
  // kept blinking out to "Finding road route…" (and showed the walking-speed
  // haversine ETA in between). The key stays stable per (order, leg, status);
  // the initial fetch is still driver-anchored via the waypoints memo, and the
  // watchdog forces an immediate re-snap when the driver actually deviates or
  // is reassigned — so the line follows a reassign without the constant churn.
  const usesDriverOrigin =
    (leg === 'driver' && status === 'assigned') ||
    (leg === 'delivery' && (status === 'picked_up' || status === 'in_transit'));
  // Fold the routed destination set into the key for MULTI-stop delivery legs
  // so that completing a stop (it drops out of `destinations`) is a cache miss
  // and the line re-routes through the remaining stops. Single-stop keeps the
  // original key shape (no suffix) so existing cache entries stay valid.
  // Destinations are fixed dropoff coords — never the jittery driver — so this
  // never churns on GPS.
  const destinationsSig =
    leg === 'delivery' && destinations.length > 1
      ? `:stops:${destinations.map((d) => `${d.lat.toFixed(4)},${d.lng.toFixed(4)}`).join('_')}`
      : '';
  const baseKey = orderId
    ? `${orderRouteCacheKey(`${orderId}:${leg}`, status)}${destinationsSig}`
    : `__noop:${leg}:${status}`;
  // `refetchEpoch` is bumped by the deviation watchdog. Including it
  // in the cache key on a forced refresh means we don't have to
  // double-call `invalidateOrderRoute` + bypass-cache — the new key
  // is naturally a cache miss, and any subsequent poll within the
  // same epoch hits the freshly-stored entry.
  const [refetchEpoch, setRefetchEpoch] = useState(0);
  const orderKey = refetchEpoch > 0 ? `${baseKey}#${refetchEpoch}` : baseKey;

  // A value-stable signature of the ACTUAL waypoints this leg routes. The
  // fetch effect depends on this IN ADDITION to orderKey so it re-fires when
  // the coordinates transition from unavailable -> available: the driver's
  // first GPS fix arriving on a later poll, or a dropoff that geocodes
  // asynchronously. Those land under the SAME order:leg:status, so orderKey
  // never changes — and the effect used to depend only on [orderKey,
  // isTerminal], so it never re-ran and that leg stayed SILENTLY line-less for
  // the whole session (the "line doesn't show on open / one leg shows, the
  // other doesn't" report — the leg that had coords at first render drew, the
  // one that didn't never fetched). Built from the already-rounded `waypoints`
  // (roundedDriver is ~110 m), so ordinary GPS jitter does NOT change the
  // string and does NOT re-fetch; and because the fetch still keys its cache
  // on the STABLE orderKey, a re-run that lands on the same rounded waypoints
  // is an instant cache hit (no network, no churn). It only forces the very
  // first fetch once real coords exist.
  const waypointsKey = useMemo(
    () => (waypoints && waypoints.length >= 2 ? stableKey(waypoints) : ''),
    [waypoints],
  );

  // Hold onto the last good (non-terminal-fallback) result. Terminal
  // statuses reuse this so the map keeps painting the polyline that
  // was active when the order ended, even after the upstream waypoints
  // memo went null.
  const lastResultRef = useRef<UseRouteState | null>(null);
  // Track the cache key the last successful fetch was filed under, so
  // when the order transitions into a terminal status we can refile
  // that entry under a TTL via `refreshOrderRouteTtl()` instead of
  // re-running the routing pipeline.
  const lastCacheKeyRef = useRef<string | null>(null);

  const emptyState: UseRouteState = {
    geometry: [],
    legs: [],
    distanceKm: 0,
    durationMin: 0,
    etaWithTrafficMin: 0,
    trafficAware: false,
    snapped: false,
    walkingSegments: [],
    loading: false,
    error: null,
  };

  const [state, setState] = useState<UseRouteState>(() => {
    if (isTerminal && lastResultRef.current) return lastResultRef.current;
    return waypoints && waypoints.length >= 2
      ? { ...fallbackFromWaypoints(waypoints), loading: true }
      : emptyState;
  });

  const latestKeyRef = useRef<string>('');

  useEffect(() => {
    // Terminal statuses: reuse whatever leg was last computed. Don't
    // refetch — the order is done. If the user navigated straight to
    // a delivered order we have no prior result; render empty (the
    // overlay covers the map anyway).
    if (isTerminal) {
      if (lastResultRef.current) {
        setState(lastResultRef.current);
      } else {
        setState(emptyState);
      }
      return;
    }

    latestKeyRef.current = orderKey;
    if (!waypoints || waypoints.length < 2) {
      setState(emptyState);
      return;
    }

    // Same distance gate as `useRoute` — skip the OSRM round-trip on
    // obviously-unrouteable cross-continent inputs so the merchant
    // gets the haversine totals + "Road route unavailable" note
    // immediately instead of staring at the spinner for 30 s.
    const haversineKm = haversineTotalKm(waypoints);
    if (haversineKm > MAX_ROAD_ROUTE_KM) {
      setState({ ...fallbackFromWaypoints(waypoints), loading: false });
      return;
    }

    // Keep any line already on screen while we (re)validate — only fall back
    // to the loading placeholder when there's nothing drawn yet. A re-run
    // triggered by a >110 m driver move (waypointsKey changed, but the stable
    // orderKey cache-hits instantly) must NOT flash the existing line out to
    // "Finding road route…" — that flicker is exactly what the 3 s driver poll
    // used to cause. Stale-while-revalidate: hold the current polyline until
    // the fresh (usually identical) result resolves below.
    setState((prev) =>
      prev.geometry.length > 0
        ? prev
        : { ...fallbackFromWaypoints(waypoints), loading: true },
    );
    const controller = new AbortController();

    // Bounded retry on a degraded / transient-failed fetch — the fix for
    // "the line doesn't show when the map opens / one leg shows and the
    // other doesn't." The Track modal renders TWO legs, each firing its own
    // `fetchRoute` CONCURRENTLY. When Google's SDK isn't up yet they both
    // fall to the public OSRM demo server, which is slow and rate-limits
    // (429): on a cold open one leg gets through and the other comes back
    // degraded. Degraded results are deliberately NOT cached (routing.ts),
    // so without a retry that leg stayed line-less until the next status
    // transition — permanently, from the merchant's point of view. The
    // legacy `useRoute` already retries once; the order-scoped hook did not,
    // which is exactly why the Add-Order wizard map (legacy hook) looked
    // reliable while every order map didn't. Retry a few times with growing
    // backoff, then settle to the "unavailable" note. `legRetryOffsetMs`
    // de-correlates the two legs' retries so they don't hammer OSRM in
    // lockstep and both get 429'd on the same tick.
    const legRetryOffsetMs = leg === 'delivery' ? 700 : 0;
    const RETRY_SCHEDULE_MS = [1500, 3500, 7000].map((d) => d + legRetryOffsetMs);
    let retryHandle: ReturnType<typeof setTimeout> | null = null;
    let retryIndex = 0;

    const scheduleRetry = (): boolean => {
      if (retryIndex >= RETRY_SCHEDULE_MS.length) return false;
      const delay = RETRY_SCHEDULE_MS[retryIndex];
      retryIndex += 1;
      retryHandle = setTimeout(() => {
        if (latestKeyRef.current !== orderKey || controller.signal.aborted) return;
        run();
      }, delay);
      return true;
    };

    const run = (): void => {
      fetchRoute(waypoints, {
        signal: controller.signal,
        cacheKey: orderKey,
        // No TTL while the order is in flight — invalidation happens on
        // status transition (the key changes naturally). The 10-minute
        // terminal TTL is applied later, in the terminal-TTL effect
        // below, via `refreshOrderRouteTtl()`.
      })
        .then((result: RouteResult) => {
          if (latestKeyRef.current !== orderKey) return;
          const snapped = !result.degraded;
          // Only schedule a retry while the result is still degraded AND we
          // have attempts left — a snapped result is done; a genuinely
          // unrouteable one settles after the schedule is exhausted.
          const willRetry = !snapped && scheduleRetry();
          const legs: RouteLeg[] = snapped && result.legs && result.legs.length > 0
            ? result.legs
            : [];
          const next: UseRouteState = {
            geometry: snapped ? result.geometry : [],
            legs,
            distanceKm: result.distanceKm,
            durationMin: result.durationMin,
            // Real traffic ETA when Google returned duration_in_traffic; else
            // free-flow folded through the time-of-day curve. No double-count.
            etaWithTrafficMin: etaMinutesFor(result.durationMin, result.trafficAware),
            trafficAware: !!result.trafficAware,
            snapped,
            walkingSegments: snapped ? buildWalkingSegments(waypoints, result.geometry) : [],
            // Keep the "Finding road route…" note (loading) up while a retry
            // is pending, rather than flashing "unavailable" between attempts.
            loading: willRetry,
            error: snapped || willRetry ? null : 'Road routing unavailable - route line hidden',
          };
          setState(next);
          // Only cache snapped results into the "last good" ref —
          // terminal-state reuse must never replay a degraded fallback.
          if (snapped) {
            lastResultRef.current = next;
            lastCacheKeyRef.current = orderKey;
          }
        })
        .catch((err) => {
          if (latestKeyRef.current !== orderKey) return;
          // Bail ONLY on our own teardown abort. fetchRoute de-dupes concurrent
          // callers onto one inflight promise that shares the FIRST caller's
          // signal, so if a sibling (another open map / a StrictMode double-
          // mount) unmounts and aborts, we receive an AbortError we did NOT
          // cause — retry those instead of settling line-less.
          if (err?.name === 'AbortError' && controller.signal.aborted) return;
          // Transient network / foreign-abort failure — retry on the same
          // schedule before surfacing the error, so a single flaky fetch on
          // open doesn't leave the leg line-less.
          const willRetry = scheduleRetry();
          setState({
            ...fallbackFromWaypoints(waypoints),
            loading: willRetry,
            error: willRetry ? null : (err?.message ?? 'Routing failed'),
          });
        });
    };

    run();

    return () => {
      controller.abort();
      if (retryHandle != null) clearTimeout(retryHandle);
    };
  }, [orderKey, waypointsKey, isTerminal]);

  // ── Deviation watchdog ──────────────────────────────────────────
  //
  // If the driver wanders >500 m off the cached polyline for >60 s
  // continuously, force a refetch with the driver's actual current
  // position. Resets the timer the moment the driver returns to
  // within the threshold so brief detours don't cascade into an
  // unnecessary OSRM call.
  //
  // Only meaningful for legs the driver actually travels ALONG — i.e.
  // driver-origin legs (`usesDriverOrigin`): driver→pickup while assigned,
  // driver→customer post-pickup. For those, a driver far from the polyline
  // is a real deviation/reassign. For a warehouse→customer PREVIEW leg while
  // the order is still `assigned`, the driver is inbound to the pickup and is
  // SUPPOSED to be nowhere near that line — treating that as a deviation made
  // the watchdog fire every 60s, calling invalidateOrderRoute() (which nukes
  // BOTH legs) and re-snapping on a loop. That was the merchant-visible bug:
  // the route blinking back to "Finding road route…", one leg resolving before
  // the other ("one shows, one doesn't"), every ~60s. Gating the whole effect
  // on `usesDriverOrigin` (not just the reassign branch below) stops it. This
  // also subsumes the old `status === 'pending'` skip (a pending leg is never
  // driver-origin). Skipped too when geometry is empty (no baseline).
  const deviationStartRef = useRef<number | null>(null);
  useEffect(() => {
    if (!orderId) return;
    if (isTerminal) return;
    if (!usesDriverOrigin) return; // preview leg — a far driver is expected, not a deviation
    if (!driverPosition) return;
    if (state.geometry.length === 0) return;
    const distanceKm = distanceToPolylineKm(driverPosition, state.geometry);
    if (distanceKm <= DEVIATION_DISTANCE_KM) {
      // Inside the corridor — reset the timer.
      deviationStartRef.current = null;
      return;
    }
    // Reassign / teleport: implausibly far from this driver-anchored leg's
    // route. Re-snap NOW (no 60s hold) so the map follows the new driver live.
    // (The effect already returned above for non-driver-origin legs, so a far
    // driver here is always a genuine reassign, never the inbound-to-pickup
    // preview case.)
    if (distanceKm > REASSIGN_DISTANCE_KM) {
      deviationStartRef.current = null;
      invalidateOrderRoute(orderId);
      setRefetchEpoch((n) => n + 1);
      return;
    }
    const now = Date.now();
    if (deviationStartRef.current == null) {
      deviationStartRef.current = now;
      return;
    }
    if (now - deviationStartRef.current >= DEVIATION_HOLD_MS) {
      // Held off-route for the full window — force a refresh.
      // invalidateOrderRoute() clears every entry for this order
      // (both legs across every status component) and the epoch bump
      // produces a fresh cache key for THIS leg so the next fetch is
      // a guaranteed miss. We invalidate the whole order rather than
      // just this leg's entries because a driver wandering off-route
      // makes the planned warehouse→customer leg suspect too — the
      // dispatcher will want both polylines re-snapped from the
      // driver's actual position.
      invalidateOrderRoute(orderId);
      deviationStartRef.current = null;
      setRefetchEpoch((n) => n + 1);
    }
  }, [orderId, status, isTerminal, driverPosition, state.geometry, usesDriverOrigin]);

  // ── Terminal-state TTL ──────────────────────────────────────────
  //
  // When the order transitions into a terminal status, refile the
  // most-recent successful cache entry under a 10-minute TTL so it
  // ages out gracefully instead of squatting in memory for the rest
  // of the dispatcher's session. We don't refetch — the route can't
  // change after the order ends — we just push a fresh `expiresAt`
  // onto the existing entry via `refreshOrderRouteTtl()`. The
  // dispatcher paging through ended orders within the window still
  // gets cache hits; after 10 minutes the entry expires lazily on
  // the next read.
  useEffect(() => {
    if (!isTerminal) return;
    if (!lastCacheKeyRef.current) return;
    refreshOrderRouteTtl(lastCacheKeyRef.current);
  }, [isTerminal]);

  return state;
}
