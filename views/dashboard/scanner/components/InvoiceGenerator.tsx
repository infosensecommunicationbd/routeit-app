import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  printInvoices,
  apiInvoiceToInvoiceData,
} from './Invoice';
import DataTable from '../../../../components/common/DataTable';
import { ClearAllButton } from '../../../../components/common/FilterDropdown';
import {
  fetchAllInvoices,
  fetchInvoices,
  markInvoicePrinted,
  resetInvoicePrintStatus,
  bulkMarkInvoicesPrinted,
  deleteInvoice,
  restoreInvoice,
  forceDeleteInvoice,
  type ApiInvoice,
} from '../../../../services/invoices';
import { PrintBulkActionsBar } from './PrintBulkActionsBar';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { EMPTY_FILTERS } from './invoiceGenerator/constants';
import type { InvoiceFilters } from './invoiceGenerator/types';
import { countActiveFilters, filterInvoices } from './invoiceGenerator/helpers';
import { useBulkInvoiceActions } from './invoiceGenerator/useBulkInvoiceActions';
import { ErrorBanner } from './invoiceGenerator/components/ErrorBanner';
import { ActionMessage } from './invoiceGenerator/components/ActionMessage';
import { FilterPanel } from './invoiceGenerator/components/FilterPanel';
import { FilterToggleButton } from './invoiceGenerator/components/FilterToggleButton';
import { TrashToolbar } from './invoiceGenerator/components/TrashToolbar';
import { buildInvoiceColumns } from './invoiceGenerator/components/buildInvoiceColumns';
import {
  buildActiveRowActions,
  buildKebabItems,
  buildTrashRowActions,
} from './invoiceGenerator/components/rowActions';

