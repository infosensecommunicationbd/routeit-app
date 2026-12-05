import { useCallback, useEffect, useState } from 'react';
import {
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  restoreCategory,
  type ApiProductCategory,
} from '../../../../services/inventory';

/** Sort mirrors the backend list order: sort_order, then name. */
const sortCategories = (list: ApiProductCategory[]): ApiProductCategory[] =>
  [...list].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));

/**
 * Data + mutations for the Categories page. Owns the category list (live or
 * trash scope), the per-row busy id, the shared error banner, and the bulk
 * fan-out helpers. Single-row mutations update the local list in place; bulk
 * ops reload the list afterwards (even on partial failure — some rows moved).
 */
export function useCategories(trash: 'active' | 'only' = 'active') {
  const [categories, setCategories] = useState<ApiProductCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [isBulkBusy, setIsBulkBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setIsLoading(true);
    fetchCategories({ trash })
      .then(({ categories }) => setCategories(sortCategories(categories)))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load categories'))
      .finally(() => setIsLoading(false));
  }, [trash]);

  useEffect(() => { load(); }, [load]);

  const create = useCallback(async (name: string): Promise<boolean> => {
    setError(null);
    try {
      const { category } = await createCategory({ name });
      setCategories((prev) => sortCategories([...prev, category]));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create category');
      return false;
    }
  }, []);

  const rename = useCallback(async (cat: ApiProductCategory, name: string): Promise<boolean> => {
    setError(null);
    setBusyId(cat.id);
    try {
      const { category } = await updateCategory(cat.id, { name });
      setCategories((prev) => sortCategories(prev.map((c) => (c.id === cat.id ? category : c))));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rename category');
      return false;
    } finally {
      setBusyId(null);
    }
  }, []);

  const toggleActive = useCallback(async (cat: ApiProductCategory): Promise<void> => {
    setError(null);
    setBusyId(cat.id);
    try {
      const { category } = await updateCategory(cat.id, { is_active: !cat.is_active });
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? category : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update category');
    } finally {
      setBusyId(null);
    }
  }, []);

  const remove = useCallback(async (cat: ApiProductCategory): Promise<boolean> => {
    setError(null);
    setBusyId(cat.id);
    try {
      await deleteCategory(cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete category');
      return false;
    } finally {
      setBusyId(null);
    }
  }, []);

  const restore = useCallback(async (cat: ApiProductCategory): Promise<boolean> => {
    setError(null);
    setBusyId(cat.id);
    try {
      await restoreCategory(cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore category');
      return false;
    } finally {
      setBusyId(null);
    }
  }, []);

  /** Fan one request out per category; partial failures surface with a count. */
  const runBulk = useCallback(async (
    items: ApiProductCategory[],
    op: (c: ApiProductCategory) => Promise<unknown>,
    failMessage: string,
  ): Promise<boolean> => {
    if (items.length === 0) return true;
    setError(null);
    setIsBulkBusy(true);
    const results = await Promise.allSettled(items.map(op));
    setIsBulkBusy(false);
    load();
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed > 0) {
      setError(`${failMessage} — ${failed} of ${items.length} failed.`);
      return false;
    }
    return true;
  }, [load]);

  const bulkSetActive = useCallback((items: ApiProductCategory[], active: boolean) =>
    runBulk(
      items.filter((c) => c.is_active !== active),
      (c) => updateCategory(c.id, { is_active: active }),
      active ? 'Could not show every selected category' : 'Could not hide every selected category',
    ), [runBulk]);

  const bulkDelete = useCallback((items: ApiProductCategory[]) =>
    runBulk(items, (c) => deleteCategory(c.id), 'Could not delete every selected category'), [runBulk]);

  const bulkRestore = useCallback((items: ApiProductCategory[]) =>
    runBulk(items, (c) => restoreCategory(c.id), 'Could not restore every selected category'), [runBulk]);

  return {
    categories,
    isLoading,
    busyId,
    isBulkBusy,
    error,
    clearError: useCallback(() => setError(null), []),
    reload: load,
    create,
    rename,
    toggleActive,
    remove,
    restore,
    bulkSetActive,
    bulkDelete,
    bulkRestore,
  };
}
