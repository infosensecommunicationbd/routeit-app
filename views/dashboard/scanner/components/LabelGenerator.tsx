import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import type { Delivery } from '../../../../data/mockDashboardData';
import {
  printShippingLabels,
  apiLabelToLabelData,
} from './ShippingLabel';
import DataTable from '../../../../components/common/DataTable';
import {
  ClearAllButton,
} from '../../../../components/common/FilterDropdown';
import {
  fetchAllLabels,
  fetchLabels,
  markLabelPrinted,
  resetLabelPrintStatus,
  type ApiLabel,
} from '../../../../services/labels';
import { PrintBulkActionsBar } from './PrintBulkActionsBar';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { EMPTY_FILTERS } from './labelGenerator/constants';
import type { LabelFilters } from './labelGenerator/types';
import { labelToRow } from './labelGenerator/helpers';
import { ErrorBanner } from './labelGenerator/components/ErrorBanner';
import { ActionMessage } from './labelGenerator/components/ActionMessage';
import { FilterPanel } from './labelGenerator/components/FilterPanel';
import { FilterToggleButton } from './labelGenerator/components/FilterToggleButton';
import { TrashToolbar } from './labelGenerator/components/TrashToolbar';
import { buildLabelColumns } from './labelGenerator/components/buildLabelColumns';
import { buildActiveRowActions, buildTrashRowActions, buildTrashKebabItem } from './labelGenerator/components/rowActions';
import { useBulkLabelActions } from './labelGenerator/useBulkLabelActions';
import { useRowLabelActions } from './labelGenerator/useRowLabelActions';

