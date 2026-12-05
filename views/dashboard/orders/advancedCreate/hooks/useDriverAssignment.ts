import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchDrivers, fetchDispatchSettings, isAssignableDriver } from '../../../../../services/drivers';
import { haversineDistanceKm } from '../../../../../services/routing';
import { formatRouteDistance } from '../../../../../utils/formatRouteSummary';
import type { AvailableDriver } from '../../types';
import type {
  StepKey,
  Coordinates,
  OrderType,
  VehicleType,
  DriverAssignmentMode,
  DriverStatusFilter,
  DispatchStrategy,
  DispatchRules,
} from '../types';
import {
  apiDriverToAvailable,
  parseDriverDistance,
  matchesVehiclePreference,
  resolveDriverCoords,
} from '../helpers';
import { isDriverOnline, normalizeDriverStatus } from '../../../../../services/driverStatus';

/**
 * Driver roster + assignment state for the create-order wizard — the
 * four-attempt roster fetch (deferred until the Options step), the
 * auto/manual assignment mode, the recommended/manual driver scoring, and
 * the active-driver resolution. Moved verbatim out of
 * AdvancedCreateOrderView; the deferred-fetch effect keys off the `stepKey`
 * input (identical to the view's `currentStep.key` — both index
 * `STEPS[stepIndex]`).
 */
