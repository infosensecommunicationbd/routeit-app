import { describe, expect, it } from 'vitest';
import { orderRevenueCents, sumOrderRevenueCents } from './orderRevenue';

describe('orderRevenueCents', () => {
  it('counts a delivered order at its total', () => {
    expect(orderRevenueCents({ status: 'delivered', total: 25.5 })).toBe(2550);
  });
  it('nets partial refunds', () => {
    expect(orderRevenueCents({ status: 'delivered', total: 25, refunded_total_cents: 1000 })).toBe(1500);
  });
  it('is zero when fully refunded and never negative', () => {
    expect(orderRevenueCents({ status: 'delivered', total: 25, refunded_total_cents: 2500 })).toBe(0);
    expect(orderRevenueCents({ status: 'delivered', total: 25, refunded_total_cents: 9000 })).toBe(0);
  });
  it('ignores cancelled, failed and pending orders', () => {
    expect(orderRevenueCents({ status: 'cancelled', total: 25 })).toBe(0);
    expect(orderRevenueCents({ status: 'failed', total: 25 })).toBe(0);
    expect(orderRevenueCents({ status: 'pending', total: 25 })).toBe(0);
    expect(orderRevenueCents({ status: 'in_transit', total: 25 })).toBe(0);
  });
  it('sums a list', () => {
    expect(
      sumOrderRevenueCents([
        { status: 'delivered', total: 10 },
        { status: 'delivered', total: 20, refunded_total_cents: 500 },
        { status: 'pending', total: 99 },
      ]),
    ).toBe(2500);
  });
});
