import React, { useCallback, useState } from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';
import {
  deleteLabel,
  restoreLabel,
  forceDeleteLabel,
  type ApiLabel,
} from '../../../../../services/labels';

interface UseRowLabelActionsParams {
  labels: ApiLabel[];
  setLabels: React.Dispatch<React.SetStateAction<ApiLabel[]>>;
  setActionMessage: (msg: string | null) => void;
  setTrashCount: React.Dispatch<React.SetStateAction<number>>;
}

export function useRowLabelActions({ labels, setLabels, setActionMessage, setTrashCount }: UseRowLabelActionsParams) {
  // Holds the row pending confirmation. `mode` distinguishes a soft
  // delete (move to trash) from a permanent delete (no recovery) and a
  // restore (trash → active list).
  const [pendingDelete, setPendingDelete] = useState<{ row: Delivery; mode: 'soft' | 'force' | 'restore' } | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  /* ---------- Soft-delete handlers ---------- */
  const handleDeleteLabel = useCallback((row: Delivery) => {
    setPendingDelete({ row, mode: 'soft' });
  }, []);

  const performSoftDelete = useCallback(async (row: Delivery) => {
    const id = Number(row.id);
    if (!Number.isFinite(id)) return;
    const previous = labels;
    setIsConfirmBusy(true);
    setLabels(prev => prev.filter(l => l.id !== id));
    try {
      await deleteLabel(id);
      setTrashCount(c => c + 1);
      setActionMessage('Label deleted');
    } catch (err) {
      setLabels(previous);
      setActionMessage(err instanceof Error ? err.message : 'Could not delete label.');
    } finally {
      setIsConfirmBusy(false);
      setPendingDelete(null);
    }
  }, [labels, setLabels, setActionMessage, setTrashCount]);

  const handleRestoreLabel = useCallback(async (row: Delivery) => {
    const id = Number(row.id);
    if (!Number.isFinite(id)) return;
    const previous = labels;
    setLabels(prev => prev.filter(l => l.id !== id));
    try {
      await restoreLabel(id);
      setTrashCount(c => Math.max(0, c - 1));
      setActionMessage('Label restored');
    } catch (err) {
      setLabels(previous);
      setActionMessage(err instanceof Error ? err.message : 'Could not restore label.');
    }
  }, [labels, setLabels, setActionMessage, setTrashCount]);

  const handleForceDeleteLabel = useCallback((row: Delivery) => {
    setPendingDelete({ row, mode: 'force' });
  }, []);

  const performForceDelete = useCallback(async (row: Delivery) => {
    const id = Number(row.id);
    if (!Number.isFinite(id)) return;
    const previous = labels;
    setIsConfirmBusy(true);
    setLabels(prev => prev.filter(l => l.id !== id));
    try {
      await forceDeleteLabel(id);
      setTrashCount(c => Math.max(0, c - 1));
      setActionMessage('Label permanently deleted');
    } catch (err) {
      setLabels(previous);
      setActionMessage(err instanceof Error ? err.message : 'Could not delete label.');
    } finally {
      setIsConfirmBusy(false);
      setPendingDelete(null);
    }
  }, [labels, setLabels, setActionMessage, setTrashCount]);

  return {
    pendingDelete,
    setPendingDelete,
    isConfirmBusy,
    handleDeleteLabel,
    performSoftDelete,
    handleRestoreLabel,
    handleForceDeleteLabel,
    performForceDelete,
  };
}
