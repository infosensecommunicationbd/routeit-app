import { useEffect, useState } from 'react';

/**
 * Persisted choice of basemap theme. Lives in localStorage so the
 * merchant's preference survives reloads and propagates across tabs via
 * the standard `storage` event.
 */
export type MapStyle = 'standard' | 'dark' | 'satellite';

const STORAGE_KEY = 'routeit:map_style';
const EVENT = 'routeit:map-style-changed';

const isMapStyle = (value: unknown): value is MapStyle =>
  value === 'standard' || value === 'dark' || value === 'satellite';

export function getMapStyle(): MapStyle {
  if (typeof window === 'undefined') return 'standard';
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return isMapStyle(raw) ? raw : 'standard';
}

export function setMapStyle(style: MapStyle): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, style);
  } catch {
    // Private mode or quota — the choice still propagates in-memory via the
    // event below; it just won't survive a reload.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useMapStyle(): MapStyle {
  const [style, setStyle] = useState<MapStyle>(() => getMapStyle());
  useEffect(() => {
    const handler = () => setStyle(getMapStyle());
    window.addEventListener(EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);
  return style;
}