export function useDriverAssignment({
  stepKey,
  collectionCoords,
  isStorePickup,
  priority,
  orderType,
}: {
  stepKey: StepKey;
  collectionCoords: Coordinates | null;
  isStorePickup: boolean;
  priority: 'normal' | 'high' | 'urgent';
  orderType: OrderType;
}) {
  const [apiDrivers, setApiDrivers] = useState<AvailableDriver[]>([]);
  const [driversLoading, setDriversLoading] = useState(true);
  const [driversError, setDriversError] = useState<string | null>(null);
  const [driverAssignment, setDriverAssignment] = useState<DriverAssignmentMode>('auto');
  const [vehicleType, setVehicleType] = useState<VehicleType | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [driverSearch, setDriverSearch] = useState('');
  const [manualDriverStatusFilter, setManualDriverStatusFilter] = useState<DriverStatusFilter>('all');
  const [dispatchStrategy, setDispatchStrategy] = useState<DispatchStrategy>('best_available');
  const [dispatchRules, setDispatchRules] = useState<DispatchRules>({
    autoAssignNearest: true,
    prioritizeHighestRated: true,
    roundRobin: false,
    respectZoneRestrictions: true,
  });

  // Only real tenant drivers. If the API is still loading or returns empty,
  // the Review step surfaces a "No drivers available" empty state — we never
  // fall back to seeded mock drivers, per the audit.
  const assignmentDrivers = useMemo(() => apiDrivers, [apiDrivers]);

  // Straight-line (haversine) distance from each driver to the pickup, in
  // km — a ranking heuristic, deliberately NOT a road route (quoting OSRM
  // for every roster driver on each keystroke would be wasteful; the road
  // distance/ETA appear once a driver is picked and the route resolves).
  // Falls back to null when either the pickup or the driver lacks coords.
  // Keyed by driver id so the recommended-drivers scorer, the manual list
  // rendering, and the map-marker pulse logic can all read it without
  // recomputing.
  const driverDistanceKm = useMemo(() => {
    const map = new Map<string, number>();
    if (!collectionCoords) return map;
    for (const driver of assignmentDrivers) {
      const dr = resolveDriverCoords(driver);
      if (!dr) continue;
      map.set(driver.id, haversineDistanceKm(dr.coords, collectionCoords));
    }
    return map;
  }, [assignmentDrivers, collectionCoords]);

  // Round-trip-safe formatter — empty string when no live distance is
  // available so the row collapses naturally instead of showing "0 km".
  // Delegates to the shared formatRouteDistance so "850 m" / "3.4 km"
  // render identically to every other distance in the app.
  const formatDriverDistance = (driver: AvailableDriver): string => {
    const km = driverDistanceKm.get(driver.id);
    if (km === undefined || !Number.isFinite(km) || km <= 0) return '';
    return formatRouteDistance(km);
  };

  const recommendedDrivers = useMemo(() => {
    const eligible = assignmentDrivers.filter((d) => isDriverOnline(d.status));
    const matchingDrivers = eligible.filter((driver) => matchesVehiclePreference(driver, vehicleType));
    // Fallback ladder so the picker is never silent when drivers exist:
    //   1. online + vehicle match         (best)
    //   2. online (any vehicle)           (still can dispatch now)
    //   3. any tenant driver              (offline — surfaced so the merchant
    //                                     sees they actually have drivers,
    //                                     just none on shift right now)
    const source = matchingDrivers.length > 0
      ? matchingDrivers
      : eligible.length > 0
        ? eligible
        : assignmentDrivers;
    // Free-and-on-duty scores highest (`available` is the legacy spelling of
    // `online`), then idle (still dispatchable), then busy, then offline.
    const statusWeight: Record<AvailableDriver['status'], number> = { online: 20, available: 20, idle: 14, busy: 8, offline: 0 };
    // Real road distance when we have it; the driver's stale string only as
    // a fallback when the driver record has no coords. `Infinity` keeps
    // unknown distances from artificially scoring well as "near".
    const km = (driver: AvailableDriver) => {
      const real = driverDistanceKm.get(driver.id);
      if (real !== undefined && Number.isFinite(real)) return real;
      const parsed = parseDriverDistance(driver);
      return Number.isFinite(parsed) ? parsed : Infinity;
    };
    const getScore = (driver: AvailableDriver) => {
      let score = statusWeight[driver.status];
      switch (dispatchStrategy) {
        case 'nearest_pickup':
        case 'nearest_dropoff':
          score += Math.max(0, 20 - km(driver) * 4);
          break;
        case 'best_rated':
          score += driver.rating * 5 + driver.onTimeRate / 10;
          break;
        case 'least_busy':
          score += Math.max(0, 15 - driver.activeOrders * 4);
          break;
        case 'best_available':
        default:
          score += Math.max(0, 12 - km(driver) * 2.5);
          score += driver.rating * 2.5 + driver.onTimeRate / 15;
          score += Math.max(0, 8 - driver.activeOrders * 2);
          break;
      }
      if (dispatchRules.respectZoneRestrictions) score += km(driver) < 3.5 ? 4 : 0;
      return score;
    };
    return [...source].sort((left, right) => getScore(right) - getScore(left));
  }, [assignmentDrivers, dispatchRules, dispatchStrategy, vehicleType, driverDistanceKm]);

  const manualDrivers = useMemo(() => {
    const query = driverSearch.trim().toLowerCase();
    // Vehicle preference is a *hint* — if nothing matches, fall back to the
    // full roster so the merchant can always see who they have and override
    // the preference manually.
    const vehicleMatched = vehicleType
      ? (() => {
          const matched = assignmentDrivers.filter((driver) => matchesVehiclePreference(driver, vehicleType));
          return matched.length > 0 ? matched : assignmentDrivers;
        })()
      : assignmentDrivers;
    const statusFiltered = manualDriverStatusFilter === 'all'
      ? vehicleMatched
      : vehicleMatched.filter((driver) => normalizeDriverStatus(driver.status) === manualDriverStatusFilter);
    const searched = query
      ? statusFiltered.filter(
          (driver) =>
            driver.name.toLowerCase().includes(query) ||
            driver.phone.toLowerCase().includes(query) ||
            driver.vehicle.toLowerCase().includes(query),
        )
      : statusFiltered;
    // For time-sensitive orders, surface reliable drivers first: sort by
    // on-time % desc, then by current load asc so nobody gets overloaded.
    if (priority === 'urgent' || priority === 'high') {
      return [...searched].sort((a, b) => {
        if (b.onTimeRate !== a.onTimeRate) return b.onTimeRate - a.onTimeRate;
        return a.activeOrders - b.activeOrders;
      });
    }
    // Otherwise group by status so the merchant sees the most ready drivers
    // first (online → available → idle → busy → offline). Within each group,
    // sort by real road distance to pickup so the nearest rises to the top —
    // matches the map's "nearest highlighted with a pulsing ring" behaviour.
    // Offline drivers are still pickable but render dimmed in the list.
    const STATUS_RANK: Record<string, number> = { online: 0, available: 1, idle: 2, busy: 3, offline: 4 };
    const distFor = (d: AvailableDriver) => driverDistanceKm.get(d.id) ?? Infinity;
    return [...searched].sort((a, b) => {
      const rankDiff = (STATUS_RANK[a.status] ?? 99) - (STATUS_RANK[b.status] ?? 99);
      if (rankDiff !== 0) return rankDiff;
      const distDiff = distFor(a) - distFor(b);
      if (distDiff !== 0) return distDiff;
      return a.activeOrders - b.activeOrders;
    });
  }, [assignmentDrivers, driverSearch, manualDriverStatusFilter, vehicleType, priority, driverDistanceKm]);

  useEffect(() => {
    if (driverAssignment !== 'manual') return;
    if (manualDrivers.length === 0) {
      setSelectedDriverId('');
      return;
    }
    if (!manualDrivers.some((driver) => driver.id === selectedDriverId)) {
      setSelectedDriverId(manualDrivers[0].id);
    }
  }, [driverAssignment, manualDrivers, selectedDriverId]);

  const activeDriver = useMemo(() => {
    // Store pickup is never dispatched to a driver, so there is no active
    // driver to recommend, route to, or show on the review summary.
    if (isStorePickup) return null;
    // "Don't assign" deliberately ships no driver — the order is created
    // unassigned and picked up from the orders board later.
    if (driverAssignment === 'none') return null;
    if (driverAssignment === 'manual') return assignmentDrivers.find((driver) => driver.id === selectedDriverId) ?? null;
    // Auto + scheduled: nobody is pinned at create. Whoever is available
    // NOW says nothing about the scheduled slot — the order is held and
    // the scheduled:release cron auto-assigns shortly before the time.
    // Returning null keeps Review, the map, and the driver_id payload all
    // truthful (no driver sent, dispatch_strategy stays non-manual).
    if (orderType === 'scheduled') return null;
    return recommendedDrivers[0] ?? null;
  }, [assignmentDrivers, driverAssignment, isStorePickup, orderType, recommendedDrivers, selectedDriverId]);

  // Live GPS first; the driver's saved default address is the fallback so
  // the map still has a pin to show before the driver app reports in.
  const driverResolution = useMemo(
    () => (activeDriver ? resolveDriverCoords(activeDriver) : null),
    [activeDriver],
  );
  const driverCoords = driverResolution?.coords ?? null;
  const driverCoordsSource = driverResolution?.source ?? null;

  // Resolve the vehicle icon family from a driver's vehicle string. Lifted
  // out of the marker builder so it's reused for every driver pin we render
  // on the Items step (not just the active one).
  const vehicleIconFamily = (driver: AvailableDriver) => {
    const v = (driver.vehicle ?? '').toLowerCase();
    if (v.includes('bicycle') || v.includes('cycle')) return 'bicycle';
    if (v.includes('motor') || v.includes('bike') || v.includes('scooter')) return 'bike';
    if (v.includes('van')) return 'van';
    if (v.includes('truck')) return 'truck';
    return 'car';
  };

  // Load real drivers so Manual assignment sends an integer id the API
  // validator actually accepts and the Auto recommendation pool reflects
  // who's really online. Deferred until the Options step is visible so the
  // merchant's dashboard doesn't fire 3 parallel API calls on wizard mount
  // (which empirically trips a transient 500 against the deployed API), and
  // a one-shot retry covers truly flaky responses. A Retry button is also
  // rendered next to the error so the user can recover without navigating.
  const loadWizardDrivers = useCallback(async () => {
    setDriversLoading(true);
    setDriversError(null);
    const attempt = async () => {
      // assignable: only drivers who can actually take the order reach the
      // wizard roster (Auto recommendation pool or Manual list) — the backend
      // drops suspended, unverified, and archived accounts in one filter,
      // matching the auto-dispatch candidate pool.
      const { drivers } = await fetchDrivers({ per_page: 100, assignable: true });
      setApiDrivers(drivers.filter(isAssignableDriver).map(apiDriverToAvailable));
    };
    // Four attempts with exponential backoff — covers the transient 500s
    // we see when the deployed API is under load. The previously-loaded list
    // (if any) is preserved across failures so the user can still pick a
    // driver from a cached list while the retry is in flight.
    const delays = [0, 400, 1200, 2500];
    let lastErr: unknown = null;
    for (const delay of delays) {
      if (delay > 0) {
        await new Promise((r) => setTimeout(r, delay));
      }
      try {
        await attempt();
        setDriversError(null);
        setDriversLoading(false);
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    const message = lastErr instanceof Error ? lastErr.message : 'Failed to load drivers.';
    setDriversError(message);
    console.warn('Failed to load drivers for the Add Order wizard after 4 attempts', lastErr);
    setDriversLoading(false);
  }, []);

  // Driver fetch is deliberately deferred until the Options step — that's the
  // first point in the wizard where the merchant actually picks a driver, and
  // we don't want to call the driver location API any earlier (the earlier
  // steps work entirely with pickup + dropoff data). Fires on every entry into
  // Options so the list refreshes if a driver was added in a parallel tab. The
  // driversFetchedRef stays around so the Retry button on the empty-state
  // banner can short-circuit the gating.
  const driversFetchedRef = useRef(false);
  useEffect(() => {
    if (stepKey !== 'options') return;
    driversFetchedRef.current = true;
    void loadWizardDrivers();
  }, [stepKey, loadWizardDrivers]);

  // Hydrate the wizard's driver-assignment default + dispatch rules from the
  // tenant's saved auto-assign settings (the same dispatch_settings the Orders
  // toolbar writes and the backend AutoDispatchService reads at order
  // creation). `auto_assign_nearest` is the master "Auto-assign" toggle: when
  // the merchant turns it OFF the wizard must default to "Don't assign" (create
  // the order unassigned) instead of silently pinning a recommended driver;
  // when ON it defaults to "Auto". Runs once, and never clobbers a mode the
  // operator has already changed by hand (functional update guards the race).
  const dispatchSettingsHydratedRef = useRef(false);
  useEffect(() => {
    if (dispatchSettingsHydratedRef.current) return;
    dispatchSettingsHydratedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const { dispatch_settings } = await fetchDispatchSettings();
        if (cancelled) return;
        setDispatchRules({
          autoAssignNearest: dispatch_settings.auto_assign_nearest,
          prioritizeHighestRated: dispatch_settings.prioritize_highest_rated,
          roundRobin: dispatch_settings.round_robin,
          respectZoneRestrictions: dispatch_settings.respect_zone_restrictions,
        });
        // Master toggle off → default the picker to "Don't assign". Only apply
        // to the untouched initial 'auto' value so we don't override an operator
        // who already switched to Manual/Don't assign before settings loaded.
        if (!dispatch_settings.auto_assign_nearest) {
          setDriverAssignment((prev) => (prev === 'auto' ? 'none' : prev));
        }
        // Rating priority and round-robin are more specific intents than the
        // catch-all "nearest", so they win when both are on; "nearest" maps to
        // the nearest-pickup strategy; otherwise keep best_available.
        const derived: DispatchStrategy = dispatch_settings.prioritize_highest_rated
          ? 'best_rated'
          : dispatch_settings.round_robin
            ? 'least_busy'
            : dispatch_settings.auto_assign_nearest
              ? 'nearest_pickup'
              : 'best_available';
        setDispatchStrategy(derived);
      } catch {
        // Non-fatal — keep the optimistic defaults if settings can't load.
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return {
    apiDrivers, setApiDrivers,
    driversLoading, driversError,
    loadWizardDrivers, driversFetchedRef,
    driverAssignment, setDriverAssignment,
    selectedDriverId, setSelectedDriverId,
    driverSearch, setDriverSearch,
    manualDriverStatusFilter, setManualDriverStatusFilter,
    vehicleType, setVehicleType,
    dispatchStrategy, setDispatchStrategy,
    dispatchRules, setDispatchRules,
    assignmentDrivers,
    driverDistanceKm, formatDriverDistance,
    recommendedDrivers, manualDrivers, activeDriver,
    driverCoords, driverCoordsSource,
    vehicleIconFamily,
  };
}
