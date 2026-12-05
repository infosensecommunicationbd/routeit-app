import React, { useCallback, useEffect, useState } from 'react';
import { type Customer } from '../../../../data/mockDashboardData';
import {
  updateCustomer as apiUpdateCustomer,
  bulkDeleteCustomers as apiBulkDeleteCustomers,
  deleteCustomer as apiDeleteCustomer,
  restoreCustomer as apiRestoreCustomer,
  forceDeleteCustomer as apiForceDeleteCustomer,
  type ApiCustomer,
  type CustomerType,
  type CustomerStatus,
} from '../../../../services/customers';
import { apiToLocal } from './helpers';

interface UseCustomerActionsParams {
  loadStats: () => void;
  setAllCustomers: React.Dispatch<React.SetStateAction<Customer[]>>;
  selectedIds: Set<string>;
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  trashView: 'active' | 'only';
}

export function useCustomerActions({
  loadStats,
  setAllCustomers,
  selectedIds,
  setSelectedIds,
  trashView,
}: UseCustomerActionsParams) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const [isDeletingSingle, setIsDeletingSingle] = useState(false);
  const [customerToRestore, setCustomerToRestore] = useState<Customer | null>(null);
  const [customerToForceDelete, setCustomerToForceDelete] = useState<Customer | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isForceDeleting, setIsForceDeleting] = useState(false);
  const [isBulkChangingType, setIsBulkChangingType] = useState(false);

  /* ---------- surfaced mutation errors ----------
   * Delete / restore / force-delete used to swallow API failures with a
   * console.error, so a rejected request looked like "nothing happened".
   * These hold the last error message so the confirm dialogs can show it
   * inline and keep themselves open for a retry. Each per-row error clears
   * automatically when its dialog target changes (open for a new row, or
   * cancel) via the effects below; the bulk error is cleared by the bar. */
  const [bulkDeleteError, setBulkDeleteError] = useState<string | null>(null);
  const [deleteSingleError, setDeleteSingleError] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [forceDeleteError, setForceDeleteError] = useState<string | null>(null);

  useEffect(() => { setDeleteSingleError(null); }, [customerToDelete]);
  useEffect(() => { setRestoreError(null); }, [customerToRestore]);
  useEffect(() => { setForceDeleteError(null); }, [customerToForceDelete]);

  /* ---------- customer created callback ---------- */
  const handleCustomerCreated = useCallback((apiCust: ApiCustomer) => {
    setAllCustomers(prev => [apiToLocal(apiCust), ...prev]);
    loadStats();
  }, [loadStats, setAllCustomers]);

  /* ---------- single customer delete ---------- */
  const handleConfirmDeleteSingle = useCallback(async () => {
    if (!customerToDelete) return;
    setIsDeletingSingle(true);
    setDeleteSingleError(null);
    try {
      if (!Number.isNaN(Number(customerToDelete.id))) {
        await apiDeleteCustomer(Number(customerToDelete.id));
      }
      setAllCustomers(prev => prev.filter(c => c.id !== customerToDelete.id));
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(customerToDelete.id);
        return next;
      });
      setCustomerToDelete(null);
      loadStats();
    } catch (err) {
      console.error('Failed to delete customer', err);
      setDeleteSingleError(err instanceof Error ? err.message : 'Could not delete this customer. Please try again.');
    } finally {
      setIsDeletingSingle(false);
    }
  }, [customerToDelete, loadStats, setAllCustomers, setSelectedIds]);

  /* ---------- restore + force delete ---------- */
  const handleConfirmRestore = useCallback(async () => {
    if (!customerToRestore) return;
    setIsRestoring(true);
    setRestoreError(null);
    try {
      if (!Number.isNaN(Number(customerToRestore.id))) {
        await apiRestoreCustomer(Number(customerToRestore.id));
      }
      setAllCustomers(prev => prev.filter(c => c.id !== customerToRestore.id));
      setCustomerToRestore(null);
      loadStats();
    } catch (err) {
      console.error('Failed to restore customer', err);
      setRestoreError(err instanceof Error ? err.message : 'Could not restore this customer. Please try again.');
    } finally {
      setIsRestoring(false);
    }
  }, [customerToRestore, loadStats, setAllCustomers]);

  const handleConfirmForceDelete = useCallback(async () => {
    if (!customerToForceDelete) return;
    setIsForceDeleting(true);
    setForceDeleteError(null);
    try {
      if (!Number.isNaN(Number(customerToForceDelete.id))) {
        await apiForceDeleteCustomer(Number(customerToForceDelete.id));
      }
      setAllCustomers(prev => prev.filter(c => c.id !== customerToForceDelete.id));
      setCustomerToForceDelete(null);
      loadStats();
    } catch (err) {
      console.error('Failed to permanently delete customer', err);
      setForceDeleteError(err instanceof Error ? err.message : 'Could not permanently delete this customer. Please try again.');
    } finally {
      setIsForceDeleting(false);
    }
  }, [customerToForceDelete, loadStats, setAllCustomers]);

  const handleBulkChangeType = useCallback(async (ids: string[], type: CustomerType): Promise<boolean> => {
    if (ids.length === 0) return true;
    setIsBulkChangingType(true);
    try {
      // Mock-fallback rows have non-numeric ids and never hit the API — mutate
      // their local state directly; only real (numeric) ids are sent.
      const mockIds = new Set(ids.filter(id => Number.isNaN(Number(id))));
      const apiIds = ids.filter(id => !Number.isNaN(Number(id)));
      const results = await Promise.all(
        apiIds.map(id => apiUpdateCustomer(Number(id), { type }).then(r => r.customer).catch(err => {
          console.error(`Failed to update customer ${id}`, err);
          return null;
        })),
      );
      const updatedById = new Map<string, Customer>();
      for (const apiCust of results) {
        if (apiCust) {
          const local = apiToLocal(apiCust);
          updatedById.set(local.id, local);
        }
      }
      // Every real update failed — the per-request catch above swallowed each
      // rejection, so without this the caller would think the change succeeded.
      // Signal failure so the bulk bar keeps its menu open and shows an error.
      if (apiIds.length > 0 && updatedById.size === 0) {
        return false;
      }
      if (updatedById.size > 0 || mockIds.size > 0) {
        setAllCustomers(prev => prev.map(c =>
          updatedById.get(c.id) ?? (mockIds.has(c.id) ? { ...c, type } : c),
        ));
        loadStats();
      }
      return true;
    } finally {
      setIsBulkChangingType(false);
    }
  }, [loadStats, setAllCustomers]);

  /* ---------- single-row inline edit (Type / Status dropdowns) ----------
   * Merchants change a customer's type or status straight from the list cell.
   * Optimistic: the cell reflects the choice immediately, then reconciles with
   * the API response; on failure the previous value is restored so the cell
   * never lies about a change that didn't persist. Mock-fallback rows (non-
   * numeric ids) live only in local state and skip the request. */
  const handleInlineUpdate = useCallback(async (
    id: string,
    patch: { type?: CustomerType; status?: CustomerStatus; verified?: boolean },
  ): Promise<boolean> => {
    let prevRow: Customer | undefined;
    setAllCustomers(prev => prev.map(c => {
      if (c.id !== id) return c;
      prevRow = c;
      const next: Customer = { ...c };
      if (patch.type !== undefined) next.type = patch.type;
      if (patch.status !== undefined) next.status = patch.status;
      // `verified` drives three derived local fields. Optimistically flip the
      // badge (isVerified) and the per-channel flags — but only mark a channel
      // verified when that contact actually exists (matches the API, which
      // stamps timestamps only for present contacts). The response reconciles
      // the exact timestamps a beat later.
      if (patch.verified !== undefined) {
        next.isVerified = patch.verified;
        next.emailVerified = patch.verified ? !!c.email : false;
        next.phoneVerified = patch.verified ? !!c.phone : false;
      }
      return next;
    }));
    if (Number.isNaN(Number(id))) { loadStats(); return true; }
    try {
      const r = await apiUpdateCustomer(Number(id), patch);
      const local = apiToLocal(r.customer);
      setAllCustomers(prev => prev.map(c => (c.id === id ? local : c)));
      loadStats();
      return true;
    } catch (err) {
      console.error(`Failed to update customer ${id}`, err);
      if (prevRow) setAllCustomers(prev => prev.map(c => (c.id === id ? prevRow! : c)));
      return false;
    }
  }, [loadStats, setAllCustomers]);

  const handleBulkDelete = useCallback(async (): Promise<boolean> => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return true;
    setIsDeleting(true);
    setBulkDeleteError(null);
    try {
      // In trash view the user is asking for a permanent delete; fall back
      // to iterating the per-row force-delete endpoint since the customers
      // domain doesn't expose a bulk-force-delete yet. Active view goes
      // through the standard soft-delete bulk endpoint.
      // Mock-fallback rows have non-numeric ids and only exist locally — drop
      // them from the request so we never send NaN to the API.
      const apiIds = ids.filter(id => !Number.isNaN(Number(id)));
      if (apiIds.length > 0) {
        if (trashView === 'only') {
          await Promise.all(apiIds.map((id) => apiForceDeleteCustomer(Number(id))));
        } else {
          await apiBulkDeleteCustomers(apiIds.map(id => Number(id)));
        }
      }
      setAllCustomers(prev => prev.filter(c => !selectedIds.has(c.id)));
      setSelectedIds(new Set());
      loadStats();
      return true;
    } catch (err) {
      console.error('Failed to delete customers', err);
      setBulkDeleteError(err instanceof Error ? err.message : 'Could not delete the selected customers. Please try again.');
      return false;
    } finally {
      setIsDeleting(false);
    }
  }, [selectedIds, loadStats, trashView, setAllCustomers, setSelectedIds]);

  // Suppress unused warning — exposed for symmetry / future use.
  void isBulkChangingType;

  return {
    // state
    isDeleting,
    customerToDelete,
    setCustomerToDelete,
    isDeletingSingle,
    customerToRestore,
    setCustomerToRestore,
    customerToForceDelete,
    setCustomerToForceDelete,
    isRestoring,
    isForceDeleting,
    // surfaced errors
    bulkDeleteError,
    clearBulkDeleteError: useCallback(() => setBulkDeleteError(null), []),
    deleteSingleError,
    restoreError,
    forceDeleteError,
    // handlers
    handleCustomerCreated,
    handleConfirmDeleteSingle,
    handleConfirmRestore,
    handleConfirmForceDelete,
    handleBulkChangeType,
    handleInlineUpdate,
    handleBulkDelete,
  };
}
