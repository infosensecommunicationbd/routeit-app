import { describe, expect, it } from 'vitest';
import { STORE_PICKUP_MARKER, stripStorePickupMarker, withStorePickupMarker } from './fulfillment';

describe('stripStorePickupMarker', () => {
  it('leaves nothing when the marker is the whole text', () => {
    expect(stripStorePickupMarker(STORE_PICKUP_MARKER)).toBeNull();
    expect(stripStorePickupMarker(`  ${STORE_PICKUP_MARKER}\n`)).toBeNull();
  });

  it('keeps what was written beside the marker', () => {
    // The merchant wizard and the fulfillment switch put the marker first.
    expect(stripStorePickupMarker(withStorePickupMarker('Call on arrival'))).toBe('Call on arrival');
    expect(stripStorePickupMarker(`Call on arrival | ${STORE_PICKUP_MARKER}`)).toBe('Call on arrival');
    // The customer create-order endpoint appends it on its own line.
    expect(stripStorePickupMarker(`Call on arrival\n${STORE_PICKUP_MARKER}`)).toBe('Call on arrival');
    expect(stripStorePickupMarker(`Gift wrap\r\n${STORE_PICKUP_MARKER}\r\nNo bag`)).toBe('Gift wrap\r\nNo bag');
  });

  it('returns text without the marker exactly as it came', () => {
    expect(stripStorePickupMarker('Leave at the front desk ')).toBe('Leave at the front desk ');
    expect(stripStorePickupMarker('')).toBe('');
    expect(stripStorePickupMarker(null)).toBeNull();
    expect(stripStorePickupMarker(undefined)).toBeNull();
  });
});
