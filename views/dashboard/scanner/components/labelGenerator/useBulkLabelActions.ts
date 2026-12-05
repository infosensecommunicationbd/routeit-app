import React, { useState } from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';
import {
  fetchAllLabels,
  bulkMarkLabelsPrinted,
  bulkResetLabelsPrintStatus,
  bulkDeleteLabels,
  bulkRestoreLabels,
  bulkForceDeleteLabels,
  type ApiLabel,
} from '../../../../../services/labels';
import { printShippingLabels, apiLabelToLabelData } from '../ShippingLabel';
import type { LabelFilters } from './types';

interface UseBulkLabelActionsParams {
  labels: ApiLabel[];
  setLabels: React.Dispatch<React.SetStateAction<ApiLabel[]>>;
  selectedRows: Delivery[];
  setSelectedRows: React.Dispatch<React.SetStateAction<Delivery[]>>;
  setLoadError: (msg: string | null) => void;
  setActionMessage: (msg: string | null) => void;
  setTrashCount: React.Dispatch<React.SetStateAction<number>>;
  setFilters: React.Dispatch<React.SetStateAction<LabelFilters>>;
  /** Whether the table is currently showing the trash ("only") view, so the
   *  post-action refresh fetches the same list the user is looking at. */
  trashView: boolean;
}

export function useBulkLabelActions({
  labels,
  setLabels,
  selectedRows,
  setSelectedRows,
  setLoadError,
  setActionMessage,
  setTrashCount,
  setFilters,
  trashView,
}: UseBulkLabelActionsParams) {
  const trashParam = trashView ? 'only' : 'active';
  const [isBulkPrinting, setIsBulkPrinting] = useState(false);
  const [isBulkMarking, setIsBulkMarking] = useState<'printing' | 'resetting' | null>(null);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkRestoring, setIsBulkRestoring] = useState(false);
  const [isBulkForceDeleting, setIsBulkForceDeleting] = useState(false);

  /* ---------- Bulk print: open print window first, then sync print state ---------- */
  const handleBulkPrint = async () => {
    if (!selectedRows.length || isBulkPrinting) return;
    setIsBulkPrinting(true);
    setLoadError(null);

    const ids = selectedRows.map(d => Number(d.id));
    const toPrint = labels
      .filter(l => ids.includes(l.id))
      .map(apiLabelToLabelData);

    if (toPrint.length === 0) {
      setIsBulkPrinting(false);
      return;
    }

    try {
      await printShippingLabels(toPrint);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to open print window.');
      setIsBulkPrinting(false);
      return;
    }

    try {
      await bulkMarkLabelsPrinted(ids);
      const { labels: fresh } = await fetchAllLabels(trashParam);
      setLabels(fresh);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to mark labels as printed.');
    } finally {
      setIsBulkPrinting(false);
      // Drop the "not_printed" filter so the just-printed rows remain visible.
      setFilters(prev => prev.printStatus.length === 1 && prev.printStatus[0] === 'not_printed'
        ? { ...prev, printStatus: [] }
        : prev);
    }
  };

  /* ---------- Bulk status / delete / restore handlers ----------
   * Used by the PrintBulkActionsBar; the existing single-row handlers
   * stay around to power the row-level kebab actions. */
  const handleBulkMarkPrinted = async () => {
    if (!selectedRows.length) return;
    setIsBulkMarking('printing');
    try {
      const ids = selectedRows.map(d => Number(d.id));
      await bulkMarkLabelsPrinted(ids);
      const { labels: fresh } = await fetchAllLabels(trashParam);
      setLabels(fresh);
      setActionMessage(`${ids.length} label${ids.length === 1 ? '' : 's'} marked as printed`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to mark labels as printed.');
    } finally {
      setIsBulkMarking(null);
    }
  };

  const handleBulkMarkNotPrinted = async () => {
    if (!selectedRows.length) return;
    setIsBulkMarking('resetting');
    try {
      const ids = selectedRows.map(d => Number(d.id));
      await bulkResetLabelsPrintStatus(ids);
      const { labels: fresh } = await fetchAllLabels(trashParam);
      setLabels(fresh);
      setActionMessage(`${ids.length} label${ids.length === 1 ? '' : 's'} marked as not printed`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to reset print status.');
    } finally {
      setIsBulkMarking(null);
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedRows.length) return;
    const ids = selectedRows.map(d => Number(d.id));
    setIsBulkDeleting(true);
    const previous = labels;
    setLabels(prev => prev.filter(l => !ids.includes(l.id)));
    try {
      await bulkDeleteLabels(ids);
      setTrashCount(c => c + ids.length);
      setSelectedRows([]);
      setActionMessage(`${ids.length} label${ids.length === 1 ? '' : 's'} moved to trash`);
    } catch (err) {
      setLabels(previous);
      setActionMessage(err instanceof Error ? err.message : 'Failed to delete labels.');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkRestore = async () => {
    if (!selectedRows.length) return;
    const ids = selectedRows.map(d => Number(d.id));
    setIsBulkRestoring(true);
    const previous = labels;
    setLabels(prev => prev.filter(l => !ids.includes(l.id)));
    try {
      await bulkRestoreLabels(ids);
      setTrashCount(c => Math.max(0, c - ids.length));
      setSelectedRows([]);
      setActionMessage(`${ids.length} label${ids.length === 1 ? '' : 's'} restored`);
    } catch (err) {
      setLabels(previous);
      setActionMessage(err instanceof Error ? err.message : 'Failed to restore labels.');
    } finally {
      setIsBulkRestoring(false);
    }
  };

  const handleBulkForceDelete = async () => {
    if (!selectedRows.length) return;
    const ids = selectedRows.map(d => Number(d.id));
    setIsBulkForceDeleting(true);
    const previous = labels;
    setLabels(prev => prev.filter(l => !ids.includes(l.id)));
    try {
      await bulkForceDeleteLabels(ids);
      setTrashCount(c => Math.max(0, c - ids.length));
      setSelectedRows([]);
      setActionMessage(`${ids.length} label${ids.length === 1 ? '' : 's'} permanently deleted`);
    } catch (err) {
      setLabels(previous);
      setActionMessage(err instanceof Error ? err.message : 'Failed to delete labels.');
    } finally {
      setIsBulkForceDeleting(false);
    }
  };

  return {
    isBulkPrinting,
    isBulkMarking,
    isBulkDeleting,
    isBulkRestoring,
    isBulkForceDeleting,
    handleBulkPrint,
    handleBulkMarkPrinted,
    handleBulkMarkNotPrinted,
    handleBulkDelete,
    handleBulkRestore,
    handleBulkForceDelete,
  };
}
