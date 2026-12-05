import { describe, expect, it } from 'vitest';
import { isPublicStorePickup } from './publicTracking';

describe('isPublicStorePickup', () => {
  it('reads either field the payload may carry', () => {
    expect(isPublicStorePickup({ is_store_pickup: true })).toBe(true);
    expect(isPublicStorePickup({ fulfillment_type: 'store_pickup' })).toBe(true);
    expect(isPublicStorePickup({ is_store_pickup: false, fulfillment_type: 'store_pickup' })).toBe(true);
  });

  it('is a delivery when the payload says so', () => {
    expect(isPublicStorePickup({ is_store_pickup: false, fulfillment_type: 'takeaway' })).toBe(false);
  });

  it('is a delivery when an older API sends neither field', () => {
    expect(isPublicStorePickup({})).toBe(false);
    expect(isPublicStorePickup({ fulfillment_type: null })).toBe(false);
  });
});
