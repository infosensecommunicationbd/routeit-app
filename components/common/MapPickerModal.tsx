import React, { useCallback, useEffect, useRef, useState } from 'react';
import MapShell from './MapShell';
import { geocodeAddress, reverseGeocodeCoordinates } from '../../services/geocoding';
import { fetchMerchantSettings } from '../../services/settings';
import { isUsableCoordinate, toUsablePoint } from '../../utils/coordinates';

/**
 * Modal that hosts a center-pin map for picking a single location. Built on
 * top of `MapShell`'s `pinSelection` mode — the map moves freely under a
 * fixed crosshair pin, and "Confirm location" reverse-geocodes the pinned
 * coordinates into an address before returning them to the caller.
 *
 * Used by:
 *   • Add/Edit driver — driver home location
 *   • Add/Edit customer — per-address pin (default + extra addresses)
 *   • Add new order — pickup/dropoff selection
 *
 * Any new "pick one location" flow should reuse this rather than inlining
 * its own map + pin handling. `pinType` controls the marker color so the
 * picker matches whichever flow it's embedded in (pickup = green, dropoff
 * = cyan), and `initialAddress` is geocoded on open so the map opens
 * roughly where the user was typing.
 */

// Neutral last-resort center (mid-latitude, prime meridian) — used ONLY when
// there are no caller coords, no typed/geocoded address, and no merchant
// warehouse to derive from. Was hardcoded to Cambodia, which biased a blind
// pin-drop to the wrong country; a neutral world view avoids that.
const DEFAULT_CENTER = { lat: 20, lng: 0 };

export interface MapPickerResult {
  lat: number;
  lng: number;
  /** Reverse-geocoded label for the pinned point. Always populated — falls
   *  back to a coordinate string when reverse geocoding can't resolve a
   *  human-readable address. */
  address: string;
}

interface MapPickerModalProps {
  open: boolean;
  /** Title shown in the picker banner. */
  title?: string;
  /** Initial center for the map. Either prop name works — `initialPoint` is
   *  preferred by callers that already track lat/lng explicitly. */
  initialPoint?: { lat: number; lng: number } | null;
  initialCenter?: { lat: number; lng: number } | null;
  /** Optional address to geocode and use as the starting pin when no coords
   *  are supplied — keeps the "Pin on map" flow contextual. */
  initialAddress?: string | null;
  /** Marker color/style. Pickup = green, dropoff = cyan. Omit it when the
   *  picker is pinning neither — an address form reached through
   *  `MapModalProvider` (a saved address, a driver's home, a branch): the
   *  marker keeps the pickup colour, but the search box and the action bar
   *  stop saying "pickup". */
  pinType?: 'pickup' | 'dropoff';
  onCancel: () => void;
  onConfirm: (result: MapPickerResult) => void;
}

