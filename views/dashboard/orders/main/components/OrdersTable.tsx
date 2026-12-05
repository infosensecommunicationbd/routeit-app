import React, { useMemo } from 'react';
import DataTable from '../../../../../components/common/DataTable';
import type { DataTableApi } from '../../../../../components/common/DataTable';
import type { DummyOrder, FilterState, OrderStatus, AvailableDriver } from '../../types';
import { EMPTY_FILTERS } from '../../constants';
import { ORDERS_FILTERS_STORAGE_KEY } from '../helpers';
import { downloadOrdersCsv } from '../exportOrdersCsv';
import { BulkActionsBar } from '../../filters/BulkActionsBar';
import { AdvancedFilters } from '../../filters/AdvancedFilters';
import { FilterButton, ClearAllButton } from '../../../../../components/common/FilterDropdown';
import { DateRangePicker } from '../../components/DateRangePicker';
import { OrderCardGrid } from '../../components/OrderCardGrid';
import { getOrderColumns } from '../../components/OrderColumns';
import { canArchiveOrder, canEditOrderContent } from '../../../../../services/orderStatus';
import { isStorePickupOrder } from '../../fulfillment';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import type { useOrderRouteEta } from '../../../../../utils/useOrderRouteEta';
import { canDo } from '../../../layout/permissions';

type OrderDistanceEta = ReturnType<typeof useOrderRouteEta>;

interface OrdersTableProps {
  // Selection + grid api (lifted)
  selectedOrders: DummyOrder[];
  setSelectedOrders: React.Dispatch<React.SetStateAction<DummyOrder[]>>;
  setGridApi: (api: DataTableApi | null) => void;
  gridApi: DataTableApi | null;
  // Data
  filteredOrders: DummyOrder[];
  cardFilteredOrders: DummyOrder[];
  ordersLoading: boolean;
  /** Set when the orders request failed. The empty state must not claim "No
   *  orders yet" while that is the case. */
  ordersError?: string | null;
  statusCounts: Record<string, number>;
  facetCounts?: React.ComponentProps<typeof AdvancedFilters>['facetCounts'];
  driverOrderCounts: Record<string, number>;
  availableDrivers: AvailableDriver[];
  orderDistanceEta: OrderDistanceEta;
  // Filters
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  showFilters: boolean;
  setShowFilters: React.Dispatch<React.SetStateAction<boolean>>;
  activeFilterCount: number;
  // Card search forwarding
  cardSearch: string;
  setCardSearch: (q: string) => void;
  // View + trash
  viewMode: 'table' | 'cards';
  trashView: 'active' | 'only';
  trashedOrderCount: number;
  // Print + load helpers
  printingLabelOrderId: string | null;
  loadAvailableDrivers: () => void;
  // Actions
  onOpenDetail: (order: DummyOrder) => void;
  onOpenDetailForEdit: (order: DummyOrder) => void;
  onSetAssignOrder: (order: DummyOrder | null) => void;
  onSetCancelOrder: (order: DummyOrder | null) => void;
  onSetFailOrder: (order: DummyOrder | null) => void;
  onSetTrackingOrder: (order: DummyOrder | null) => void;
  onPrintLabel: (order: DummyOrder) => void;
  onPrintInvoice: (order: DummyOrder) => void;
  onBulkStatus: (status: OrderStatus) => void;
  /** Bulk archive — opens a confirm step naming the selection count. */
  onRequestBulkMoveToTrash: (orderIds: string[]) => void;
  /** Row-level / card-kebab archive — opens a confirm step naming the order. */
  onRequestMoveToTrash: (order: DummyOrder) => void;
  onRestoreFromTrash: (orderIds: string[]) => void;
  onReattempt: (orderId: string) => void;
  /** Mark a non-scheduled store-pickup order collected (→ delivered). */
  onMarkCollected: (order: DummyOrder) => void;
  /** Inline status change from the Status-column / card dropdown. */
  onStatusUpdate: (orderId: string, status: OrderStatus) => void;
  /** Publish a draft order (flip it live). Shown only for `status==='draft'`. */
  onPublishDraft: (order: DummyOrder) => void;
  onNavigateTrashToggle: () => void;
  onBackToActive: () => void;
}

