import { useEffect, useState } from 'react';
import { fetchDriverProfile, resolveDriverProfileAvatarUrl } from '../../../../services/driverApp';
import { toUsablePoint } from '../../../../utils/coordinates';

export interface OwnDriverPosition {
  /** Live browser GPS when available, else the driver's home address from
   *  the driver profile, else null (no pin). */
  position: { lat: number; lng: number } | null;
  /** True while the browser geolocation watch is feeding real coords. */
  isLive: boolean;
  /** Vehicle type from the driver profile — drives the map pin's vehicle
   *  icon/badge. */
  vehicleType: string | null;
  /** Resolved profile photo URL — drives the map pin's photo centre. */
  avatarUrl: string | null;
}

/**
 * The signed-in driver's own position + profile visuals, shared by every
 * driver-side surface that renders or routes from the "You" pin (the
 * deliveries pane map and the dashboard-home Current delivery card).
 * One hook so both surfaces resolve the SAME origin and therefore show
 * the SAME distance/ETA for the same order.
 *
 * Resolution order matches the merchant deliveries view: live GPS
 * (browser geolocation watch) → home address from the driver profile →
 * null.
 */
export const useOwnDriverPosition = (): OwnDriverPosition => {
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [vehicleType, setVehicleType] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Pull the driver's profile: home address as the offline position
  // fallback, plus vehicle type + photo for the pin visuals.
  useEffect(() => {
    let cancelled = false;
    fetchDriverProfile()
      .then((d) => {
        if (cancelled) return;
        setVehicleType(d.vehicle_type ?? 'car');
        setAvatarUrl(resolveDriverProfileAvatarUrl(d.avatar_url));
        // Only seed home as the position if live geolocation hasn't
        // already filled in real coords - never overwrite a live pin
        // with a stale home pin.
        setPosition((prev) => {
          if (prev) return prev;
          // We don't have direct home_lat/lng on the typed DriverProfile
          // here, but the profile payload carries them through the wire -
          // read off the loose response to keep this resilient if the
          // type hasn't been regenerated.
          const home = d as unknown as { home_latitude?: number | null; home_longitude?: number | null };
          // A 0,0 home is a failed geocode, not an address — fall through to
          // "no pin" rather than anchoring the driver in the Gulf of Guinea.
          return toUsablePoint(home.home_latitude, home.home_longitude) ?? prev;
        });
      })
      .catch(() => { /* leave position unset - pin just won't render */ });
    return () => { cancelled = true; };
  }, []);

  // Watch the browser geolocation. When permission is granted we get a
  // live position; flip `isLive` so the pin renders in the online style.
  // Permission denied / no GPS → leave the pin on the home address with
  // the offline style.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        // A 0,0 fix is the device reporting no lock, not a position on the
        // equator — keep whatever we already have and stay non-live.
        const point = toUsablePoint(pos.coords.latitude, pos.coords.longitude);
        if (!point) return;
        setPosition(point);
        setIsLive(true);
      },
      () => {
        // Permission denied or unavailable - keep whatever we already
        // have (home fallback) and mark the pin offline.
        setIsLive(false);
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );
    return () => { navigator.geolocation.clearWatch(watchId); };
  }, []);

  return { position, isLive, vehicleType, avatarUrl };
};