export const LabelGenerator: React.FC = () => {
  // Populate the merchant brand cache so apiLabelToLabelData can fall back to
  // it for pre-migration labels that don't carry a merchant snapshot. The
  // currency code is also used by the Total column formatter.
  const merchantBrand = useMerchantBrand();
  const [labels, setLabels] = useState<ApiLabel[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedRows, setSelectedRows] = useState<Delivery[]>([]);
  const [filters, setFilters] = useState<LabelFilters>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  /** Inline trash toggle. Mirrors the Orders/Drivers/Customers pattern but
   *  scoped to this component since Labels lives inside the ScannerView
   *  tabs (no dedicated /labels/trash route). When `only`, the API
   *  returns soft-deleted rows and the row actions swap to Restore +
   *  Delete forever. */
  const [trashView, setTrashView] = useState<'active' | 'only'>('active');
  const [trashCount, setTrashCount] = useState<number>(0);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  /** API-side counts of every label for this tenant, regardless of the
   *  current client filter (the merchant's view may hide rows but the
   *  banner / empty-state copy needs to know what *exists* on the
   *  server to phrase things correctly). Initialised to a "loading"
   *  state and replaced by the first API response. */
  const [apiCounts, setApiCounts] = useState<{ total: number; printed: number; not_printed: number }>({ total: 0, printed: 0, not_printed: 0 });
  /** True once the API has responded at least once, even if it
   *  returned an empty list. Lets us tell "still fetching" from "ran
   *  and got nothing" — important for the empty-state copy. */
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  /* ---------- Fetch labels from the API ---------- */
  const loadLabels = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const trashParam = trashView === 'only' ? 'only' : 'active';
      const [labelsResp, countResp] = await Promise.all([
        fetchAllLabels(trashParam),
        trashView === 'only'
          ? Promise.resolve({ pagination: { total: -1 } })
          : fetchLabels({ per_page: 1, trash: 'only' }).catch(() => ({ pagination: { total: 0 } })),
      ]);
      setLabels(labelsResp.labels);
      setApiCounts(labelsResp.counts);
      if (countResp.pagination.total >= 0) setTrashCount(countResp.pagination.total);
    } catch (err) {
      setLabels([]);
      setApiCounts({ total: 0, printed: 0, not_printed: 0 });
      setLoadError(err instanceof Error ? err.message : 'Failed to load labels.');
    } finally {
      setIsLoading(false);
      setHasLoadedOnce(true);
    }
  }, [trashView]);

  useEffect(() => { void loadLabels(); }, [loadLabels]);

  /* Adjust the default `not_printed` filter once API counts are in.
   * The default exists to keep a busy merchant's view tidy by hiding
   * already-printed labels, but it's misleading on a brand-new
   * tenant: the empty list reads as "labels are hidden" when really
   * there are none yet. Auto-clearing the filter on first load when
   * no printed labels exist (or no labels at all) makes the page
   * show whatever's actually there. Only runs once — if the merchant
   * later prints + reapplies the filter manually, we respect that. */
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

  /* ---------- Auto-clear the action message toast after 2s ---------- */
  useEffect(() => {
    if (!actionMessage) return;
    const t = window.setTimeout(() => setActionMessage(null), 2000);
    return () => window.clearTimeout(t);
  }, [actionMessage]);

  /* ---------- Convert labels into the Delivery + Order rows the UI expects ---------- */
  const rowPairs = useMemo(() => labels.map(labelToRow), [labels]);
  const deliveries = useMemo(() => rowPairs.map(p => p.delivery), [rowPairs]);
  const orderMap = useMemo(() => new Map(rowPairs.map(p => [p.order.id, p.order])), [rowPairs]);

  /* ---------- Draft orders (derived from API data) ----------
     Read straight off the label's source order rather than the mapped
     Delivery: the delivery vocabulary has no `draft` member, so the mapper
     collapses drafts into `pending` and the distinction is already lost by
     the time the row is built. */
  const draftOrderIds = useMemo(
    () => new Set(
      labels
        .filter(l => l.order?.status === 'draft')
        .map(l => String(l.order?.id ?? l.id))
    ),
    [labels]
  );

  /* ---------- Labels printed/not-printed set (derived from API data) ---------- */
  const printedIds = useMemo(
    () => new Set(labels.filter(l => l.print_status === 'printed').map(l => String(l.id))),
    [labels]
  );

  /* ---------- Counts for filter pills ---------- */
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    deliveries.forEach(d => { counts[d.status] = (counts[d.status] || 0) + 1; });
    return counts;
  }, [deliveries]);

  const printStatusCounts = useMemo(() => {
    const printed = deliveries.filter(d => printedIds.has(d.id)).length;
    return { printed, not_printed: deliveries.length - printed };
  }, [deliveries, printedIds]);

  /* ---------- Client-side filtering (matches the previous behavior) ---------- */
  const filteredRows = useMemo(() => {
    let result = deliveries;
    if (filters.status.length > 0) {
      result = result.filter(d => filters.status.includes(d.status));
    }
    if (filters.paymentMethod.length > 0) {
      result = result.filter(d => {
        const order = orderMap.get(d.orderId);
        return order && filters.paymentMethod.includes(order.paymentMethod);
      });
    }
    if (filters.priority.length > 0) {
      // Priority comes from the label itself, not the order
      result = result.filter(d => {
        const label = labels.find(l => String(l.id) === d.id);
        return label && filters.priority.includes(label.priority);
      });
    }
    if (filters.deliveryType.length > 0) {
      result = result.filter(d => {
        const order = orderMap.get(d.orderId);
        return order && filters.deliveryType.includes(order.deliveryType);
      });
    }
    if (filters.printStatus.length > 0 && filters.printStatus.length < 2) {
      if (filters.printStatus.includes('printed')) {
        result = result.filter(d => printedIds.has(d.id));
      } else {
        result = result.filter(d => !printedIds.has(d.id));
      }
    }
    // Amount filter — parsed lazily so partial typing ("12." while the
    // merchant is mid-edit) doesn't drop every row to zero matches.
    const minAmount = filters.amountMin.trim() ? Number(filters.amountMin) : null;
    const maxAmount = filters.amountMax.trim() ? Number(filters.amountMax) : null;
    if (minAmount !== null && Number.isFinite(minAmount)) {
      result = result.filter(d => (orderMap.get(d.orderId)?.total ?? 0) >= minAmount);
    }
    if (maxAmount !== null && Number.isFinite(maxAmount)) {
      result = result.filter(d => (orderMap.get(d.orderId)?.total ?? 0) <= maxAmount);
    }
    return result;
  }, [deliveries, filters, orderMap, printedIds, labels]);

  const activeFilterCount = [
    filters.status.length > 0,
    filters.paymentMethod.length > 0,
    filters.priority.length > 0,
    filters.deliveryType.length > 0,
    filters.printStatus.length > 0 && filters.printStatus.length < 2,
    filters.amountMin.trim() !== '' || filters.amountMax.trim() !== '',
  ].filter(Boolean).length;

  /* ---------- Helper: merge an updated ApiLabel back into state ---------- */
  const applyUpdatedLabel = useCallback((updated: ApiLabel) => {
    setLabels(prev => prev.map(l => l.id === updated.id ? updated : l));
  }, []);

  /* ---------- Inline print-status dropdown handler ---------- */
  /** Flip the label's print state from the Print pill — same endpoints the
   *  row/bulk actions use, so counts and filters stay consistent. */
  const handlePrintStatusChange = useCallback(async (row: Delivery, printed: boolean) => {
    setLoadError(null);
    try {
      const { label: updated } = printed
        ? await markLabelPrinted(Number(row.id))
        : await resetLabelPrintStatus(Number(row.id));
      applyUpdatedLabel(updated);
      setActionMessage(printed ? 'Marked as printed' : 'Marked as not printed');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to update print status.');
    }
  }, [applyUpdatedLabel]);

  /* ---------- Column definitions ---------- */
  const columns = useMemo(
    () => buildLabelColumns({
      orderMap,
      printedIds,
      draftOrderIds,
      labels,
      currency: merchantBrand.currency,
      // Trash rows are frozen — no inline edits until restored.
      onPrintStatusChange: trashView === 'only' ? undefined : (row, printed) => { void handlePrintStatusChange(row, printed); },
    }),
    [orderMap, printedIds, draftOrderIds, labels, merchantBrand.currency, trashView, handlePrintStatusChange]
  );

  /* ---------- Print single label (uses the canonical backend qr_payload) ---------- */
  const printLabel = useCallback(async (del: Delivery) => {
    const apiLabel = labels.find(l => String(l.id) === del.id);
    if (!apiLabel) return;
    setLoadError(null);
    // Open the print window first so it stays inside the user gesture and isn't
    // blocked by the browser's pop-up policy.
    try {
      await printShippingLabels([apiLabelToLabelData(apiLabel)]);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to open print window.');
      return;
    }
    try {
      const { label: updated } = await markLabelPrinted(Number(del.id));
      applyUpdatedLabel(updated);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to mark label as printed.');
    }
  }, [labels, applyUpdatedLabel]);

  /* ---------- Bulk + row action handlers (extracted to hooks) ---------- */
  const bulk = useBulkLabelActions({
    labels,
    setLabels,
    selectedRows,
    setSelectedRows,
    setLoadError,
    setActionMessage,
    setTrashCount,
    setFilters,
    trashView: trashView === 'only',
  });

  const row = useRowLabelActions({
    labels,
    setLabels,
    setActionMessage,
    setTrashCount,
  });

  return (
    <div>
      <ErrorBanner message={loadError} />

      <ActionMessage message={actionMessage} />

      <PrintBulkActionsBar
        artifact="label"
        count={selectedRows.length}
        clearSelection={() => setSelectedRows([])}
        trashView={trashView === 'only'}
        onBulkPrint={bulk.handleBulkPrint}
        isBulkPrinting={bulk.isBulkPrinting}
        onMarkPrinted={bulk.handleBulkMarkPrinted}
        isMarkingPrinted={bulk.isBulkMarking === 'printing'}
        onMarkNotPrinted={bulk.handleBulkMarkNotPrinted}
        isMarkingNotPrinted={bulk.isBulkMarking === 'resetting'}
        onDelete={bulk.handleBulkDelete}
        isDeleting={bulk.isBulkDeleting}
        onRestore={bulk.handleBulkRestore}
        isRestoring={bulk.isBulkRestoring}
        onForceDelete={bulk.handleBulkForceDelete}
        isForceDeleting={bulk.isBulkForceDeleting}
      />

      <DataTable<Delivery>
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
        csvFileName="labels-export"
        noRowsMessage={
          isLoading
            ? 'Loading labels…'
            : !hasLoadedOnce
              ? 'Loading labels…'
              : apiCounts.total === 0
                // Brand-new tenant with no orders yet — labels are
                // generated automatically when orders are created, so
                // surface that flow rather than telling the merchant
                // their filters are wrong. In trash view, an empty total
                // means the trash itself is empty.
                ? (trashView === 'only'
                    ? 'Trash is empty.'
                    : 'No labels yet. They appear here automatically as you create orders.')
                : 'No labels match your current filters.'
        }
        filterPanel={showFilters ? (
          <FilterPanel
            filters={filters}
            setFilters={setFilters}
            statusCounts={statusCounts}
            printStatusCounts={printStatusCounts}
          />
        ) : undefined}
        toolbarCenter={showFilters ? <ClearAllButton count={activeFilterCount} onClear={() => setFilters({ ...EMPTY_FILTERS, printStatus: [] })} /> : undefined}
        kebabItems={[buildTrashKebabItem({
          trashView: trashView === 'only',
          trashCount,
          onToggle: () => { setTrashView(v => v === 'only' ? 'active' : 'only'); setSelectedRows([]); },
        })]}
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
              onRestore: (r) => { row.setPendingDelete({ row: r, mode: 'restore' }); },
              onForceDelete: (r) => { row.handleForceDeleteLabel(r); },
            })
          : buildActiveRowActions({
              onPrint: (r) => { void printLabel(r); },
              onDelete: (r) => { row.handleDeleteLabel(r); },
            })}
      />

      <ConfirmDialog
        open={row.pendingDelete !== null}
        title={
          row.pendingDelete?.mode === 'force'
            ? 'Permanently delete label?'
            : row.pendingDelete?.mode === 'restore'
              ? 'Restore label?'
              : 'Delete label?'
        }
        message={
          row.pendingDelete?.mode === 'force'
            ? 'This cannot be undone. The label will be removed forever.'
            : row.pendingDelete?.mode === 'restore'
              ? 'The label moves out of the trash and back to the active list.'
              : 'The label will move to trash. You can restore it from there until it is permanently deleted.'
        }
        confirmLabel={
          row.pendingDelete?.mode === 'force'
            ? 'Delete forever'
            : row.pendingDelete?.mode === 'restore'
              ? 'Restore'
              : 'Delete'
        }
        variant={row.pendingDelete?.mode === 'restore' ? 'primary' : 'danger'}
        isBusy={row.isConfirmBusy}
        onCancel={() => { if (!row.isConfirmBusy) row.setPendingDelete(null); }}
        onConfirm={() => {
          if (!row.pendingDelete) return;
          if (row.pendingDelete.mode === 'force') void row.performForceDelete(row.pendingDelete.row);
          else if (row.pendingDelete.mode === 'restore') {
            // Close first, then run the original restore handler unchanged —
            // it manages its own optimistic update + rollback.
            const target = row.pendingDelete.row;
            row.setPendingDelete(null);
            void row.handleRestoreLabel(target);
          }
          else void row.performSoftDelete(row.pendingDelete.row);
        }}
      />

    </div>
  );
};
