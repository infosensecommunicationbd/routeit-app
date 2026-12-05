import { useCallback, useState } from 'react';
import {
  archiveProduct,
  restoreProduct,
  type ApiProduct,
} from '../../../../services/inventory';

export interface UseInventoryActionsResult {
  pendingId: number | null;
  actionError: string | null;
  clearError: () => void;
  archive: (product: ApiProduct, onAfter: () => void) => Promise<void>;
  restore: (product: ApiProduct, onAfter: () => void) => Promise<void>;
}

/**
 * Thin wrapper around the mutation services so the InventoryView keeps
 * a flat surface and per-row spinners (`pendingId === product.id`) work
 * without each row tracking its own busy flag.
 */
export function useInventoryActions(): UseInventoryActionsResult {
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const clearError = useCallback(() => setActionError(null), []);

  const archive = useCallback(async (product: ApiProduct, onAfter: () => void) => {
    setPendingId(product.id);
    setActionError(null);
    try {
      await archiveProduct(product.id);
      onAfter();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to archive product');
    } finally {
      setPendingId(null);
    }
  }, []);

  const restore = useCallback(async (product: ApiProduct, onAfter: () => void) => {
    setPendingId(product.id);
    setActionError(null);
    try {
      await restoreProduct(product.id);
      onAfter();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to restore product');
    } finally {
      setPendingId(null);
    }
  }, []);

  return { pendingId, actionError, clearError, archive, restore };
}
