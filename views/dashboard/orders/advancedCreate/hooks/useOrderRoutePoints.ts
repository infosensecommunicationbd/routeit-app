import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { geocodeAddress, reverseGeocodeCoordinates, type GeocodeBias } from '../../../../../services/geocoding';
import { fetchMerchantSettings } from '../../../../../services/settings';
import { optimizeStops, computeTotal } from '../../../../../utils/optimizeStops';
import type {
  StepKey,
  Coordinates,
  MapSelectionTarget,
  TenantLocationOption,
  AddressPoint,
  LocationSyncState,
  AddressUpdateHandler,
} from '../types';
import {
  emptyAddressPoint,
  createIdleLocationSyncState,
  normalizeAddressText,
  resolvePointCoordinates,
  formatCoordinateLabel,
} from '../helpers';
import { isUsableCoordinate } from '../../../../../utils/coordinates';

/**
 * Route-points state for the create-order wizard — the pickup/collection
 * point, the dropoff stops, the tenant warehouse hydration, the
 * pickup/dropoff geocode-sync state machines (with their request-counter
 * refs — the async-cancellation mechanism), the map drag/pin write paths,
 * and the multi-stop optimizer. Moved verbatim out of
 * AdvancedCreateOrderView; the pin-session (map selection) state stays in
 * the view, so `removeDropoff` receives `setMapSelectionTarget` to keep its
 * index-shift cleanup intact.
 */
