/**
 * Singleton Google Maps JS API loader.
 *
 * Inserts a single `<script src="...maps/api/js?...">` tag the first time
 * any caller asks for the API and returns the same promise to every caller
 * after that, so a page with five maps mounted at once still only loads the
 * library once.
 *
 * Libraries: `marker` for `AdvancedMarkerElement`, `geometry` for the spherical
 * helpers we'll use to interpolate driver positions when the browser-side
 * heading is missing.
 *
 * We deliberately do NOT request `visualization`. Google removed the heatmap
 * layer from the Maps JS API in v3.65, and requesting that library on the
 * `weekly` channel now throws "The heatmap layer functionality ... is no
 * longer available", which blanked every map. The driver-supply heatmap is
 * now drawn by our own canvas overlay in GoogleMap.tsx (see HeatmapOverlay).
 */

import { markGoogleMapsAuthFailed } from '../../../services/mapProviderStore';

const SCRIPT_ID = 'routeit-google-maps-script';
const CALLBACK_NAME = '__routeit_google_maps_loaded';

// We don't ship the official `@types/google.maps` package — instead the
// renderer treats the namespace as `any`. Typing the cached promise as
// `any` keeps the loader self-contained and avoids forcing every consumer
// to install matching type definitions.
let pendingPromise: Promise<any> | null = null;

const isLoaded = (): boolean =>
  typeof window !== 'undefined' &&
  typeof (window as any).google !== 'undefined' &&
  typeof (window as any).google.maps !== 'undefined' &&
  typeof (window as any).google.maps.Map !== 'undefined';

/**
 * Loads the Google Maps JS API with the supplied key. Returns the
 * `google.maps` namespace once loaded. If `apiKey` is missing or the script
 * fails to load, the promise rejects so callers can surface a helpful
 * placeholder.
 *
 * Calling this multiple times with the *same* key reuses the in-flight
 * promise. Calling it again with a *different* key does **not** reload the
 * script (Google Maps doesn't support runtime key swaps in a single page).
 * The first key wins for the lifetime of the page.
 */
export function loadGoogleMaps(apiKey: string | null): Promise<any> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps cannot load outside a browser'));
  }
  if (isLoaded()) {
    return Promise.resolve((window as any).google.maps);
  }
  if (pendingPromise) {
    return pendingPromise;
  }
  if (!apiKey || apiKey.trim().length === 0) {
    return Promise.reject(new Error('Google Maps API key not configured'));
  }

  pendingPromise = new Promise((resolve, reject) => {
    // Google invokes this global when the key is rejected (billing off,
    // referer/key restriction, invalid key). The script still resolves and the
    // map initialises, but Google silently degrades it to a frozen, watermarked
    // canvas — there's no error to catch here. Flip the app to the keyless OSM
    // renderer so the merchant gets a working map instead of a dead one.
    (window as any).gm_authFailure = () => {
      try { markGoogleMapsAuthFailed(); } catch { /* noop */ }
    };
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => {
        if (isLoaded()) resolve((window as any).google.maps);
        else reject(new Error('Google Maps loaded but namespace is missing'));
      });
      existing.addEventListener('error', () => reject(new Error('Google Maps script failed to load')));
      return;
    }

    (window as any)[CALLBACK_NAME] = () => {
      if (isLoaded()) {
        resolve((window as any).google.maps);
      } else {
        reject(new Error('Google Maps callback fired but namespace is missing'));
      }
    };

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.defer = true;
    const params = new URLSearchParams({
      key: apiKey,
      v: 'weekly',
      // Only the libraries we actually use. `visualization` was dropped in
      // v3.65 (Google deleted HeatmapLayer); requesting it now throws and
      // takes the whole map down. The heatmap is drawn by our own canvas
      // overlay in GoogleMap.tsx instead. Note Google Maps does not support
      // loading the API script twice — a second tag throws "Element with
      // name 'gmp-map' already defined" — so every library we need must be
      // listed here in the single initial load.
      libraries: 'marker,geometry',
      loading: 'async',
      callback: CALLBACK_NAME,
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.onerror = () => reject(new Error('Google Maps script failed to load'));
    document.head.appendChild(script);
  });

  return pendingPromise;
}

/**
 * Returns the `google.maps` namespace if it has already been loaded, or
 * `null` otherwise. Useful for synchronous checks (e.g. mounting an overlay
 * only when the API is ready).
 */
export function getGoogleMaps(): any | null {
  if (typeof window === 'undefined') return null;
  if (!isLoaded()) return null;
  return (window as any).google.maps;
}
