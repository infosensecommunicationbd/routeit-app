import { describe, expect, it } from 'vitest';
import { getDashboardPageTitle } from './constants';

describe('getDashboardPageTitle', () => {
  it('names parameterised pages instead of showing the id', () => {
    expect(getDashboardPageTitle('/dashboard/orders/5')).toBe('Order details');
    expect(getDashboardPageTitle('/dashboard/drivers/1')).toBe('Driver details');
    expect(getDashboardPageTitle('/dashboard/drivers/1/edit')).toBe('Edit driver');
    expect(getDashboardPageTitle('/dashboard/customers/9')).toBe('Customer details');
    expect(getDashboardPageTitle('/dashboard/customers/9/edit')).toBe('Edit customer');
  });
  it('names trash and inventory sub-pages', () => {
    expect(getDashboardPageTitle('/dashboard/orders/trash')).toBe('Orders trash');
    expect(getDashboardPageTitle('/dashboard/inventory/trash')).toBe('Inventory trash');
    expect(getDashboardPageTitle('/dashboard/inventory/categories')).toBe('Categories');
    expect(getDashboardPageTitle('/dashboard/inventory/attributes')).toBe('Attributes');
  });
  it('never falls back to a bare number', () => {
    expect(getDashboardPageTitle('/dashboard/unknown/42')).toBe('Unknown');
    expect(getDashboardPageTitle('/dashboard')).toBe('Dashboard');
  });
});
