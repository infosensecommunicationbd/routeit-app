import { useEffect, useState } from 'react';
import type { ServiceAreaPolygon } from '../utils/serviceArea';

/**
 * Service-area polygon source for the current merchant. Backend column
 * doesn't exist yet (tracked in `docs/WHATS_MISSING.md` as item #11
 * "Geofencing & Delivery Zones"). For the frontend pass we let an admin
 * stash polygons in localStorage so out-of-zone validation can be exercised
 * without a backend change. When the key is absent we return `[]` and the
 * validation collapses to a no-op (no false warnings, no hidden polygon
 * overlays).
 *
 * Once the backend lands, swap the localStorage read for an API fetch and
 * the rest of the app keeps working unchanged.
 */

const STORAGE_KEY = 'routeit:service_area_polygons';
const EVENT = 'routeit:service-area-changed';

export function getServiceAreaPolygons(): ServiceAreaPolygon[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizePolygon).filter((p): p is ServiceAreaPolygon => !!p);
  } catch {
    return [];
  }
}

export function setServiceAreaPolygons(polygons: ServiceAreaPolygon[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(polygons));
  } catch {
    // Private mode or quota — polygons live in-memory until the next save.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useServiceAreaPolygons(): ServiceAreaPolygon[] {
  const [polygons, setPolygons] = useState<ServiceAreaPolygon[]>(() => getServiceAreaPolygons());
  useEffect(() => {
    const handler = () => setPolygons(getServiceAreaPolygons());
    window.addEventListener(EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);
  return polygons;
}

// Accept both array-of-rings input and a flat array of points (treats the
// latter as a single outer ring). Keeps the localStorage shape forgiving so
// quick-test polygons can be pasted in without ceremony.
function normalizePolygon(raw: unknown): ServiceAreaPolygon | null {
  if (!raw || typeof raw !== 'object') return null;
  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    if (Array.isArray(raw[0]) && (raw[0] as unknown[]).length > 0 && typeof (raw[0] as unknown[])[0] === 'object') {
      // [[{lat,lng}, ...], ...] — already a list of rings.
      const rings = (raw as Array<Array<{ lat: number; lng: number }>>)
        .map(normalizeRing)
        .filter((r): r is Array<{ lat: number; lng: number }> => !!r);
      return rings.length > 0 ? { rings } : null;
    }
    // Flat point array — treat as single outer ring.
    const ring = normalizeRing(raw as Array<{ lat: number; lng: number }>);
    return ring ? { rings: [ring] } : null;
  }
  if ('rings' in (raw as object)) {
    const rings = ((raw as { rings: unknown }).rings as unknown[])
      .map((r) => normalizeRing(r as Array<{ lat: number; lng: number }>))
      .filter((r): r is Array<{ lat: number; lng: number }> => !!r);
    return rings.length > 0 ? { rings } : null;
  }
  return null;
}

function normalizeRing(input: unknown): Array<{ lat: number; lng: number }> | null {
  if (!Array.isArray(input)) return null;
  const points = input
    .map((p) => {
      if (!p || typeof p !== 'object') return null;
      const lat = Number((p as { lat?: unknown }).lat);
      const lng = Number((p as { lng?: unknown }).lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      return { lat, lng };
    })
    .filter((p): p is { lat: number; lng: number } => !!p);
  return points.length >= 3 ? points : null;
}
