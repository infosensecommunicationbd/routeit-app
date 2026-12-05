/**
 * Merchant map-provider preference store.
 *
 * Centralises three things the rest of the app needs when rendering a map:
 *
 *   1. Which provider the merchant has selected. Source of truth is the
 *      tenant record (`tenants.map_provider`); we mirror it in localStorage
 *      so the next page-load doesn't have to wait for the API round-trip
 *      before the first map paints. The cache is hydrated on auth from the
 *      `MerchantSettingsPayload` and refreshed every time the merchant
 *      saves a new choice.
 *   2. The Google Maps JS API key (when google_maps is selected). Resolves in
 *      precedence order: an explicit ADMIN preview override (localStorage,
 *      this device only) → the PLATFORM key inherited from the server (set by
 *      the super-admin, shared by every tenant + the public tracking page,
 *      cached in localStorage after `hydratePlatformGoogleMapsKey()`) →
 *      the `VITE_GOOGLE_MAPS_API_KEY` build-time env var.
 *   3. Reactive change events so any open map re-renders the moment the
 *      merchant flips the setting (without a page reload).
 *
 * Both are exposed through plain functions and `useMerchantMapProvider()` /
 * `useGoogleMapsApiKey()` hooks.
 */

import { useEffect, useState } from 'react';
import type { MapProviderSlug } from '../components/common/MapContainer';
import { updateMapSettings } from './settings';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

const PROVIDER_STORAGE_KEY = 'routeit:merchant_map_provider';
// Explicit ADMIN preview override — device-only, wins over everything.
const GOOGLE_KEY_STORAGE_KEY = 'routeit:google_maps_api_key';
// Platform key inherited from the server, cached so maps paint before the
// `platform/map-config` round-trip returns on the next load.
const PLATFORM_GOOGLE_KEY_STORAGE_KEY = 'routeit:platform_google_maps_api_key';
const PROVIDER_CHANGE_EVENT = 'routeit:map-provider-changed';
const GOOGLE_KEY_CHANGE_EVENT = 'routeit:google-maps-key-changed';

const DEFAULT_PROVIDER: MapProviderSlug = 'openstreetmap';

// Runtime, session-scoped fallback flag. Google calls its `gm_authFailure`
// global when the Maps JS key is rejected (billing off, referer/key
// restriction, invalid key). The script still resolves, but the map degrades
// to a frozen, watermarked canvas. When that happens we transparently hand
// back the keyless OpenStreetMap renderer instead so the merchant sees a
// working map. Not persisted — the saved provider choice is untouched, and
// fixing the key restores Google on the next load.
let googleMapsAuthFailed = false;

const VALID_PROVIDERS: ReadonlySet<MapProviderSlug> = new Set([
  'google_maps',
  'mapbox',
  'openstreetmap',
  'here_maps',
  'baidu_maps',
]);

const isBrowser = (): boolean => typeof window !== 'undefined';

