import { describe, expect, it } from 'vitest';
import { customerOrderTotal } from './orderTotal';

describe('customerOrderTotal', () => {
  it('adds the tip to the stored total', () => {
    expect(customerOrderTotal({ total: 20, tipCents: 250 })).toBe(22.5);
  });

  it('is the stored total when there is no tip', () => {
    expect(customerOrderTotal({ total: 20, tipCents: null })).toBe(20);
    expect(customerOrderTotal({ total: 20 })).toBe(20);
    expect(customerOrderTotal({ total: 20, tipCents: 0 })).toBe(20);
  });
});
