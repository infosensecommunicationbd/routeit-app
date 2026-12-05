import { describe, expect, it } from 'vitest';
import { walletBalanceAfter, walletCoversOrder } from './walletPayment';

describe('walletCoversOrder', () => {
  it('covers an order the balance meets exactly', () => {
    expect(walletCoversOrder(12.5, 12.5)).toBe(true);
  });

  it('does not cover an order that is a cent short', () => {
    expect(walletCoversOrder(12.49, 12.5)).toBe(false);
  });

  it('compares in cents, not floats', () => {
    expect(walletCoversOrder(0.3, 0.1 + 0.2)).toBe(true);
  });

  it('never covers while the balance is unknown', () => {
    expect(walletCoversOrder(null, 0)).toBe(false);
  });
});

describe('walletBalanceAfter', () => {
  it('subtracts the order total', () => {
    expect(walletBalanceAfter(20, 12.5)).toBe(7.5);
  });

  it('never goes below zero', () => {
    expect(walletBalanceAfter(4, 12.5)).toBe(0);
  });
});
