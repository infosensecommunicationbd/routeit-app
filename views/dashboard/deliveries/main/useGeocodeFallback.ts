import { useEffect, useRef, useState } from 'react';
import type { Delivery } from '../../../../data/mockDashboardData';
import { geocodeAddress } from '../../../../services/geocoding';
import type { ResolvedCoords } from './types';

// ─── Client-side geocode fallback ──────────────────────────────────
// Old orders created before the server-side geocoding was added still have
// pickup/dropoff lat=lng=0. We resolve those addresses on the fly via the
// shared Nominatim helper (rate-limited + cached) so the map always plots
// something rather than going blank. Resolved coords get held in a local
// map keyed by delivery id and merged into the marker/route builders.
export function useGeocodeFallback(deliveries: Delivery[]): ResolvedCoords {
  const [resolvedCoords, setResolvedCoords] = useState<ResolvedCoords>({});
  const geocodeQueueRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    let cancelled = false;
    deliveries.forEach((d) => {
      // Skip if we already have / are fetching coords for this delivery.
      if (geocodeQueueRef.current.has(d.id)) return;
      const needsPickup = !(d.pickup.lat && d.pickup.lng) && d.pickup.address;
      const needsDropoff = !(d.dropoff.lat && d.dropoff.lng) && d.dropoff.address;
      if (!needsPickup && !needsDropoff) return;
      geocodeQueueRef.current.add(d.id);
      void (async () => {
        const next: { pickup?: { lat: number; lng: number }; dropoff?: { lat: number; lng: number } } = {};
        try {
          if (needsPickup) {
            const r = await geocodeAddress(d.pickup.address);
            if (r) next.pickup = { lat: r.lat, lng: r.lng };
          }
          if (needsDropoff) {
            const r = await geocodeAddress(d.dropoff.address);
            if (r) next.dropoff = { lat: r.lat, lng: r.lng };
          }
        } catch {
          // The address service was unreachable (not "no match"): forget this
          // delivery so a later refresh tries again instead of leaving it
          // unplotted for the rest of the session.
          geocodeQueueRef.current.delete(d.id);
          return;
        }
        if (cancelled) return;
        if (Object.keys(next).length > 0) {
          setResolvedCoords((prev) => ({ ...prev, [d.id]: next }));
        }
      })();
    });
    return () => { cancelled = true; };
  }, [deliveries]);
  return resolvedCoords;
}
