import type { ApiProduct, ApiProductVariant } from '../../../../services/inventory';

/**
 * Ranking for scan-mode lookups.
 *
 * The server search already matches name / SKU / barcode substrings,
 * but a scan is a precise act: the merchant pointed a scanner at ONE
 * physical item. So exact matches win — a variant whose barcode equals
 * the code outranks everything, then an exact SKU, then an exact
 * product name; partial matches keep the server's order after those.
 * The matched variant (if any) is returned so the UI can highlight the
 * exact row the merchant is holding.
 */
export interface ScanMatch {
  product: ApiProduct;
  /** The variant whose barcode or SKU matched exactly, if any. */
  variant: ApiProductVariant | null;
  /** True when the match was exact (barcode, SKU or full name). */
  exact: boolean;
}

export function rankScanResults(products: ApiProduct[], rawCode: string): ScanMatch[] {
  const code = rawCode.trim().toLowerCase();
  if (!code) {
    return products.map((product) => ({ product, variant: null, exact: false }));
  }
  const scored = products.map((product) => {
    const barcodeHit = product.variants.find((v) => (v.barcode ?? '').trim().toLowerCase() === code) ?? null;
    const skuHit = barcodeHit ?? product.variants.find((v) => v.sku.trim().toLowerCase() === code) ?? null;
    const nameHit = product.name.trim().toLowerCase() === code;
    const score = barcodeHit ? 3 : skuHit ? 2 : nameHit ? 1 : 0;
    return { product, variant: skuHit, exact: score > 0, score };
  });
  // Stable sort: exact matches float up, partials keep server order.
  return scored
    .sort((a, b) => b.score - a.score)
    .map(({ product, variant, exact }) => ({ product, variant, exact }));
}
