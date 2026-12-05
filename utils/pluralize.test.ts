import { describe, expect, it } from 'vitest';
import { pluralize } from './pluralize';

describe('pluralize', () => {
  it('uses the singular for exactly one', () => {
    expect(pluralize(1, 'order')).toBe('1 order');
  });
  it('uses the plural for zero and many', () => {
    expect(pluralize(0, 'order')).toBe('0 orders');
    expect(pluralize(3, 'order')).toBe('3 orders');
  });
  it('accepts an irregular plural', () => {
    expect(pluralize(2, 'address', 'addresses')).toBe('2 addresses');
  });
});