export function useOrderRoutePoints({
  stepKey,
  isStorePickup,
  setMapSelectionTarget,
}: {
  stepKey: StepKey;
  isStorePickup: boolean;
  setMapSelectionTarget: Dispatch<SetStateAction<MapSelectionTarget | null>>;
}) {
  // Pickup starts blank — we hydrate it from the tenant's warehouse list
  // below. That way we never accidentally create orders with a seeded mock
  // address; if the merchant has no saved locations the fields stay empty
  // and the user is forced to enter one (or mark on the map).
  const [collectionFrom, setCollectionFrom] = useState<AddressPoint>(() => emptyAddressPoint());
  const [tenantLocations, setTenantLocations] = useState<TenantLocationOption[]>([]);
  const [pickupLocationId, setPickupLocationId] = useState<number | string | null>(null);
  const [deliverTo, setDeliverTo] = useState<AddressPoint[]>([emptyAddressPoint()]);
  // Pickup is usually the merchant's own location, so its card starts
  // collapsed (summary only) on the Customer step to reduce clutter.
  const [pickupExpanded, setPickupExpanded] = useState(false);
  const [pickupLocationSync, setPickupLocationSync] = useState<LocationSyncState>(createIdleLocationSyncState());
  const [dropoffLocationSync, setDropoffLocationSync] = useState<Record<string, LocationSyncState>>({});
  const pickupSyncRequestRef = useRef(0);
  const dropoffSyncRequestRef = useRef<Record<string, number>>({});

  const updateCollectionFrom: AddressUpdateHandler = (field, value) => {
    setCollectionFrom((prev) => ({ ...prev, [field]: value }));
  };

  const updateDeliverTo = <K extends keyof AddressPoint>(index: number, field: K, value: AddressPoint[K]) => {
    setDeliverTo((prev) => prev.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)));
  };

  const updateDropoffById = (pointId: string, updater: (point: AddressPoint) => AddressPoint) => {
    setDeliverTo((prev) => prev.map((point) => (point.id === pointId ? updater(point) : point)));
  };

  const setDropoffLocationSyncState = (pointId: string, nextState: LocationSyncState) => {
    setDropoffLocationSync((prev) => ({ ...prev, [pointId]: nextState }));
  };

  const bumpPickupSyncRequest = () => ++pickupSyncRequestRef.current;

  const bumpDropoffSyncRequest = (pointId: string) => {
    const nextRequest = (dropoffSyncRequestRef.current[pointId] ?? 0) + 1;
    dropoffSyncRequestRef.current[pointId] = nextRequest;
    return nextRequest;
  };

  const addDropoff = () => {
    const nextDropoff = emptyAddressPoint();
    setDeliverTo((prev) => [...prev, nextDropoff]);
  };

  /**
   * Reorder a dropoff — the stop's position in `deliverTo` IS its visit order
   * (the cards read "Drop-off 1, 2, …"), so moving it here is what renumbers
   * the route. Driven by the up/down arrows and drag-and-drop on the Customer
   * step. The map-selection target is remapped through the same permutation so
   * an in-progress "pick on map" keeps pointing at the stop the user started.
   */
  const moveDropoff = (from: number, to: number) => {
    if (from === to) return;
    if (from < 0 || to < 0 || from >= deliverTo.length || to >= deliverTo.length) return;
    setDeliverTo((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setMapSelectionTarget((prev) => {
      if (!prev || prev.type !== 'dropoff') return prev;
      const order = deliverTo.map((_, i) => i);
      const [m] = order.splice(from, 1);
      order.splice(to, 0, m);
      const nextIndex = order.indexOf(prev.index);
      return nextIndex < 0 ? prev : { type: 'dropoff', index: nextIndex };
    });
  };

  const removeDropoff = (index: number) => {
    const removedPointId = deliverTo[index]?.id;
    if (removedPointId) {
      setDropoffLocationSync((current) => {
        const next = { ...current };
        delete next[removedPointId];
        return next;
      });
      delete dropoffSyncRequestRef.current[removedPointId];
    }
    setDeliverTo((prev) => (prev.length <= 1 ? prev : prev.filter((_, itemIndex) => itemIndex !== index)));
    setMapSelectionTarget((prev) => {
      if (!prev || prev.type !== 'dropoff') return prev;
      if (prev.index === index) return null;
      return prev.index > index ? { type: 'dropoff', index: prev.index - 1 } : prev;
    });
  };

  const handlePickupAddressChange = (value: string) => {
    bumpPickupSyncRequest();
    setPickupLocationSync(createIdleLocationSyncState());
    // Typing over a saved store's address makes this a one-off pickup: drop the
    // store link and its auto-filled name / phone, so the order is no longer
    // treated as collected at that branch (and the map pin reads "Pickup").
    const savedAddress = pickupLocationId != null
      ? tenantLocations.find((l) => String(l.id) === String(pickupLocationId))?.address
      : null;
    const leavesSavedStore = savedAddress != null && value.trim() !== savedAddress.trim();
    if (leavesSavedStore) setPickupLocationId(null);
    setCollectionFrom((prev) => ({
      ...prev,
      address: value,
      ...(leavesSavedStore ? { fullName: '', phone: '' } : {}),
      coords: prev.locationSource === 'geocoded' ? null : prev.coords,
      locationSource: prev.locationSource === 'geocoded' ? null : prev.locationSource,
    }));
  };

  const handleDropoffAddressChange = (pointId: string, value: string) => {
    bumpDropoffSyncRequest(pointId);
    setDropoffLocationSyncState(pointId, createIdleLocationSyncState());
    updateDropoffById(pointId, (prev) => ({
      ...prev,
      address: value,
      coords: prev.locationSource === 'geocoded' ? null : prev.coords,
      locationSource: prev.locationSource === 'geocoded' ? null : prev.locationSource,
    }));
  };

  const clearPickupExactPin = () => {
    bumpPickupSyncRequest();
    setPickupLocationSync(createIdleLocationSyncState());
    setCollectionFrom((prev) => ({ ...prev, coords: null, locationSource: null }));
  };

  const clearDropoffExactPin = (pointId: string) => {
    bumpDropoffSyncRequest(pointId);
    setDropoffLocationSyncState(pointId, createIdleLocationSyncState());
    updateDropoffById(pointId, (prev) => ({ ...prev, coords: null, locationSource: null }));
  };

  // Soft region bias for the forward geocoder — a viewbox around the merchant's
  // default warehouse. It nudges an ambiguous local street ("900 E 1st St")
  // toward the merchant's area so it doesn't resolve to a same-named street in
  // the wrong region, but it never excludes a far result: a merchant can ship
  // internationally, and the address text (its named city/country) wins.
  const geocodeBias = useMemo<GeocodeBias | undefined>(() => {
    const wh = tenantLocations.find((l) => l.isDefault) ?? tenantLocations[0];
    if (!wh || wh.latitude == null || wh.longitude == null) return undefined;
    const PAD = 3; // ~330 km box — biases ranking (bounded=0), not a hard cut
    return {
      viewbox: [wh.longitude - PAD, wh.latitude - PAD, wh.longitude + PAD, wh.latitude + PAD],
    };
  }, [tenantLocations]);

  // `addressOverride` lets callers (saved-location dropdown, mount hydration)
  // geocode an address that was just set programmatically, without waiting
  // for the closure to capture the new state.
  const syncPickupAddressToMap = async (addressOverride?: string) => {
    const sourceAddress = addressOverride ?? collectionFrom.address;
    const normalizedAddress = normalizeAddressText(sourceAddress);
    const previousSource = collectionFrom.locationSource;

    if (!normalizedAddress) {
      if (previousSource === 'geocoded') {
        setCollectionFrom((prev) => ({ ...prev, coords: null, locationSource: null }));
      }
      setPickupLocationSync(createIdleLocationSyncState());
      return;
    }

    const requestId = bumpPickupSyncRequest();
    setPickupLocationSync({ status: 'loading', message: 'Updating the map from the typed address.' });

    try {
      const result = await geocodeAddress(normalizedAddress, undefined, geocodeBias);
      if (pickupSyncRequestRef.current !== requestId) return;

      if (!result) {
        if (previousSource === 'geocoded') {
          setCollectionFrom((prev) =>
            normalizeAddressText(prev.address).toLowerCase() === normalizedAddress.toLowerCase()
              ? { ...prev, coords: null, locationSource: null }
              : prev,
          );
        }
        setPickupLocationSync({
          status: 'error',
          message:
            previousSource === 'map'
              ? 'Could not match the typed address, so the existing pin was kept.'
              : 'Could not match this address on the map yet.',
        });
        return;
      }

      setCollectionFrom((prev) =>
        normalizeAddressText(prev.address).toLowerCase() === normalizedAddress.toLowerCase()
          ? {
              ...prev,
              coords: { lat: result.lat, lng: result.lng },
              locationSource: 'geocoded',
            }
          : prev,
      );
      if (result.approximate) {
        setPickupLocationSync({
          status: 'approximate',
          message: result.matchedQuery
            ? `Approximate location - matched "${result.matchedQuery}". Use Pin on map for an exact spot.`
            : 'Approximate location - verify, or use Pin on map for an exact spot.',
        });
      } else {
        setPickupLocationSync({ status: 'success', message: 'Map updated from the typed address.' });
      }
    } catch (error) {
      if (pickupSyncRequestRef.current !== requestId) return;
      console.error('Failed to geocode pickup address', error);
      setPickupLocationSync({
        status: 'error',
        message: 'Address lookup is unavailable right now. You can still place it on the map.',
      });
    }
  };

  const syncDropoffAddressToMap = async (pointId: string, addressOverride?: string) => {
    const currentPoint = deliverTo.find((point) => point.id === pointId);
    if (!currentPoint && addressOverride === undefined) return;

    const sourceAddress = addressOverride ?? currentPoint!.address;
    const normalizedAddress = normalizeAddressText(sourceAddress);
    const previousSource = currentPoint?.locationSource ?? null;

    if (!normalizedAddress) {
      if (previousSource === 'geocoded') {
        updateDropoffById(pointId, (prev) => ({ ...prev, coords: null, locationSource: null }));
      }
      setDropoffLocationSyncState(pointId, createIdleLocationSyncState());
      return;
    }

    const requestId = bumpDropoffSyncRequest(pointId);
    setDropoffLocationSyncState(pointId, { status: 'loading', message: 'Updating the map from the typed address.' });

    try {
      const result = await geocodeAddress(normalizedAddress, undefined, geocodeBias);
      if (dropoffSyncRequestRef.current[pointId] !== requestId) return;

      if (!result) {
        if (previousSource === 'geocoded') {
          updateDropoffById(pointId, (prev) =>
            normalizeAddressText(prev.address).toLowerCase() === normalizedAddress.toLowerCase()
              ? { ...prev, coords: null, locationSource: null }
              : prev,
          );
        }
        setDropoffLocationSyncState(pointId, {
          status: 'error',
          message:
            previousSource === 'map'
              ? 'Could not match the typed address, so the existing pin was kept.'
              : 'Could not match this address on the map yet.',
        });
        return;
      }

      updateDropoffById(pointId, (prev) =>
        normalizeAddressText(prev.address).toLowerCase() === normalizedAddress.toLowerCase()
          ? {
              ...prev,
              coords: { lat: result.lat, lng: result.lng },
              locationSource: 'geocoded',
            }
          : prev,
      );
      if (result.approximate) {
        setDropoffLocationSyncState(pointId, {
          status: 'approximate',
          message: result.matchedQuery
            ? `Approximate location - matched "${result.matchedQuery}". Use Pin on map for an exact spot.`
            : 'Approximate location - verify, or use Pin on map for an exact spot.',
        });
      } else {
        setDropoffLocationSyncState(pointId, { status: 'success', message: 'Map updated from the typed address.' });
      }
    } catch (error) {
      if (dropoffSyncRequestRef.current[pointId] !== requestId) return;
      console.error(`Failed to geocode dropoff address for ${pointId}`, error);
      setDropoffLocationSyncState(pointId, {
        status: 'error',
        message: 'Address lookup is unavailable right now. You can still place it on the map.',
      });
    }
  };

  // Pickup coords and per-stop dropoff coords. Declared before the driver
  // distance map so `driverDistanceKm` can read pickup coords directly.
  const collectionCoords = useMemo(() => resolvePointCoordinates(collectionFrom), [collectionFrom]);
  const dropoffPreview = useMemo(
    () =>
      deliverTo.map((point) => ({
        point,
        coords: resolvePointCoordinates(point),
      })),
    [deliverTo],
  );

  // Drag-end handler for the pickup pin. Reverse-geocodes the dropped
  // location, then commits the new coords + address into `collectionFrom`.
  // Mirrors the `confirmPinSession` write path but skips the draft step
  // so the merchant sees the pin update instantly when they let go.
  // Declared above `mapMarkers` because it's referenced in the marker
  // factory's dependency array.
  const handlePickupDragEnd = useCallback(
    (point: { lat: number; lng: number }) => {
      const requestId = bumpPickupSyncRequest();
      setCollectionFrom((prev) => ({
        ...prev,
        coords: point,
        locationSource: 'map',
      }));
      setPickupLocationSync({ status: 'loading', message: 'Resolving address…' });
      void (async () => {
        try {
          const resolved = await reverseGeocodeCoordinates(point);
          if (pickupSyncRequestRef.current !== requestId) return;
          setCollectionFrom((prev) => ({
            ...prev,
            address: resolved || prev.address || `Pinned pickup (${formatCoordinateLabel(point)})`,
          }));
          setPickupLocationSync({
            status: 'success',
            message: resolved ? 'Address filled from the map pin.' : 'Pin saved.',
          });
        } catch {
          if (pickupSyncRequestRef.current !== requestId) return;
          setPickupLocationSync({
            status: 'success',
            message: 'Pin saved. Add address details if needed.',
          });
        }
      })();
    },
    [],
  );

  // Drag-end handler for a dropoff pin (identified by id, since indices
  // shift when stops are reordered or removed mid-drag).
  const handleDropoffDragEnd = useCallback(
    (pointId: string, point: { lat: number; lng: number }) => {
      const requestId = bumpDropoffSyncRequest(pointId);
      updateDropoffById(pointId, (prev) => ({
        ...prev,
        coords: point,
        locationSource: 'map',
      }));
      setDropoffLocationSyncState(pointId, { status: 'loading', message: 'Resolving address…' });
      void (async () => {
        try {
          const resolved = await reverseGeocodeCoordinates(point);
          if (dropoffSyncRequestRef.current[pointId] !== requestId) return;
          updateDropoffById(pointId, (prev) => ({
            ...prev,
            address: resolved || prev.address || `Pinned dropoff (${formatCoordinateLabel(point)})`,
          }));
          setDropoffLocationSyncState(pointId, {
            status: 'success',
            message: resolved ? 'Address filled from the map pin.' : 'Pin saved.',
          });
        } catch {
          if (dropoffSyncRequestRef.current[pointId] !== requestId) return;
          setDropoffLocationSyncState(pointId, {
            status: 'success',
            message: 'Pin saved. Add address details if needed.',
          });
        }
      })();
    },
    [],
  );

  // Multi-stop optimizer — runs only when the merchant has at least 2
  // pinned dropoffs. Priority-aware: `urgent` and `high` stops anchor at
  // the front of the order in their original relative order, then the
  // remaining `normal` stops slot in via nearest-neighbour from the
  // last priority stop (or the warehouse when nothing is high-pri). The
  // pill UI shows "Optimal order" when current matches optimal,
  // "Save X km" otherwise.
  const optimizerSummary = useMemo(() => {
    if (!collectionCoords) return null;
    const pinned = deliverTo
      .map((stop, index) => ({ stop, index, coords: stop.coords }))
      .filter((entry): entry is { stop: AddressPoint; index: number; coords: Coordinates } => !!entry.coords);
    if (pinned.length < 2) return null;

    // Split by destination priority — numbered stops are visited in ascending
    // order (Priority 1 first, then 2, 3…) at the front of the run; "Auto"
    // stops (no number) get reordered by nearest-neighbour from wherever the
    // numbered block ends (warehouse if nothing's numbered).
    const priorityFirst = pinned
      .slice()
      .filter((p) => typeof p.stop.priority === 'number')
      .sort((a, b) => (a.stop.priority as number) - (b.stop.priority as number));
    const normalStops = pinned.filter((p) => typeof p.stop.priority !== 'number');

    // Anchor for the nearest-neighbour pass: the last priority stop, or
    // the warehouse when the priority block is empty.
    const optAnchor: Coordinates = priorityFirst.length > 0
      ? priorityFirst[priorityFirst.length - 1].coords
      : collectionCoords;

    let normalOrdered: typeof normalStops = normalStops;
    if (normalStops.length >= 2) {
      const result = optimizeStops(optAnchor, normalStops.map((p) => p.coords));
      normalOrdered = result.indexOrder.map((i) => normalStops[i]);
    }

    const reorderedIndices = [
      ...priorityFirst.map((p) => p.index),
      ...normalOrdered.map((p) => p.index),
    ];
    const orderedAll: Coordinates[] = [
      ...priorityFirst.map((p) => p.coords),
      ...normalOrdered.map((p) => p.coords),
    ];
    const currentTotalKm = computeTotal(collectionCoords, pinned.map((p) => p.coords));
    const optimizedTotalKm = computeTotal(collectionCoords, orderedAll);
    const savedKm = currentTotalKm - optimizedTotalKm;
    const orderedSameAsInput = reorderedIndices.every((idx, i) => idx === pinned[i].index);
    return {
      reorderedIndices,
      currentTotalKm,
      optimizedTotalKm,
      savedKm,
      isOptimal: orderedSameAsInput || savedKm < 0.05,
    };
  }, [collectionCoords, deliverTo]);

  const handleOptimizeStops = useCallback(() => {
    if (!optimizerSummary) return;
    const targetIndices = optimizerSummary.reorderedIndices;
    setDeliverTo((prev) => {
      // Reorder the pinned subset; leave unpinned stops at the tail in
      // their original relative order so partial input still works.
      const pinned = prev
        .map((stop, index) => ({ stop, index }))
        .filter((entry) => !!entry.stop.coords);
      const unpinned = prev.filter((stop) => !stop.coords);
      const indexToOrdinal = new Map<number, number>();
      targetIndices.forEach((origIdx, ordinal) => indexToOrdinal.set(origIdx, ordinal));
      const sortedPinned = pinned
        .slice()
        .sort((a, b) => (indexToOrdinal.get(a.index) ?? 0) - (indexToOrdinal.get(b.index) ?? 0))
        .map((entry) => entry.stop);
      return [...sortedPinned, ...unpinned];
    });
  }, [optimizerSummary]);

  // Auto-apply the optimised order the first time the merchant lands on
  // Options — they explicitly want the wizard to "calculate the closest
  // near the warehouse" without an extra click. Only fires once per step
  // entry (tracked by ref) and only when there's actual savings, so we
  // never noisily reorder an already-optimal route. Priority stops keep
  // their position because the optimiser already anchors them at the
  // front.
  const autoOptimizedOnceRef = useRef(false);
  useEffect(() => {
    if (stepKey !== 'options') {
      autoOptimizedOnceRef.current = false;
      return;
    }
    if (autoOptimizedOnceRef.current) return;
    if (!optimizerSummary || optimizerSummary.isOptimal) return;
    autoOptimizedOnceRef.current = true;
    handleOptimizeStops();
  }, [stepKey, optimizerSummary, handleOptimizeStops]);

  // Store pickup: the customer collects at the store, so the order's single
  // dropoff IS the store (pickup) location. Mirror the pickup point's address
  // and coords into one dropoff and collapse any extra stops — keeps the route
  // map, validation, and the persisted dropoff all pointing at the store
  // without the merchant entering a customer location.
  useEffect(() => {
    if (!isStorePickup) return;
    setDeliverTo((prev) => {
      const first = prev[0] ?? emptyAddressPoint();
      const sameAddress = first.address === collectionFrom.address;
      const sameCoords = (first.coords?.lat ?? null) === (collectionFrom.coords?.lat ?? null)
        && (first.coords?.lng ?? null) === (collectionFrom.coords?.lng ?? null);
      if (prev.length === 1 && sameAddress && sameCoords) return prev;
      return [{
        ...first,
        address: collectionFrom.address,
        coords: collectionFrom.coords,
        locationSource: collectionFrom.locationSource,
      }];
    });
  }, [isStorePickup, collectionFrom.address, collectionFrom.coords, collectionFrom.locationSource]);

  // Load pickup identity from the merchant. Preference order:
  //   1. Default warehouse from tenant_locations (multi-location merchants)
  //   2. First active warehouse
  //   3. The merchant profile's own business address (for single-site merchants
  //      who haven't created a separate warehouse record) — this is the real
  //      merchant data from /platform/merchant/settings.profile
  // The fields only ever stay blank if the merchant has no saved profile at
  // all, in which case the user has to type one — never an invented mock.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const settings = await fetchMerchantSettings();
        if (cancelled) return;
        const raw = settings.locations ?? [];
        const mapped: TenantLocationOption[] = raw
          .map((loc) => ({
            id: loc.id ?? '',
            name: loc.name ?? 'Warehouse',
            address: loc.address ?? '',
            phone: loc.phone ?? null,
            latitude: loc.latitude != null ? Number(loc.latitude) : null,
            longitude: loc.longitude != null ? Number(loc.longitude) : null,
            locationType: loc.location_type ?? 'warehouse',
            isDefault: Boolean(loc.is_default),
            isActive: loc.is_active !== false,
          }))
          .filter((l) => l.isActive && l.address.trim().length > 0);
        setTenantLocations(mapped);

        if (collectionFrom.address.trim()) {
          return; // user already started typing, don't clobber
        }

        // If the merchant has NO warehouse rows but DOES have a profile
        // address set (the Settings → Business profile address), synthesize
        // a single "Business address" option so the dropdown still renders
        // with something useful. Always-visible dropdown lets the user see
        // their saved identity at a glance and switch to a custom address.
        let pickable = mapped;
        if (pickable.length === 0 && settings.profile.address) {
          pickable = [{
            id: 'profile',
            name: settings.profile.business_name || 'Business address',
            address: settings.profile.address,
            phone: settings.profile.phone ?? null,
            latitude: null,
            longitude: null,
            locationType: 'warehouse',
            isDefault: true,
            isActive: true,
          }];
          setTenantLocations(pickable);
        }

        const warehouse = pickable.find((l) => l.isDefault) ?? pickable[0];
        if (warehouse) {
          // 0,0 counts as "no coords" so the address is re-geocoded below.
          const hasCoords = isUsableCoordinate(warehouse.latitude, warehouse.longitude);
          setPickupLocationId(warehouse.id);
          setCollectionFrom((prev) => ({
            ...prev,
            address: warehouse.address,
            fullName: settings.profile.business_name || warehouse.name,
            phone: warehouse.phone ?? settings.profile.phone ?? '',
            email: settings.profile.email ?? '',
            coords: hasCoords ? { lat: warehouse.latitude!, lng: warehouse.longitude! } : null,
            locationSource: hasCoords ? 'geocoded' : null,
          }));
          // Default warehouse came back without coords — geocode the address
          // so the pickup pin renders on the map immediately on mount.
          if (!hasCoords && warehouse.address.trim()) {
            void syncPickupAddressToMap(warehouse.address);
          }
        }
      } catch (err) {
        if (cancelled) return;
        console.warn('Failed to load tenant locations for pickup', err);
      }
    })();
    return () => { cancelled = true; };
    // We only hydrate once per mount — subsequent changes to collectionFrom.address
    // are user edits and shouldn't retrigger the API round-trip.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    collectionFrom, setCollectionFrom,
    tenantLocations,
    pickupLocationId, setPickupLocationId,
    deliverTo, setDeliverTo,
    pickupExpanded, setPickupExpanded,
    pickupLocationSync, setPickupLocationSync,
    dropoffLocationSync, setDropoffLocationSyncState,
    bumpPickupSyncRequest, bumpDropoffSyncRequest,
    updateCollectionFrom, updateDeliverTo, updateDropoffById,
    addDropoff, removeDropoff, moveDropoff,
    handlePickupAddressChange, handleDropoffAddressChange,
    clearPickupExactPin, clearDropoffExactPin,
    geocodeBias,
    syncPickupAddressToMap, syncDropoffAddressToMap,
    collectionCoords, dropoffPreview,
    handlePickupDragEnd, handleDropoffDragEnd,
    optimizerSummary, handleOptimizeStops,
  };
}