export const InvoiceGenerator: React.FC = () => {
  const merchantBrand = useMerchantBrand();
  const [invoices, setInvoices] = useState<ApiInvoice[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedRows, setSelectedRows] = useState<ApiInvoice[]>([]);
  const [filters, setFilters] = useState<InvoiceFilters>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [isBulkPrinting, setIsBulkPrinting] = useState(false);
  /** Inline trash toggle — mirrors the LabelGenerator pattern. When `only`,
   *  the API returns soft-deleted rows and the row actions swap to
   *  Restore + Delete forever. */
  const [trashView, setTrashView] = useState<'active' | 'only'>('active');
  const [trashCount, setTrashCount] = useState<number>(0);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [apiCounts, setApiCounts] = useState<{ total: number; printed: number; not_printed: number }>({ total: 0, printed: 0, not_printed: 0 });
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  /** Row pending confirmation. `mode` distinguishes a soft delete (move to
   *  trash), a permanent delete (no recovery) and a restore (trash → active
   *  list). Mirrors the LabelGenerator pattern so both surfaces confirm via
   *  the shared ConfirmDialog rather than firing immediately / using
   *  window.confirm. */
  const [pendingDelete, setPendingDelete] = useState<{ row: ApiInvoice; mode: 'soft' | 'force' | 'restore' } | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  /* ---------- Fetch invoices from the API ---------- */
  const loadInvoices = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const trashParam = trashView === 'only' ? 'only' : 'active';
      const [invoicesResp, countResp] = await Promise.all([
        fetchAllInvoices(trashParam),
        trashView === 'only'
          ? Promise.resolve({ pagination: { total: -1 } })
          : fetchInvoices({ per_page: 1, trash: 'only' }).catch(() => ({ pagination: { total: 0 } })),
      ]);
      setInvoices(invoicesResp.invoices);
      setApiCounts(invoicesResp.counts);
      if (countResp.pagination.total >= 0) setTrashCount(countResp.pagination.total);
    } catch (err) {
      setInvoices([]);
      setApiCounts({ total: 0, printed: 0, not_printed: 0 });
      setLoadError(err instanceof Error ? err.message : 'Failed to load invoices.');
    } finally {
      setIsLoading(false);
      setHasLoadedOnce(true);
    }
  }, [trashView]);

  useEffect(() => { void loadInvoices(); }, [loadInvoices]);

  /* If a brand-new tenant has zero printed invoices, drop the default
   * "Not printed" filter so the empty state reads correctly. Only runs
   * once — manual reapplication of the filter is respected. */
  const initialFilterAdjustedRef = useRef(false);
  useEffect(() => {
    if (initialFilterAdjustedRef.current) return;
    if (!hasLoadedOnce) return;
    const isDefaultFilter = filters.printStatus.length === 1 && filters.printStatus[0] === 'not_printed';
    if (!isDefaultFilter) {
      initialFilterAdjustedRef.current = true;
      return;
    }
    if (apiCounts.printed === 0) {
      setFilters((prev) => ({ ...prev, printStatus: [] }));
    }
    initialFilterAdjustedRef.current = true;
  }, [hasLoadedOnce, apiCounts.printed, filters.printStatus]);

  useEffect(() => {
    if (!actionMessage) return;
    const t = window.setTimeout(() => setActionMessage(null), 3000);
    return () => window.clearTimeout(t);
  }, [actionMessage]);

  /* ---------- Derived ids ---------- */
  const printedIds = useMemo(
    () => new Set(invoices.filter(i => i.print_status === 'printed').map(i => String(i.id))),
    [invoices]
  );

  const printStatusCounts = useMemo(() => {
    const printed = invoices.filter(i => printedIds.has(String(i.id))).length;
    return { printed, not_printed: invoices.length - printed };
  }, [invoices, printedIds]);

  /* ---------- Client-side filtering ---------- */
  const filteredRows = useMemo(
    () => filterInvoices(invoices, filters, printedIds),
    [invoices, filters, printedIds],
  );

  const activeFilterCount = countActiveFilters(filters);

  /* ---------- State helpers ---------- */
  const applyUpdatedInvoice = useCallback((updated: ApiInvoice) => {
    setInvoices(prev => prev.map(i => i.id === updated.id ? updated : i));
  }, []);

  /* ---------- Inline print-status dropdown handler ---------- */
  /** Flip the invoice's print state from the Print pill — same endpoints the
   *  row/bulk actions use, so counts and filters stay consistent. */
  const handlePrintStatusChange = useCallback(async (row: ApiInvoice, printed: boolean) => {
    setLoadError(null);
    try {
      const { invoice: updated } = printed
        ? await markInvoicePrinted(row.id)
        : await resetInvoicePrintStatus(row.id);
      applyUpdatedInvoice(updated);
      setActionMessage(printed ? 'Marked as printed' : 'Marked as not printed');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to update print status.');
    }
  }, [applyUpdatedInvoice]);

  /* ---------- Columns ---------- */
  const columns = useMemo(
    () => buildInvoiceColumns({
      currency: merchantBrand.currency,
      // Trash rows are frozen — no inline edits until restored.
      onPrintStatusChange: trashView === 'only' ? undefined : (row, printed) => { void handlePrintStatusChange(row, printed); },
    }),
    [merchantBrand.currency, trashView, handlePrintStatusChange],
  );

  /* ---------- Print invoice ---------- */
  const printInvoice = useCallback(async (invoice: ApiInvoice) => {
    setLoadError(null);
    try {
      await printInvoices([apiInvoiceToInvoiceData(invoice, merchantBrand)]);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to open print window.');
      return;
    }
    try {
      const { invoice: updated } = await markInvoicePrinted(invoice.id);
      applyUpdatedInvoice(updated);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to mark invoice as printed.');
    }
  }, [applyUpdatedInvoice, merchantBrand]);

  /* ---------- Bulk print ---------- */
  const handleBulkPrint = async () => {
    if (!selectedRows.length || isBulkPrinting) return;
    setIsBulkPrinting(true);
    setLoadError(null);

    const ids = selectedRows.map(i => Number(i.id));
    const toPrint = invoices
      .filter(i => ids.includes(i.id))
      .map(i => apiInvoiceToInvoiceData(i, merchantBrand));

    if (toPrint.length === 0) {
      setIsBulkPrinting(false);
      return;
    }

    try {
      await printInvoices(toPrint);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to open print window.');
      setIsBulkPrinting(false);
      return;
    }

    try {
      await bulkMarkInvoicesPrinted(ids);
      const { invoices: fresh } = await fetchAllInvoices();
      setInvoices(fresh);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to mark invoices as printed.');
    } finally {
      setIsBulkPrinting(false);
      setFilters(prev => prev.printStatus.length === 1 && prev.printStatus[0] === 'not_printed'
        ? { ...prev, printStatus: [] }
        : prev);
    }
  };

  /* ---------- Bulk handlers used by the PrintBulkActionsBar ---------- */
  const {
    isBulkMarking,
    isBulkDeleting,
    isBulkRestoring,
    isBulkForceDeleting,
    handleBulkMarkPrinted,
    handleBulkMarkNotPrinted,
    handleBulkDelete,
    handleBulkRestore,
    handleBulkForceDelete,
  } = useBulkInvoiceActions({
    selectedRows,
    invoices,
    setInvoices,
    setSelectedRows,
    setTrashCount,
    setActionMessage,
  });

  /* ---------- Soft-delete handlers ---------- */
  const handleDelete = useCallback((row: ApiInvoice) => {
    setPendingDelete({ row, mode: 'soft' });
  }, []);

  const performSoftDelete = useCallback(async (row: ApiInvoice) => {
    const id = Number(row.id);
    if (!Number.isFinite(id)) return;
    const previous = invoices;
    setIsConfirmBusy(true);
    setInvoices(prev => prev.filter(i => i.id !== id));
    try {
      await deleteInvoice(id);
      setTrashCount(c => c + 1);
      setActionMessage('Invoice deleted');
    } catch (err) {
      setInvoices(previous);
      setActionMessage(err instanceof Error ? err.message : 'Could not delete invoice.');
    } finally {
      setIsConfirmBusy(false);
      setPendingDelete(null);
    }
  }, [invoices]);

  const handleRestore = useCallback(async (row: ApiInvoice) => {
    const id = Number(row.id);
    if (!Number.isFinite(id)) return;
    const previous = invoices;
    setInvoices(prev => prev.filter(i => i.id !== id));
    try {
      await restoreInvoice(id);
      setTrashCount(c => Math.max(0, c - 1));
      setActionMessage('Invoice restored');
    } catch (err) {
      setInvoices(previous);
      setActionMessage(err instanceof Error ? err.message : 'Could not restore invoice.');
    }
  }, [invoices]);

  const handleForceDelete = useCallback((row: ApiInvoice) => {
    setPendingDelete({ row, mode: 'force' });
  }, []);

  const performForceDelete = useCallback(async (row: ApiInvoice) => {
    const id = Number(row.id);
    if (!Number.isFinite(id)) return;
    const previous = invoices;
    setIsConfirmBusy(true);
    setInvoices(prev => prev.filter(i => i.id !== id));
    try {
      await forceDeleteInvoice(id);
      setTrashCount(c => Math.max(0, c - 1));
      setActionMessage('Invoice permanently deleted');
    } catch (err) {
      setInvoices(previous);
      setActionMessage(err instanceof Error ? err.message : 'Could not delete invoice.');
    } finally {
      setIsConfirmBusy(false);
      setPendingDelete(null);
    }
  }, [invoices]);

  return (
    <div>
      {loadError && <ErrorBanner message={loadError} />}

      {actionMessage && <ActionMessage message={actionMessage} />}

      <PrintBulkActionsBar
        artifact="invoice"
        count={selectedRows.length}
        clearSelection={() => setSelectedRows([])}
        trashView={trashView === 'only'}
        onBulkPrint={handleBulkPrint}
        isBulkPrinting={isBulkPrinting}
        onMarkPrinted={handleBulkMarkPrinted}
        isMarkingPrinted={isBulkMarking === 'printing'}
        onMarkNotPrinted={handleBulkMarkNotPrinted}
        isMarkingNotPrinted={isBulkMarking === 'resetting'}
        onDelete={handleBulkDelete}
        isDeleting={isBulkDeleting}
        onRestore={handleBulkRestore}
        isRestoring={isBulkRestoring}
        onForceDelete={handleBulkForceDelete}
        isForceDeleting={isBulkForceDeleting}
      />

      <DataTable<ApiInvoice>
        rows={filteredRows}
        columns={columns}
        rowIdField="id"
        density="comfortable"
        pagination
        paginationPageSize={10}
        paginationPageSizeOptions={[10, 25, 50]}
        rowSelection="multiple"
        onSelectionChanged={setSelectedRows}
        showSearch
        searchPlaceholder="Search…"
        showColumnToggle
        enableCsvExport
        csvFileName="invoices-export"
        noRowsMessage={
          isLoading || !hasLoadedOnce
            ? 'Loading invoices…'
            : apiCounts.total === 0
              ? (trashView === 'only'
                  ? 'Trash is empty.'
                  : 'No invoices yet. An invoice is issued when an order is placed, or create one from the "Create invoice" tab.')
              : 'No invoices match your current filters.'
        }
        filterPanel={showFilters ? (
          <FilterPanel filters={filters} setFilters={setFilters} printStatusCounts={printStatusCounts} />
        ) : undefined}
        toolbarCenter={showFilters ? <ClearAllButton count={activeFilterCount} onClear={() => setFilters({ ...EMPTY_FILTERS, printStatus: [] })} /> : undefined}
        kebabItems={buildKebabItems({
          trashView,
          trashCount,
          onToggle: () => { setTrashView(v => v === 'only' ? 'active' : 'only'); setSelectedRows([]); },
        })}
        toolbarStart={
          trashView === 'only' ? (
            <TrashToolbar onBackToActive={() => { setTrashView('active'); setSelectedRows([]); }} />
          ) : (
            <FilterToggleButton
              showFilters={showFilters}
              activeFilterCount={activeFilterCount}
              onToggle={() => setShowFilters(v => !v)}
            />
          )
        }
        actions={trashView === 'only'
          ? buildTrashRowActions({
              onRestore: (row) => { setPendingDelete({ row, mode: 'restore' }); },
              onForceDelete: (row) => { void handleForceDelete(row); },
            })
          : buildActiveRowActions({
              onPrint: (row) => { void printInvoice(row); },
              onDelete: (row) => { handleDelete(row); },
            })}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete?.mode === 'force'
            ? 'Permanently delete invoice?'
            : pendingDelete?.mode === 'restore'
              ? 'Restore invoice?'
              : 'Delete invoice?'
        }
        message={
          pendingDelete?.mode === 'force'
            ? 'This cannot be undone. The invoice will be removed forever.'
            : pendingDelete?.mode === 'restore'
              ? 'The invoice moves out of the trash and back to the active list.'
              : 'The invoice will move to trash. You can restore it from there until it is permanently deleted.'
        }
        confirmLabel={
          pendingDelete?.mode === 'force'
            ? 'Delete forever'
            : pendingDelete?.mode === 'restore'
              ? 'Restore'
              : 'Delete'
        }
        variant={pendingDelete?.mode === 'restore' ? 'primary' : 'danger'}
        isBusy={isConfirmBusy}
        onCancel={() => { if (!isConfirmBusy) setPendingDelete(null); }}
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.mode === 'force') void performForceDelete(pendingDelete.row);
          else if (pendingDelete.mode === 'restore') {
            // Close first, then run the original restore handler unchanged —
            // it manages its own optimistic update + rollback.
            const target = pendingDelete.row;
            setPendingDelete(null);
            void handleRestore(target);
          }
          else void performSoftDelete(pendingDelete.row);
        }}
      />

    </div>
  );
};
