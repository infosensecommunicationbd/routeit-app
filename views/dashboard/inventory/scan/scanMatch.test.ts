import { describe, expect, it } from 'vitest';
import { rankScanResults } from './scanMatch';
import type { ApiProduct, ApiProductVariant } from '../../../../services/inventory';

const variant = (over: Partial<ApiProductVariant>): ApiProductVariant => ({
  id: 1,
  product_id: 1,
  name: 'Default',
  sku: 'SKU-1',
  barcode: null,
  price: 100,
  cost: null,
  is_active: true,
  on_hand_quantity: 4,
  low_stock_threshold: 0,
  is_low_stock: false,
  is_out_of_stock: false,
  stock_by_location: [],
  weight: null,
  weight_unit_id: null,
  length: null,
  width: null,
  height: null,
  length_unit_id: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...over,
});

const product = (over: Partial<ApiProduct>): ApiProduct => ({
  id: 1,
  name: 'Widget',
  description: null,
  image_url: null,
  category_id: null,
  category: null,
  is_active: true,
  archived_at: null,
  total_on_hand: 4,
  price_min: 100,
  price_max: 100,
  variants: [variant({})],
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...over,
});

describe('rankScanResults', () => {
  it('floats an exact barcode match to the top and names the variant', () => {
    const partial = product({ id: 1, name: 'Widget 123456' });
    const exact = product({
      id: 2,
      name: 'Other',
      variants: [variant({ id: 9, sku: 'X-9', barcode: '123456' })],
    });
    const ranked = rankScanResults([partial, exact], '123456');
    expect(ranked[0].product.id).toBe(2);
    expect(ranked[0].exact).toBe(true);
    expect(ranked[0].variant?.id).toBe(9);
  });

  it('matches SKUs case-insensitively when no barcode hits', () => {
    const p = product({ id: 3, variants: [variant({ id: 5, sku: 'AbC-77', barcode: null })] });
    const ranked = rankScanResults([p], 'abc-77');
    expect(ranked[0].exact).toBe(true);
    expect(ranked[0].variant?.id).toBe(5);
  });

  it('prefers a barcode hit over a SKU hit on a different product', () => {
    const skuProduct = product({ id: 4, variants: [variant({ id: 6, sku: '999' })] });
    const barcodeProduct = product({ id: 5, variants: [variant({ id: 7, sku: 'Y', barcode: '999' })] });
    const ranked = rankScanResults([skuProduct, barcodeProduct], '999');
    expect(ranked[0].product.id).toBe(5);
  });

  it('keeps partial matches in server order, marked inexact', () => {
    const a = product({ id: 6, name: 'Red mug' });
    const b = product({ id: 7, name: 'Blue mug' });
    const ranked = rankScanResults([a, b], 'mug');
    expect(ranked.map((r) => r.product.id)).toEqual([6, 7]);
    expect(ranked.every((r) => !r.exact && r.variant === null)).toBe(true);
  });

  it('treats an empty code as a plain pass-through', () => {
    const ranked = rankScanResults([product({ id: 8 })], '   ');
    expect(ranked).toHaveLength(1);
    expect(ranked[0].exact).toBe(false);
  });
});
