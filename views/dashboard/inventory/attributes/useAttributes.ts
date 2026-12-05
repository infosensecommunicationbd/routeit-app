import { useCallback, useEffect, useState } from 'react';
import {
  fetchAttributes,
  createAttribute,
  updateAttribute,
  deleteAttribute,
  restoreAttribute,
  type ApiProductAttribute,
  type AttributeValueInput,
} from '../../../../services/inventory';

/** Sort mirrors the backend list order: sort_order, then name. */
const sortAttributes = (list: ApiProductAttribute[]): ApiProductAttribute[] =>
  [...list].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));

/**
 * Data + mutations for the Attributes page. Deliberately the same shape as
 * `useCategories` — the two pages sit side by side under Inventory and share
 * their chrome, so anything that reads differently here is a difference the
 * merchant has to learn for no reason.
 *
 * The one real difference: an attribute carries its values, so `save` takes a
 * whole payload rather than just a name.
 */
export function useAttributes(trash: 'active' | 'only' = 'active') {
  const [attributes, setAttributes] = useState<ApiProductAttribute[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [isBulkBusy, setIsBulkBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setIsLoading(true);
    fetchAttributes({ trash })
      .then(({ attributes }) => setAttributes(sortAttributes(attributes)))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load attributes'))
      .finally(() => setIsLoading(false));
  }, [trash]);

  useEffect(() => { load(); }, [load]);

  const create = useCallback(async (name: string, values: AttributeValueInput[]): Promise<boolean> => {
    setError(null);
    try {
      const { attribute } = await createAttribute({ name, values });
      setAttributes((prev) => sortAttributes([...prev, attribute]));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create attribute');
      return false;
    }
  }, []);

  const save = useCallback(async (
    attr: ApiProductAttribute,
    name: string,
    values: AttributeValueInput[],
  ): Promise<boolean> => {
    setError(null);
    setBusyId(attr.id);
    try {
      const { attribute } = await updateAttribute(attr.id, { name, values });
      setAttributes((prev) => sortAttributes(prev.map((a) => (a.id === attr.id ? attribute : a))));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attribute');
      return false;
    } finally {
      setBusyId(null);
    }
  }, []);

  const toggleActive = useCallback(async (attr: ApiProductAttribute): Promise<void> => {
    setError(null);
    setBusyId(attr.id);
    try {
      const { attribute } = await updateAttribute(attr.id, { is_active: !attr.is_active });
      setAttributes((prev) => prev.map((a) => (a.id === attr.id ? attribute : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update attribute');
    } finally {
      setBusyId(null);
    }
  }, []);

  const remove = useCallback(async (attr: ApiProductAttribute): Promise<boolean> => {
    setError(null);
    setBusyId(attr.id);
    try {
      await deleteAttribute(attr.id);
      setAttributes((prev) => prev.filter((a) => a.id !== attr.id));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete attribute');
      return false;
    } finally {
      setBusyId(null);
    }
  }, []);

  const restore = useCallback(async (attr: ApiProductAttribute): Promise<boolean> => {
    setError(null);
    setBusyId(attr.id);
    try {
      await restoreAttribute(attr.id);
      setAttributes((prev) => prev.filter((a) => a.id !== attr.id));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore attribute');
      return false;
    } finally {
      setBusyId(null);
    }
  }, []);

  /** Fan one request out per attribute; partial failures surface with a count. */
  const runBulk = useCallback(async (
    items: ApiProductAttribute[],
    op: (a: ApiProductAttribute) => Promise<unknown>,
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

  const bulkSetActive = useCallback((items: ApiProductAttribute[], active: boolean) =>
    runBulk(
      items.filter((a) => a.is_active !== active),
      (a) => updateAttribute(a.id, { is_active: active }),
      active ? 'Could not show every selected attribute' : 'Could not hide every selected attribute',
    ), [runBulk]);

  const bulkDelete = useCallback((items: ApiProductAttribute[]) =>
    runBulk(items, (a) => deleteAttribute(a.id), 'Could not delete every selected attribute'), [runBulk]);

  const bulkRestore = useCallback((items: ApiProductAttribute[]) =>
    runBulk(items, (a) => restoreAttribute(a.id), 'Could not restore every selected attribute'), [runBulk]);

  return {
    attributes,
    isLoading,
    busyId,
    isBulkBusy,
    error,
    clearError: useCallback(() => setError(null), []),
    reload: load,
    create,
    save,
    toggleActive,
    remove,
    restore,
    bulkSetActive,
    bulkDelete,
    bulkRestore,
  };
}