const MapPickerModal: React.FC<MapPickerModalProps> = ({
  open,
  title = 'Pin location',
  initialPoint,
  initialCenter,
  initialAddress,
  pinType,
  onCancel,
  onConfirm,
}) => {
  // A caller's seed coordinates are only a seed if they point somewhere. An
  // order carrying 0,0 used to open this picker over the Gulf of Guinea with
  // a confirmed-looking pin already dropped; treating it as no seed at all
  // sends the effect below down the "derive a sensible start" path instead.
  const seed = initialPoint ?? initialCenter ?? null;
  const startPoint = seed && isUsableCoordinate(seed.lat, seed.lng) ? seed : null;
  const [center, setCenter] = useState<{ lat: number; lng: number }>(startPoint || DEFAULT_CENTER);
  const [draft, setDraft] = useState<{ lat: number; lng: number } | null>(startPoint);
  const [draftAddress, setDraftAddress] = useState<string>('');
  const [isResolving, setIsResolving] = useState(false);
  const reverseRequestRef = useRef(0);

  const resolveAddressFor = useCallback(async (point: { lat: number; lng: number }) => {
    const requestId = ++reverseRequestRef.current;
    setIsResolving(true);
    try {
      const label = await reverseGeocodeCoordinates(point);
      if (reverseRequestRef.current !== requestId) return;
      setDraftAddress(label || `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`);
    } catch {
      if (reverseRequestRef.current !== requestId) return;
      setDraftAddress(`${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`);
    } finally {
      if (reverseRequestRef.current === requestId) setIsResolving(false);
    }
  }, []);

  // When the modal opens we re-derive the starting center. Resolution
  // order, in priority:
  //   1. Explicit `initialPoint` / `initialCenter` coords (the caller
  //      already knows where the user wants to start).
  //   2. Geocoded `initialAddress` text (the user typed something into
  //      the form before clicking pin-on-map).
  //   3. The merchant's default warehouse from Settings — its lat/lng if
  //      saved, else its address geocoded — so a fresh pin lands near
  //      where the merchant actually ships from rather than the
  //      hard-coded fallback in Cambodia.
  //   4. DEFAULT_CENTER as the last-resort fallback.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    if (startPoint) {
      setCenter(startPoint);
      setDraft(startPoint);
      void resolveAddressFor(startPoint);
      return;
    }
    if (initialAddress?.trim()) {
      void (async () => {
        const result = await geocodeAddress(initialAddress.trim()).catch(() => null);
        if (cancelled) return;
        const point = result ? toUsablePoint(result.lat, result.lng) : null;
        if (result && point) {
          setCenter(point);
          setDraft(point);
          setDraftAddress(result.displayName);
        }
      })();
      return () => { cancelled = true; };
    }
    // No caller-supplied seed — fall back to the merchant warehouse so
    // the modal opens near the configured shipping origin instead of
    // the hard-coded DEFAULT_CENTER. Failures here are silent (network
    // error, customer/anon context where settings don't apply); the
    // map just stays on DEFAULT_CENTER and the user can still pin
    // wherever they want.
    setDraft(null);
    setDraftAddress('');
    void (async () => {
      try {
        const settings = await fetchMerchantSettings();
        if (cancelled) return;
        const locations = settings.locations ?? [];
        const active = locations.filter((l) => l.is_active !== false && (l.address ?? '').trim().length > 0);
        const warehouse = active.find((l) => l.is_default) ?? active[0] ?? null;
        if (!warehouse) return;
        // A branch saved without a real pin (0,0 in the column) must fall
        // through to geocoding its address rather than anchoring the picker
        // on the ocean.
        const point = toUsablePoint(warehouse.latitude, warehouse.longitude);
        if (point) {
          setCenter(point);
          setDraft(point);
          void resolveAddressFor(point);
          return;
        }
        const addr = (warehouse.address ?? '').trim();
        if (!addr) return;
        const geocoded = await geocodeAddress(addr).catch(() => null);
        if (cancelled || !geocoded) return;
        const geocodedPoint = toUsablePoint(geocoded.lat, geocoded.lng);
        if (!geocodedPoint) return;
        setCenter(geocodedPoint);
        setDraft(geocodedPoint);
        setDraftAddress(geocoded.displayName || addr);
      } catch {
        /* keep DEFAULT_CENTER fallback */
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleMoveEnd = useCallback((point: { lat: number; lng: number }) => {
    setDraft(point);
    void resolveAddressFor(point);
  }, [resolveAddressFor]);

  const handleConfirm = () => {
    if (!draft) return;
    onConfirm({
      address: draftAddress.trim() || `${draft.lat.toFixed(5)}, ${draft.lng.toFixed(5)}`,
      lat: draft.lat,
      lng: draft.lng,
    });
  };

  if (!open) return null;

  return (
    // Full-screen overlay — the picker now fills the viewport so the
    // map gets every available pixel. Earlier this was a centred
    // 80vh × max-w-5xl card with a backdrop, but that left a noisy
    // grey frame around a too-small map and made fine-pin work hard
    // on laptop displays. The header strip up top still owns the
    // title + close affordance.
    <div className="fixed inset-0 z-[2200] flex flex-col bg-white">
      <div className="border-b border-gray-100 px-5 py-3 flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-[14px] font-semibold text-gray-900">{title}</h2>
          <p className="text-[11px] text-gray-500">Move the map to your location, then confirm.</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          aria-label="Close pin map"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="flex-1 relative">
        <MapShell
          center={center}
          // Street level once there is somewhere to look at. Still sitting on
          // the last-resort centre means nothing is known about the place, and
          // street level there is a blank patch of desert — open on the world
          // so the first thing the user sees is a map they can aim.
          zoom={center === DEFAULT_CENTER ? 2 : 14}
          interactive
          layerToggle={false}
          wrapperClassName="absolute inset-0"
          // Search-on-map + GPS recenter mirror what the Add-Order
          // wizard offers in pin mode. Both feed the picker draft so
          // the user can search for an address (or hit GPS) and have
          // the crosshair jump there before confirming.
          searchBar={{
            placeholder: pinType ? undefined : 'Search for an address…',
            // Mirror the confirmed pin address into the search box so it never
            // shows the stale forward-search text while the footer shows the
            // reverse-geocoded pin (the "different data in different places"
            // report). `draftAddress` is exactly what the footer renders.
            syncedValue: draftAddress,
            onPick: (point) => {
              const target = toUsablePoint(point.lat, point.lng);
              if (!target) return;
              setCenter(target);
              setDraft(target);
              if (point.displayName) {
                setDraftAddress(point.displayName);
              } else {
                void resolveAddressFor(target);
              }
            },
          }}
          myLocation={{
            onPick: (point) => {
              setCenter(point);
              setDraft(point);
              void resolveAddressFor(point);
            },
          }}
          pinSelection={{
            type: pinType ?? 'pickup',
            locationLabel: pinType ? undefined : 'Pinned location',
            title,
            address: draftAddress,
            coordinatesLabel: draft ? `${draft.lat.toFixed(5)}, ${draft.lng.toFixed(5)}` : '',
            loading: isResolving,
            hasDraft: !!draft,
            locked: draft,
            // The modal header already shows the same title + subtitle,
            // so suppress MapShell's floating in-map banner to avoid
            // duplicating the copy directly on top of the map.
            hideTitleBanner: true,
            onMoveEnd: handleMoveEnd,
            onConfirm: handleConfirm,
            onCancel: onCancel,
          }}
        />
      </div>
    </div>
  );
};

export default MapPickerModal;
