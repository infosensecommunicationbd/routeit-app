import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeocoderUnavailableError, searchAddresses } from './geocoding';

const reply = (data: unknown) =>
  vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ success: true, message: 'ok', data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

afterEach(() => vi.unstubAllGlobals());

describe('searchAddresses', () => {
  it('throws GeocoderUnavailableError when the service failed', async () => {
    vi.stubGlobal('fetch', reply({ results: [], unavailable: true }));
    await expect(searchAddresses('120 Main St')).rejects.toBeInstanceOf(GeocoderUnavailableError);
  });

  it('returns an empty list for a genuine no-match', async () => {
    vi.stubGlobal('fetch', reply({ results: [], unavailable: false }));
    await expect(searchAddresses('zzzzzz nowhere')).resolves.toEqual([]);
  });
});
