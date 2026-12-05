import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getIntegrationVisibility,
  isIntegrationVisible,
  loadIntegrationVisibility,
  resetIntegrationVisibilityForTests,
} from './integrationVisibility';
import { listedIntegrationNames } from '../data/publicIntegrations';

afterEach(() => {
  resetIntegrationVisibilityForTests();
  vi.unstubAllGlobals();
});

describe('integration visibility reader', () => {
  it('hides everything until loaded and when the request fails', async () => {
    expect(getIntegrationVisibility().loaded).toBe(false);
    expect(isIntegrationVisible(getIntegrationVisibility().switches, 'map_mapbox')).toBe(false);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await loadIntegrationVisibility();

    expect(getIntegrationVisibility().loaded).toBe(true);
    expect(isIntegrationVisible(getIntegrationVisibility().switches, 'map_mapbox')).toBe(false);
  });

  it('shows only keys the API returned as true', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ success: true, message: 'ok', data: { map_mapbox: true, map_here: false, odd: 'yes' } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )));
    await loadIntegrationVisibility();

    const { switches } = getIntegrationVisibility();
    expect(isIntegrationVisible(switches, 'map_mapbox')).toBe(true);
    expect(isIntegrationVisible(switches, 'map_here')).toBe(false);
    expect(isIntegrationVisible(switches, 'odd')).toBe(false);
  });
});

describe('listedIntegrationNames', () => {
  it('keeps every name with the directory on and only real ones off', () => {
    const names = ['Toast', 'Webhook events', 'Shopify', 'CSV export'];
    expect(listedIntegrationNames(names, true)).toEqual(names);
    expect(listedIntegrationNames(names, false)).toEqual(['Webhook events', 'CSV export']);
  });
});
