import { describe, expect, it } from 'vitest';
import { bucketOrdersByMerchantHour, formatHour12 } from './ordersByHour';

describe('formatHour12', () => {
  it('labels hours in 12-hour form', () => {
    expect(formatHour12(0)).toBe('12 am');
    expect(formatHour12(9)).toBe('9 am');
    expect(formatHour12(12)).toBe('12 pm');
    expect(formatHour12(15)).toBe('3 pm');
  });
});

describe('bucketOrdersByMerchantHour', () => {
  it('buckets by the merchant clock, not the browser clock', () => {
    // 13:45 UTC is 08:45 in New York (winter, UTC-5) and 14:45 in Berlin.
    const buckets = bucketOrdersByMerchantHour(['2026-12-03T13:45:00Z'], 'America/New_York');
    expect(buckets[8].orders).toBe(1);
    expect(buckets.reduce((s, b) => s + b.orders, 0)).toBe(1);
    expect(bucketOrdersByMerchantHour(['2026-12-03T13:45:00Z'], 'Europe/Berlin')[14].orders).toBe(1);
  });
  it('always returns 24 hours and skips bad dates', () => {
    const buckets = bucketOrdersByMerchantHour(['nope'], 'UTC');
    expect(buckets).toHaveLength(24);
    expect(buckets.every((b) => b.orders === 0)).toBe(true);
  });
});
