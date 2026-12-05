import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Provider/key state and the loader are mocked so the tests never touch the
// network or inject a real script.
const store = {
  provider: 'google_maps',
  key: 'test-key' as string | null,
  authFailed: false,
};
vi.mock('./mapProviderStore', () => ({
  getMerchantMapProvider: () => store.provider,
  getGoogleMapsApiKey: () => store.key,
  isGoogleMapsAuthFailed: () => store.authFailed,
}));

const loadGoogleMaps = vi.fn();
vi.mock('../components/common/maps/googleMapsLoader', () => ({
  loadGoogleMaps: (key: string | null) => loadGoogleMaps(key),
}));

import { fetchRoute, resetGoogleRoutingState, isGoogleRoutingDisabled, GOOGLE_MAX_CONCURRENT_ROUTES } from './routing';

type RouteCb = (result: unknown, status: string) => void;
let routeCalls: Array<{ cb: RouteCb; req: any }> = [];
let autoStatus: string | null = 'OK';
let maxActive = 0;
let active = 0;

const okResult = {
  routes: [
    {
      legs: [{ steps: [], distance: { value: 5000 }, duration: { value: 600 }, duration_in_traffic: { value: 700 } }],
      overview_path: [
        { lat: 1, lng: 1 },
        { lat: 1.01, lng: 1.01 },
        { lat: 1.02, lng: 1.02 },
      ],
    },
  ],
};

const installFakeGoogle = () => {
  class FakeService {
    route(req: unknown, cb: RouteCb) {
      active += 1;
      maxActive = Math.max(maxActive, active);
      const entry = {
        req,
        cb: (r: unknown, s: string) => {
          active -= 1;
          cb(r, s);
        },
      };
      routeCalls.push(entry);
      if (autoStatus) setTimeout(() => entry.cb(autoStatus === 'OK' ? okResult : null, autoStatus!), 0);
    }
  }
  (window as any).google = {
    maps: {
      DirectionsService: FakeService,
      LatLng: class {
        constructor(public lat: number, public lng: number) {}
      },
      TravelMode: { DRIVING: 'DRIVING' },
    },
  };
};

// Unique waypoints per call so the module-level route cache never hides a request.
let seq = 0;
const wp = () => {
  seq += 1;
  const base = 10 + seq * 0.01;
  return [
    { lat: base, lng: 20 },
    { lat: base + 0.05, lng: 20.05 },
  ];
};

const osrmOk = () =>
  vi.fn().mockResolvedValue({
    status: 200,
    ok: true,
    json: async () => ({
      code: 'Ok',
      routes: [{ geometry: { type: 'LineString', coordinates: [[20, 10], [20.05, 10.05]] }, distance: 7000, duration: 900 }],
    }),
  });

beforeEach(() => {
  store.provider = 'google_maps';
  store.key = 'test-key';
  store.authFailed = false;
  routeCalls = [];
  autoStatus = 'OK';
  maxActive = 0;
  active = 0;
  delete (window as any).google;
  resetGoogleRoutingState();
  loadGoogleMaps.mockReset();
  loadGoogleMaps.mockImplementation(async () => {
    installFakeGoogle();
    return (window as any).google.maps;
  });
  vi.stubGlobal('fetch', osrmOk());
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Google routing on pages without a map', () => {
  it('loads the SDK and routes through Google when the store is on Google Maps with a key', async () => {
    const result = await fetchRoute(wp());
    expect(loadGoogleMaps).toHaveBeenCalledTimes(1);
    expect(loadGoogleMaps).toHaveBeenCalledWith('test-key');
    expect(routeCalls).toHaveLength(1);
    expect(result.distanceKm).toBe(5);
    expect(result.trafficAware).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks Google once, without live traffic, for a route marked free-flow', async () => {
    const result = await fetchRoute(wp(), { google: 'free-flow' });
    expect(routeCalls).toHaveLength(1);
    // The live-traffic request carries drivingOptions; the cheaper one must not.
    expect(routeCalls[0].req.drivingOptions).toBeUndefined();
    expect(result.distanceKm).toBe(5);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('never loads or asks Google for a route marked off, even on a Google store', async () => {
    const result = await fetchRoute(wp(), { google: 'off' });
    expect(loadGoogleMaps).not.toHaveBeenCalled();
    expect(routeCalls).toHaveLength(0);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(result.distanceKm).toBe(7);
  });

  it('uses OSRM and never loads Google for an OpenStreetMap store', async () => {
    store.provider = 'openstreetmap';
    const result = await fetchRoute(wp());
    expect(loadGoogleMaps).not.toHaveBeenCalled();
    expect(routeCalls).toHaveLength(0);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(result.distanceKm).toBe(7);
  });

  it('does not load Google without a key', async () => {
    store.key = null;
    await fetchRoute(wp());
    expect(loadGoogleMaps).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not load Google after an auth failure this session', async () => {
    store.authFailed = true;
    await fetchRoute(wp());
    expect(loadGoogleMaps).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('falls back to straight-line when both Google and OSRM fail', async () => {
    store.provider = 'openstreetmap';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const result = await fetchRoute(wp());
    expect(result.degraded).toBe(true);
    expect(result.distanceKm).toBeGreaterThan(0);
  });

  it('remembers a script load failure and stops trying Google', async () => {
    loadGoogleMaps.mockRejectedValue(new Error('blocked'));
    const first = await fetchRoute(wp());
    expect(first.distanceKm).toBe(7); // OSRM fallback
    expect(isGoogleRoutingDisabled()).toBe(true);
    await fetchRoute(wp());
    expect(loadGoogleMaps).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('remembers a denied Directions request, skips the retry, and falls back', async () => {
    autoStatus = 'REQUEST_DENIED';
    const first = await fetchRoute(wp());
    expect(first.distanceKm).toBe(7);
    expect(routeCalls).toHaveLength(1); // no free-flow retry on a refused key
    expect(isGoogleRoutingDisabled()).toBe(true);
    await fetchRoute(wp());
    expect(routeCalls).toHaveLength(1); // second row never asks Google
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('does not remember a per-route miss such as ZERO_RESULTS', async () => {
    autoStatus = 'ZERO_RESULTS';
    await fetchRoute(wp());
    expect(isGoogleRoutingDisabled()).toBe(false);
  });

  it('never sends the same route twice while one is in flight or cached', async () => {
    const points = wp();
    const [a, b] = await Promise.all([fetchRoute(points), fetchRoute(points)]);
    expect(a).toBe(b);
    await fetchRoute(points);
    expect(routeCalls).toHaveLength(1);
  });

  it('limits how many Directions requests run at once', async () => {
    autoStatus = null; // answer manually so requests stay in flight
    const total = GOOGLE_MAX_CONCURRENT_ROUTES + 5;
    const all = Array.from({ length: total }, () => fetchRoute(wp()));
    const settle = async () => {
      // Let microtasks (SDK load, slot grant) run.
      await new Promise((r) => setTimeout(r, 0));
    };
    await settle();
    expect(routeCalls).toHaveLength(GOOGLE_MAX_CONCURRENT_ROUTES);
    while (routeCalls.length > 0 || active > 0) {
      const pending = routeCalls.splice(0);
      pending.forEach((c) => c.cb(okResult, 'OK'));
      await settle();
      if (pending.length === 0) break;
    }
    await Promise.all(all);
    expect(maxActive).toBeLessThanOrEqual(GOOGLE_MAX_CONCURRENT_ROUTES);
  });
});
