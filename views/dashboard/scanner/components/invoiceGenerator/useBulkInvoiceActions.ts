import React, { useState } from 'react';
import {
  bulkDeleteInvoices,
  bulkForceDeleteInvoices,
  bulkMarkInvoicesPrinted,
  bulkResetInvoicesPrintStatus,
  bulkRestoreInvoices,
  fetchAllInvoices,
  type ApiInvoice,
} from '../../../../../services/invoices';

interface Params {
  selectedRows: ApiInvoice[];
  invoices: ApiInvoice[];
  setInvoices: React.Dispatch<React.SetStateAction<ApiInvoice[]>>;
  setSelectedRows: React.Dispatch<React.SetStateAction<ApiInvoice[]>>;
  setTrashCount: React.Dispatch<React.SetStateAction<number>>;
  setActionMessage: (msg: string | null) => void;
}

export function useBulkInvoiceActions({
  selectedRows,
  invoices,
  setInvoices,
  setSelectedRows,
  setTrashCount,
  setActionMessage,
}: Params) {
  const [isBulkMarking, setIsBulkMarking] = useState<'printing' | 'resetting' | null>(null);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkRestoring, setIsBulkRestoring] = useState(false);
  const [isBulkForceDeleting, setIsBulkForceDeleting] = useState(false);

  const handleBulkMarkPrinted = async () => {
    if (!selectedRows.length) return;
    setIsBulkMarking('printing');
    try {
      const ids = selectedRows.map(r => Number(r.id));
      await bulkMarkInvoicesPrinted(ids);
      const { invoices: fresh } = await fetchAllInvoices();
      setInvoices(fresh);
      setActionMessage(`${ids.length} invoice${ids.length === 1 ? '' : 's'} marked as printed`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to mark invoices as printed.');
    } finally {
      setIsBulkMarking(null);
    }
  };

  const handleBulkMarkNotPrinted = async () => {
    if (!selectedRows.length) return;
    setIsBulkMarking('resetting');
    try {
      const ids = selectedRows.map(r => Number(r.id));
      await bulkResetInvoicesPrintStatus(ids);
      const { invoices: fresh } = await fetchAllInvoices();
      setInvoices(fresh);
      setActionMessage(`${ids.length} invoice${ids.length === 1 ? '' : 's'} marked as not printed`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to reset print status.');
    } finally {
      setIsBulkMarking(null);
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedRows.length) return;
    const ids = selectedRows.map(r => Number(r.id));
    setIsBulkDeleting(true);
    const previous = invoices;
    setInvoices(prev => prev.filter(i => !ids.includes(i.id)));
    try {
      await bulkDeleteInvoices(ids);
      setTrashCount(c => c + ids.length);
      setSelectedRows([]);
      setActionMessage(`${ids.length} invoice${ids.length === 1 ? '' : 's'} moved to trash`);
    } catch (err) {
      setInvoices(previous);
      setActionMessage(err instanceof Error ? err.message : 'Failed to delete invoices.');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkRestore = async () => {
    if (!selectedRows.length) return;
    const ids = selectedRows.map(r => Number(r.id));
    setIsBulkRestoring(true);
    const previous = invoices;
    setInvoices(prev => prev.filter(i => !ids.includes(i.id)));
    try {
      await bulkRestoreInvoices(ids);
      setTrashCount(c => Math.max(0, c - ids.length));
      setSelectedRows([]);
      setActionMessage(`${ids.length} invoice${ids.length === 1 ? '' : 's'} restored`);
    } catch (err) {
      setInvoices(previous);
      setActionMessage(err instanceof Error ? err.message : 'Failed to restore invoices.');
    } finally {
      setIsBulkRestoring(false);
    }
  };

  const handleBulkForceDelete = async () => {
    if (!selectedRows.length) return;
    const ids = selectedRows.map(r => Number(r.id));
    setIsBulkForceDeleting(true);
    const previous = invoices;
    setInvoices(prev => prev.filter(i => !ids.includes(i.id)));
    try {
      await bulkForceDeleteInvoices(ids);
      setTrashCount(c => Math.max(0, c - ids.length));
      setSelectedRows([]);
      setActionMessage(`${ids.length} invoice${ids.length === 1 ? '' : 's'} permanently deleted`);
    } catch (err) {
      setInvoices(previous);
      setActionMessage(err instanceof Error ? err.message : 'Failed to delete invoices.');
    } finally {
      setIsBulkForceDeleting(false);
    }
  };

  return {
    isBulkMarking,
    isBulkDeleting,
    isBulkRestoring,
    isBulkForceDeleting,
    handleBulkMarkPrinted,
    handleBulkMarkNotPrinted,
    handleBulkDelete,
    handleBulkRestore,
    handleBulkForceDelete,
  };
}
