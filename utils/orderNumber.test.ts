import { describe, expect, it } from 'vitest';
import { withSingleHash } from './orderNumber';

describe('withSingleHash', () => {
  it('adds one hash to a bare number', () => {
    expect(withSingleHash('mdd-0006')).toBe('#mdd-0006');
    expect(withSingleHash(42)).toBe('#42');
  });
  it('never doubles an existing hash', () => {
    expect(withSingleHash('#mdd-0006')).toBe('#mdd-0006');
    expect(withSingleHash('##mdd-0006')).toBe('#mdd-0006');
  });
  it('returns empty for missing values', () => {
    expect(withSingleHash(null)).toBe('');
    expect(withSingleHash('')).toBe('');
  });
});