const readStorage = (key: string): string | null => {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key: string, value: string | null): void => {
  if (!isBrowser()) return;
  try {
    if (value == null || value === '') {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    /* ignore quota / privacy-mode failures */
  }
};

const broadcastProviderChange = (provider: MapProviderSlug): void => {
  if (!isBrowser()) return;
  window.dispatchEvent(new CustomEvent(PROVIDER_CHANGE_EVENT, { detail: provider }));
};

/**
 * Flip the app into the keyless-OSM fallback after a Google Maps auth
 * failure. Idempotent; broadcasts a provider-change so every mounted map
 * re-renders to the working renderer. Called from the Google Maps loader's
 * `gm_authFailure` hook.
 */
export function markGoogleMapsAuthFailed(): void {
  if (googleMapsAuthFailed) return;
  googleMapsAuthFailed = true;
  broadcastProviderChange(getMerchantMapProvider());
}

/** Whether Google Maps auth failed this session (see above). */
export function isGoogleMapsAuthFailed(): boolean {
  return googleMapsAuthFailed;
}

/**
 * React mirror of `isGoogleMapsAuthFailed()`.
 *
 * `gm_authFailure` fires long AFTER mount — the script loads fine, then the
 * tiles refuse to draw — so a map that resolved its renderer at mount time
 * would keep the dead watermarked canvas up until a reload. Call sites that
 * pass an explicit `provider` prop (the public tracking page, admin previews)
 * never go through `getMerchantMapProvider()` either, so the flag alone can't
 * save them. Subscribing here lets `MapContainer` swap to the keyless
 * renderer in place, whichever way the provider was chosen.
 */
export function useGoogleMapsAuthFailed(): boolean {
  const [failed, setFailed] = useState<boolean>(() => isGoogleMapsAuthFailed());

  useEffect(() => {
    // markGoogleMapsAuthFailed() broadcasts the provider-change event, so this
    // is the same signal a provider switch rides on.
    const handleChange = () => setFailed(isGoogleMapsAuthFailed());
    window.addEventListener(PROVIDER_CHANGE_EVENT, handleChange);
    return () => window.removeEventListener(PROVIDER_CHANGE_EVENT, handleChange);
  }, []);

  return failed;
}

/**
 * Returns the merchant's selected map provider — synchronously, from the
 * cached value. If nothing has been hydrated yet (first load before the
 * merchant settings call returns), falls back to OpenStreetMap, which is
 * the only provider that needs no key.
 */
export function getMerchantMapProvider(): MapProviderSlug {
  const stored = readStorage(PROVIDER_STORAGE_KEY);
  const provider = stored && VALID_PROVIDERS.has(stored as MapProviderSlug)
    ? (stored as MapProviderSlug)
    : DEFAULT_PROVIDER;
  // After a Google auth failure, never hand back google_maps — the renderer
  // would just repaint the dead watermarked canvas. Fall back to keyless OSM.
  if (provider === 'google_maps' && googleMapsAuthFailed) {
    return DEFAULT_PROVIDER;
  }
  return provider;
}

/**
 * Hydrate the cache from a server payload. Call this from anywhere that
 * loads the merchant settings (login flow, settings screen mount) so the
 * cached value can never drift from the DB. Broadcasts a change event so
 * mounted maps re-render to the authoritative provider.
 */
export function hydrateMerchantMapProvider(provider: string | null | undefined): void {
  if (!provider || !VALID_PROVIDERS.has(provider as MapProviderSlug)) {
    return;
  }
  const slug = provider as MapProviderSlug;
  const current = readStorage(PROVIDER_STORAGE_KEY);
  if (current === slug) return;
  writeStorage(PROVIDER_STORAGE_KEY, slug);
  broadcastProviderChange(slug);
}

/**
 * Persist the merchant's map provider choice. Writes the cache first so the
 * maps flip instantly, then PUTs to `/platform/merchant/map-settings` to
 * make it durable across devices.
 *
 * If the server call fails the cache is **kept** — the user's intent stays
 * applied for the rest of the session and any other tab listening to the
 * change event. The error is re-thrown so the caller can surface a "saved
 * locally — couldn't reach the server" toast, but we don't fight the user
 * by snapping the UI back to a value they didn't pick. Rolling back used
 * to mask deploy lag (new endpoint not live yet) as "save just doesn't
 * work" — local-first persistence is more forgiving and matches how the
 * rest of the dashboard handles transient API failures.
 */
export async function setMerchantMapProvider(provider: MapProviderSlug): Promise<void> {
  writeStorage(PROVIDER_STORAGE_KEY, provider);
  broadcastProviderChange(provider);

  const result = await updateMapSettings(provider);
  // Server is the source of truth — if it normalised the value (e.g. an
  // unknown slug coerced back to the default), reflect that in the cache.
  if (result.map_provider && result.map_provider !== provider) {
    writeStorage(PROVIDER_STORAGE_KEY, result.map_provider);
    broadcastProviderChange(result.map_provider as MapProviderSlug);
  }
}

// Fire the platform-key hydration at most once per session. Kicked off lazily
// from the first key read so we don't need an App-level boot call — the async
// GET resolves in the background and dispatches GOOGLE_KEY_CHANGE_EVENT, so any
// mounted map re-renders once the server key lands.
let platformKeyHydrationStarted = false;

function ensurePlatformKeyHydrated(): void {
  if (platformKeyHydrationStarted || !isBrowser()) return;
  platformKeyHydrationStarted = true;
  void hydratePlatformGoogleMapsKey();
}

/**
 * Fetch the platform-wide Google Maps key from the PUBLIC `platform/map-config`
 * endpoint (no auth) and cache it locally, so every tenant surface and the
 * unauthenticated tracking page inherit the one key the super-admin set. Writes
 * the value into the platform cache slot and broadcasts GOOGLE_KEY_CHANGE_EVENT
 * so live consumers refresh. Safe to call more than once; network/parse
 * failures leave whatever cache/env fallback is already in place.
 */
export async function hydratePlatformGoogleMapsKey(): Promise<void> {
  if (!isBrowser()) return;
  try {
    const response = await fetchWithDiagnostics(
      `${API_BASE_URL}/platform/map-config`,
      { method: 'GET', headers: { Accept: 'application/json' } },
      { label: 'map-config get platform google key' },
    );
    const envelope = await parseApiEnvelope<{ google_maps_api_key: string | null }>(response);
    if (!response.ok || !envelope.success) return;

    const raw = envelope.data?.google_maps_api_key;
    const next = typeof raw === 'string' ? raw.trim() : '';
    const current = (readStorage(PLATFORM_GOOGLE_KEY_STORAGE_KEY) ?? '').trim();
    if (next === current) return; // no change → don't churn listeners

    writeStorage(PLATFORM_GOOGLE_KEY_STORAGE_KEY, next || null);
    window.dispatchEvent(new CustomEvent(GOOGLE_KEY_CHANGE_EVENT, { detail: next || null }));
  } catch {
    /* keep the existing cache / env fallback */
  }
}

/**
 * Whether the PLATFORM Google Maps key is set — the one the super-admin saves
 * and every tenant inherits — as distinct from the resolved key, which can
 * also come from a build-time fallback that only this web app has.
 *
 * The mobile apps draw Google maps only while this key exists, so a merchant
 * who picks Google Maps when it is empty gets Google on the web (build
 * fallback) and OpenStreetMap in the apps. Merchant settings use this to say
 * so, instead of leaving the difference unexplained.
 *
 * Asks the server rather than reading the local cache: an empty cache entry
 * cannot tell "no key" from "not fetched yet". Resolves `null` when the answer
 * is unknown (offline, request failed) so the caller can show nothing.
 */
export async function fetchPlatformGoogleMapsKeyIsSet(): Promise<boolean | null> {
  if (!isBrowser()) return null;
  try {
    const response = await fetchWithDiagnostics(
      `${API_BASE_URL}/platform/map-config`,
      { method: 'GET', headers: { Accept: 'application/json' } },
      { label: 'map-config check platform google key' },
    );
    const envelope = await parseApiEnvelope<{ google_maps_api_key: string | null }>(response);
    if (!response.ok || !envelope.success) return null;
    const raw = envelope.data?.google_maps_api_key;
    return typeof raw === 'string' && raw.trim().length > 0;
  } catch {
    return null;
  }
}

/**
 * Returns the Google Maps JS API key, or `null` when none is configured.
 * Precedence: explicit admin preview override (device-only) → platform key
 * inherited from the server → build-time env var. The platform key lets the
 * super-admin roll a key out to every tenant without a redeploy.
 */
export function getGoogleMapsApiKey(): string | null {
  // Kick off the one-time platform hydration on first read (no-op after).
  ensurePlatformKeyHydrated();

  // 1) Explicit admin preview override — this device only, wins over all.
  const override = readStorage(GOOGLE_KEY_STORAGE_KEY);
  if (override && override.trim().length > 0) return override.trim();

  // 2) Platform key inherited from the server (shared by every tenant + the
  //    public tracking page).
  const platform = readStorage(PLATFORM_GOOGLE_KEY_STORAGE_KEY);
  if (platform && platform.trim().length > 0) return platform.trim();

  // 3) Build-time env fallback.
  const envKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY;
  if (typeof envKey === 'string' && envKey.trim().length > 0) {
    return envKey.trim();
  }
  return null;
}

/**
 * Whether an ADMIN preview override is stored in localStorage (as opposed to
 * the server-inherited platform key or the build-time env fallback).
 * `getGoogleMapsApiKey()` resolves override → platform → env, so a resolved key
 * alone can't tell the admin surface whether "Remove preview" would change
 * anything: it only clears the device-only override, never the platform key.
 */
export function hasGoogleMapsOverride(): boolean {
  const stored = readStorage(GOOGLE_KEY_STORAGE_KEY);
  return typeof stored === 'string' && stored.trim().length > 0;
}

/**
 * Set the ADMIN preview override — a device-only Google Maps key used to try a
 * key on this browser before saving it platform-wide. Wins over the
 * server-inherited platform key and the env var. Pass `null` or an empty string
 * to remove the override (resolution falls back to the platform key, then env).
 * The durable, all-tenants key is saved server-side from the admin map-providers
 * surface — this does NOT persist beyond the current browser.
 */
export function setGoogleMapsApiKey(apiKey: string | null): void {
  writeStorage(GOOGLE_KEY_STORAGE_KEY, apiKey);
  if (isBrowser()) {
    window.dispatchEvent(new CustomEvent(GOOGLE_KEY_CHANGE_EVENT, { detail: apiKey }));
  }
}

/**
 * React hook that returns the merchant's selected map provider and stays in
 * sync when it changes (either from this tab or another). Use this from any
 * map call-site that doesn't pass an explicit `provider` prop.
 */
export function useMerchantMapProvider(): MapProviderSlug {
  const [provider, setProvider] = useState<MapProviderSlug>(() => getMerchantMapProvider());

  useEffect(() => {
    const handleChange = () => setProvider(getMerchantMapProvider());
    const handleStorage = (event: StorageEvent) => {
      if (event.key === PROVIDER_STORAGE_KEY) handleChange();
    };
    window.addEventListener(PROVIDER_CHANGE_EVENT, handleChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PROVIDER_CHANGE_EVENT, handleChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return provider;
}

/**
 * React hook that returns the current Google Maps API key (or `null`) and
 * re-renders the consumer whenever it changes. Used by the GoogleMap
 * renderer so admins pasting in a new key see the map come up without a
 * page reload.
 */
export function useGoogleMapsApiKey(): string | null {
  const [key, setKey] = useState<string | null>(() => getGoogleMapsApiKey());

  useEffect(() => {
    const handleChange = () => setKey(getGoogleMapsApiKey());
    const handleStorage = (event: StorageEvent) => {
      if (event.key === GOOGLE_KEY_STORAGE_KEY) handleChange();
    };
    window.addEventListener(GOOGLE_KEY_CHANGE_EVENT, handleChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(GOOGLE_KEY_CHANGE_EVENT, handleChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return key;
}

/**
 * React hook that returns whether a platform Google Maps key override is stored
 * (vs. only the env fallback) and stays in sync when it changes. The admin map
 * providers surface uses this to decide when to offer "Clear key" and to word
 * the override-vs-env-fallback status.
 */
export function useGoogleMapsHasOverride(): boolean {
  const [hasOverride, setHasOverride] = useState<boolean>(() => hasGoogleMapsOverride());

  useEffect(() => {
    const handleChange = () => setHasOverride(hasGoogleMapsOverride());
    const handleStorage = (event: StorageEvent) => {
      if (event.key === GOOGLE_KEY_STORAGE_KEY) handleChange();
    };
    window.addEventListener(GOOGLE_KEY_CHANGE_EVENT, handleChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(GOOGLE_KEY_CHANGE_EVENT, handleChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return hasOverride;
}