export const OrdersTable: React.FC<OrdersTableProps> = (props) => {
  const {
    selectedOrders,
    setSelectedOrders,
    setGridApi,
    gridApi,
    filteredOrders,
    cardFilteredOrders,
    ordersLoading,
    ordersError,
    statusCounts,
    facetCounts,
    driverOrderCounts,
    availableDrivers,
    orderDistanceEta,
    filters,
    setFilters,
    showFilters,
    setShowFilters,
    activeFilterCount,
    cardSearch,
    setCardSearch,
    viewMode,
    trashView,
    trashedOrderCount,
    printingLabelOrderId,
    loadAvailableDrivers,
    onOpenDetail,
    onOpenDetailForEdit,
    onSetAssignOrder,
    onSetCancelOrder,
    onSetFailOrder,
    onSetTrackingOrder,
    onPrintLabel,
    onPrintInvoice,
    onBulkStatus,
    onRequestBulkMoveToTrash,
    onRequestMoveToTrash,
    onRestoreFromTrash,
    onReattempt,
    onMarkCollected,
    onStatusUpdate,
    onPublishDraft,
    onNavigateTrashToggle,
    onBackToActive,
  } = props;

  const merchantBrand = useMerchantBrand();

  // Controls the member's role cannot use are hidden, not offered and
  // refused — same permission names the API checks per action.
  const canEdit = canDo('editOrder');
  const canDispatch = canDo('dispatchOrder');
  const canArchive = canDo('archiveOrder');
  const canPrintLabel = canDo('printLabel');

  // Card-grid multi-select — mirror the lifted `selectedOrders` into an id set +
  // a per-card toggle so the order cards get checkboxes like the customers /
  // drivers grids, sharing the same selection that drives the bulk-action bar.
  const selectedOrderIdList = useMemo(() => selectedOrders.map((o) => o.id), [selectedOrders]);
  const selectedOrderIds = useMemo(() => new Set(selectedOrderIdList), [selectedOrderIdList]);
  const toggleOrderSelection = (order: DummyOrder) =>
    setSelectedOrders((prev) => (prev.some((o) => o.id === order.id)
      ? prev.filter((o) => o.id !== order.id)
      : [...prev, order]));

  const columns = useMemo(() => getOrderColumns({
    driverOrderCounts, orderDistanceEta,
    dummyDrivers: availableDrivers,
    onOpenAssignModal: !canDispatch ? undefined : (order) => {
      // Refresh the roster on every open so a driver added moments ago in
      // the Drivers tab shows up in the modal without a full page reload.
      void loadAvailableDrivers();
      onSetAssignOrder(order);
    },
    onReattempt: canDispatch ? (orderId) => onReattempt(orderId) : undefined,
    onMarkCollected: canDispatch ? (order) => onMarkCollected(order) : undefined,
    // Trash list is read-only for status — no inline dropdown there.
    onStatusUpdate: trashView === 'only' || !canDispatch ? undefined : onStatusUpdate,
    onTrack: (order) => onSetTrackingOrder(order),
    currency: merchantBrand.currency,
    trashView,
  }), [driverOrderCounts, orderDistanceEta, availableDrivers, loadAvailableDrivers, onSetAssignOrder, onReattempt, onMarkCollected, onStatusUpdate, onSetTrackingOrder, merchantBrand.currency, trashView, canDispatch]);

  // Single empty-state message shared by the table (noRowsMessage) and the
  // card grid so both surfaces read identically — "try adjusting your filters"
  // when a filter/search is narrowing the set, plain "no orders yet" otherwise.
  const emptyMessage = ordersError
    ? "Orders couldn't be loaded. Use Try again above."
    : activeFilterCount > 0 || cardSearch.trim()
      ? 'No orders found. Try adjusting your filters.'
      : 'No orders yet.';

  return (
    <>
      {selectedOrders.length > 0 && (trashView === 'only' ? canArchive : canDispatch || canArchive) && <BulkActionsBar
        count={selectedOrders.length}
        trashView={trashView === 'only'}
        onStatusChange={canDispatch ? onBulkStatus : undefined}
        onAssign={canDispatch ? () => selectedOrders.length === 1 && onSetAssignOrder(selectedOrders[0]) : undefined}
        onCancel={canDispatch ? () => selectedOrders.length === 1 && onSetCancelOrder(selectedOrders[0]) : undefined}
        onFail={canDispatch ? () => selectedOrders.length === 1 && onSetFailOrder(selectedOrders[0]) : undefined}
        archivableCount={selectedOrders.filter(o => canArchiveOrder(o.status)).length}
        // Only the eligible rows are sent on. A mixed selection used to post
        // every id and 409 on the first live order, failing the whole batch.
        onDelete={!canArchive ? undefined : () => {
          if (trashView === 'only') return;
          const archivable = selectedOrders.filter(o => canArchiveOrder(o.status)).map(o => o.id);
          if (archivable.length > 0) onRequestBulkMoveToTrash(archivable);
        }}
        onRestore={canArchive ? () => onRestoreFromTrash(selectedOrders.map(o => o.id)) : undefined}
        onClearSelection={() => { setSelectedOrders([]); gridApi?.deselectAll(); }}
      />}
      <DataTable<DummyOrder> rows={filteredOrders} columns={columns} rowIdField="id" density="comfortable" compactActions pagination paginationPageSize={10} paginationPageSizeOptions={[10, 25, 50, 100]}
        rowSelection="multiple" selectedRowIds={selectedOrderIdList} onSelectionChanged={setSelectedOrders} onGridReady={setGridApi}
        loading={ordersLoading}
        onSearchChange={setCardSearch}
        csvFileName="orders-export" searchPlaceholder="Search…" showColumnToggle noRowsMessage={emptyMessage}
        filterPanel={showFilters ? <AdvancedFilters filters={filters} statusCounts={statusCounts} facetCounts={facetCounts} drivers={availableDrivers} onChange={setFilters} /> : undefined}
        toolbarStart={
          trashView === 'only' ? (
            <div className="inline-flex items-center gap-2">
              <span className="text-[14px] font-semibold text-gray-900">Archived</span>
              <button
                type="button"
                onClick={onBackToActive}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to active
              </button>
            </div>
          ) : (
            <FilterButton showFilters={showFilters} onToggle={() => setShowFilters(v => !v)} activeCount={activeFilterCount} />
          )
        }
        kebabItems={[{
          // Own exporter (merchant timezone, status labels, tracking link,
          // blank unknowns) instead of the generic table export.
          label: 'Export',
          icon: <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a2 2 0 002 2h14a2 2 0 002-2v-3" /></svg>,
          onClick: () => downloadOrdersCsv(cardSearch.trim() ? cardFilteredOrders : filteredOrders, orderDistanceEta),
        }, {
          label: trashView === 'only' ? 'Back to active' : 'Archived',
          count: trashedOrderCount,
          icon: <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" /></svg>,
          onClick: () => { setSelectedOrders([]); gridApi?.deselectAll(); onNavigateTrashToggle(); },
        }]}
        toolbarCenter={
          <>
            <DateRangePicker
              dateFrom={filters.dateFrom}
              dateTo={filters.dateTo}
              onApply={(from, to) => setFilters(prev => ({ ...prev, dateFrom: from, dateTo: to }))}
            />
            {showFilters && <ClearAllButton count={activeFilterCount} onClear={() => {
              setFilters(EMPTY_FILTERS);
              try { window.localStorage.removeItem(ORDERS_FILTERS_STORAGE_KEY); } catch { /* ignore */ }
            }} />}
          </>
        }
        bodyReplacement={viewMode === 'cards' ? (
          <OrderCardGrid
            orders={cardFilteredOrders}
            emptyMessage={emptyMessage}
            orderDistanceEta={orderDistanceEta}
            dummyDrivers={availableDrivers}
            onOpenDetail={onOpenDetail}
            onEditOrder={canEdit ? onOpenDetailForEdit : undefined}
            onAssignDriver={canDispatch ? onSetAssignOrder : undefined}
            onMarkCollected={canDispatch ? onMarkCollected : undefined}
            onStatusUpdate={trashView === 'only' || !canDispatch ? undefined : onStatusUpdate}
            onReattempt={canDispatch ? (orderId) => onReattempt(orderId) : undefined}
            onCancelOrder={canDispatch ? onSetCancelOrder : undefined}
            onPrintLabel={canPrintLabel ? (order) => { if (printingLabelOrderId !== order.id) onPrintLabel(order); } : undefined}
            onPrintInvoice={(order) => { onPrintInvoice(order); }}
            onDeleteOrder={canArchive ? onRequestMoveToTrash : undefined}
            printingLabelOrderId={printingLabelOrderId}
            currency={merchantBrand.currency}
            selectedIds={selectedOrderIds}
            onToggleSelect={toggleOrderSelection}
          />
        ) : undefined}
        actions={trashView === 'only' ? (!canArchive ? [] : [
          // Archived orders can only be restored — permanent deletion is
          // intentionally not offered anywhere in the merchant orders module.
          { label: 'Restore', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>, onClick: (row) => onRestoreFromTrash([row.id]) },
        ]) : [
          { label: 'View', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>, onClick: onOpenDetail },
          { label: 'Edit', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zM19.5 7.125L16.862 4.487" /></svg>, onClick: onOpenDetailForEdit, hidden: (row) => !canEdit || !canEditOrderContent(row.status) },
          // Publish — draft-only: flips the draft live (backend runs the
          // dispatch/charge/notify effects). Hidden for every non-draft row.
          { label: 'Publish', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" /></svg>, variant: 'success', onClick: (row) => onPublishDraft(row), hidden: (row) => !canEdit || row.status !== 'draft' },
          { label: 'Print label', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" /></svg>, onClick: (row) => { if (printingLabelOrderId !== row.id) onPrintLabel(row); }, hidden: (row) => !canPrintLabel || row.status === 'cancelled' || row.status === 'draft' },
          { label: 'Print invoice', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>, onClick: (row) => { onPrintInvoice(row); } },
          // Driver assignment — a SINGLE action slot covering both assign
          // and reassign (the merchant can swap a driver who's gone offline
          // without leaving the Orders page). These were previously two
          // separate, mutually-exclusive entries, which meant the person
          // icon landed in a different column for assigned vs unassigned
          // orders — the source of the uneven action-column spacing. The
          // icon and handler are identical for both cases, so one slot keeps
          // every row's icons column-aligned.
          // Store pickups have no courier — the row shows "Mark collected"
          // in the Driver column instead, so hide driver assignment here.
          { label: 'Assign / reassign driver', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /><path strokeLinecap="round" strokeLinejoin="round" d="M19 12l3-3-3-3" /></svg>, onClick: (row) => onSetAssignOrder(row), hidden: (row) => !canDispatch || row.status === 'delivered' || row.status === 'cancelled' || row.status === 'draft' || isStorePickupOrder(row) },
          // Store-pickup stage advance — two precise entries so the label
          // always matches what the tap does (Preparing → Ready for pickup →
          // Picked up). onMarkCollected resolves the next status off the row.
          { label: 'Mark ready for pickup', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>, variant: 'success', onClick: (row) => onMarkCollected(row), hidden: (row) => !canDispatch || !(isStorePickupOrder(row) && (row.status === 'pending' || row.status === 'assigned')) },
          { label: 'Mark picked up', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>, variant: 'success', onClick: (row) => onMarkCollected(row), hidden: (row) => !canDispatch || !(isStorePickupOrder(row) && (row.status === 'picked_up' || row.status === 'in_transit')) },
          { label: 'Reattempt', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>, onClick: (row) => onReattempt(row.id), hidden: (row) => !canDispatch || row.status !== 'failed' },
          { label: 'Cancel', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>, variant: 'danger', onClick: (row) => onSetCancelOrder(row), hidden: (row) => !canDispatch || row.status === 'delivered' || row.status === 'cancelled' || row.status === 'draft' },
          // Hidden on live orders — the API refuses to archive anything that
          // isn't finished or a draft, so the button could only ever produce a
          // 409. The merchant cancels first, then archives.
          { label: 'Archive', icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" /></svg>, onClick: (row) => onRequestMoveToTrash(row), hidden: (row) => !canArchive || !canArchiveOrder(row.status) },
        ]}
      />
    </>
  );
};
