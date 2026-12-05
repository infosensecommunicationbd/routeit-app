import { useCallback, useState } from 'react';
import {
  bulkUpdateProducts,
  type ApiProduct,
  type BulkUpdatePayload,
} from '../../../../services/inventory';

/**
 * Bulk mutations for the checked product rows, now a SINGLE call to the
 * bulk endpoint (API Phase 2) instead of the old one-request-per-product
 * fan-out — a 100-row selection used to mean 100 requests and a partial
 * failure count; now the server applies the operation tenant-scoped and
 * reports how many products (and variants, for prices) it touched.
 * Resolves `true` on success so the caller can clear the selection /
 * close the confirm; failures land in `bulkError`.
 */
export function useInventoryBulkActions() {
  const [isBulkBusy, setIsBulkBusy] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  const run = useCallback(async (
    products: ApiProduct[],
    payload: Omit<BulkUpdatePayload, 'product_ids'>,
    failMessage: string,
  ): Promise<boolean> => {
    if (products.length === 0) return true;
    setIsBulkBusy(true);
    setBulkError(null);
    try {
      await bulkUpdateProducts({ ...payload, product_ids: products.map((p) => p.id) });
      return true;
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : failMessage);
      return false;
    } finally {
      setIsBulkBusy(false);
    }
  }, []);

  const bulkSetActive = useCallback((products: ApiProduct[], active: boolean) =>
    run(products, { action: active ? 'activate' : 'deactivate' }, 'Could not change the status of the selected products'), [run]);

  const bulkChangeCategory = useCallback((products: ApiProduct[], categoryId: number | null) =>
    run(products, { action: 'set_category', category_id: categoryId }, 'Could not change the category on the selected products'), [run]);

  const bulkArchive = useCallback((products: ApiProduct[]) =>
    run(products, { action: 'archive' }, 'Could not archive the selected products'), [run]);

  const bulkRestore = useCallback((products: ApiProduct[]) =>
    run(products, { action: 'restore' }, 'Could not restore the selected products'), [run]);

  const bulkAdjustPrice = useCallback((products: ApiProduct[], mode: 'percent' | 'fixed', value: number) =>
    run(products, { action: 'adjust_price', price_mode: mode, price_value: value }, 'Could not adjust prices on the selected products'), [run]);

  return {
    isBulkBusy,
    bulkError,
    clearBulkError: useCallback(() => setBulkError(null), []),
    bulkSetActive,
    bulkChangeCategory,
    bulkArchive,
    bulkRestore,
    bulkAdjustPrice,
  };
}
