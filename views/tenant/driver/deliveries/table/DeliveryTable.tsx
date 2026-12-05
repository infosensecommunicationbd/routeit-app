import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslator } from '../../../../../services/i18n';
import DataTable, { type DataTableApi } from '../../../../../components/common/DataTable';
import {
  fetchDriverOrders,
  updateDriverOrderStatus,
  cancelDriverOrder,
  type DriverOrder,
  type DriverOrderStatus,
  type DriverOrderStatusExtras,
} from '../../../../../services/driverApp';
import DriverFailDeliveryModal from '../DriverFailDeliveryModal';
import { driverFailReasonLabel, type DriverFailReasonKey } from '../failReasons';
import { FilterButton, ClearAllButton } from '../../../../../components/common/FilterDropdown';
import DeliveryTableFilters, {
  type DeliveryTableFilterState,
  EMPTY_DELIVERY_TABLE_FILTERS,
  countActiveDeliveryTableFilters,
} from './DeliveryTableFilters';
import DeliveryBulkActionsBar from './DeliveryBulkActionsBar';
import { getDeliveryColumns, getDeliveryActions } from './DeliveryColumns';
import { toDelivery, driverOrderToPanelOrder, formatTime, openInMaps } from '../pane/helpers';
import { FALLBACK_DRIVER } from '../pane/constants';
import type { Delivery } from '../../../../../data/mockDashboardData';
import DriverDeliveryDetailPanel from '../components/DriverDeliveryDetailPanel';
import ProofOfDeliveryModal from '../ProofOfDeliveryModal';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';

interface DeliveryTableProps {
  selectedStatus: 'all' | 'active' | string;
  dateStart: string;
  dateEnd: string;
  onReportIssue: (order: DriverOrder) => void;
  onCancel: (order: DriverOrder) => void;
}

const DeliveryTable: React.FC<DeliveryTableProps> = ({
  selectedStatus,
  dateStart,
  dateEnd,
  onReportIssue,
  onCancel,
}) => {
  const { t, locale } = useTranslator();
  const [orders, setOrders] = useState<DriverOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedOrders, setSelectedOrders] = useState<DriverOrder[]>([]);
  const [gridApi, setGridApi] = useState<DataTableApi | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<DeliveryTableFilterState>(EMPTY_DELIVERY_TABLE_FILTERS);

  // Detail modal state
  const [detailOrder, setDetailOrder] = useState<DriverOrder | null>(null);
  // Proof-of-delivery modal (for completing a delivery from the table view).
  const [podOrder, setPodOrder] = useState<DriverOrder | null>(null);
  // Transient action notice (no global toast in the driver app).
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  // Destructive action awaiting the driver's confirmation - bulk cancel and
  // the detail panel's "Mark failed" pause: bulk cancel on the shared
  // ConfirmDialog, "Mark failed" on the reason dialog, so a stray click can't
  // cancel orders or set a terminal status.
  const [failReasonKey, setFailReasonKey] = useState<DriverFailReasonKey | null>(null);
  const [failNotes, setFailNotes] = useState('');
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'mark-failed'; delivery: Delivery }
    | { kind: 'bulk-cancel'; count: number }
    | null
  >(null);
  useEffect(() => {
    if (!actionNotice) return;
    const t = setTimeout(() => setActionNotice(null), 4000);
    return () => clearTimeout(t);
  }, [actionNotice]);

  const loadOrders = useCallback(async () => {
    try {
      // Live runs only — same scope as the card/map view of this page, so
      // the top status chips (counted off that list) and these rows always
      // agree. Terminal orders (delivered / failed / cancelled) belong to
      // the Order history page, not this working board.
      const data = await fetchDriverOrders('active');
      setOrders(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t('driver.deliveries.loadFailedShort'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
    const iv = setInterval(() => void loadOrders(), 20_000);
    return () => clearInterval(iv);
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    let r = orders;

    if (selectedStatus === 'active') {
      r = r.filter((o) => ['assigned', 'picked_up', 'in_transit'].includes(o.status));
    } else if (selectedStatus !== 'all') {
      // Per-status chips (assigned / picked up / on the way) filter directly.
      r = r.filter((o) => o.status === selectedStatus);
    }

    // Date range anchored to created_at
    if (dateStart) {
      const start = new Date(dateStart + 'T00:00:00');
      r = r.filter((o) => !o.created_at || new Date(o.created_at) >= start);
    }
    if (dateEnd) {
      const end = new Date(dateEnd + 'T23:59:59');
      r = r.filter((o) => !o.created_at || new Date(o.created_at) <= end);
    }

    // Filter panel selections
    if (filters.status.length > 0) r = r.filter((o) => filters.status.includes(o.status));
    if (filters.deliveryType.length > 0) r = r.filter((o) => filters.deliveryType.includes(o.delivery_type));
    if (filters.paymentMethod.length > 0) r = r.filter((o) => filters.paymentMethod.includes(o.payment_method));
    // Priority - a missing/null priority is treated as 'normal' so the
    // "Normal" option still captures legacy orders the merchant never tagged.
    if (filters.priority.length > 0) r = r.filter((o) => filters.priority.includes(o.priority ?? 'normal'));
    // Stops - only filter when exactly one option is picked; both (or neither)
    // means "all", same as leaving it untouched.
    if (filters.stops.length === 1) {
      const wantMulti = filters.stops[0] === 'multi';
      r = r.filter((o) => Boolean(o.is_multi_stop) === wantMulti);
    }
    // Minimum fee - matches the "Your take" column's value (driver take from
    // fee_components, falling back to delivery_fee/total on legacy orders) so
    // what the driver filters on is what the column shows.
    if (filters.minFee) {
      const min = Number(filters.minFee);
      r = r.filter((o) => (o.fee_components ? o.fee_components.driver_take_cents / 100 : (o.delivery_fee ?? o.total ?? 0)) >= min);
    }

    return r;
  }, [orders, selectedStatus, dateStart, dateEnd, filters]);

  const activeFilterCount = countActiveDeliveryTableFilters(filters);

  const handleBulkStatusUpdate = useCallback(
    async (newStatus: 'picked_up' | 'in_transit') => {
      // Only valid source states per the backend transition table
      // (assigned→picked_up, picked_up→in_transit). Including any other status
      // would 422 server-side and silently revert with no feedback.
      const validFrom = newStatus === 'picked_up' ? 'assigned' : 'picked_up';
      const targets = selectedOrders.filter((o) => o.status === validFrom);
      if (targets.length === 0) {
        setActionNotice(
          newStatus === 'picked_up'
            ? t('driver.table.selectAssigned')
            : t('driver.table.selectPicked'),
        );
        return;
      }

      // Optimistic update then reconcile failures
      setOrders((prev) =>
        prev.map((o) => (targets.some((t) => t.id === o.id) ? { ...o, status: newStatus } : o)),
      );
      setSelectedOrders([]);
      gridApi?.deselectAll();

      const results = await Promise.allSettled(
        targets.map((o) => updateDriverOrderStatus(o.id, newStatus)),
      );

      const failed = results
        .map((r, i) => (r.status === 'rejected' ? targets[i] : null))
        .filter((o): o is DriverOrder => o !== null);

      if (failed.length > 0) {
        setOrders((prev) =>
          prev.map((o) => {
            const original = failed.find((f) => f.id === o.id);
            return original ?? o;
          }),
        );
        setActionNotice(t(failed.length === 1 ? 'driver.table.updateFailed.one' : 'driver.table.updateFailed.other', { count: failed.length }));
      }
    },
    [selectedOrders, gridApi],
  );

  const handleBulkCancel = useCallback(async () => {
    const cancellable = selectedOrders.filter((o) => o.status === 'assigned');
    if (cancellable.length === 0) return;

    setOrders((prev) => prev.filter((o) => !cancellable.some((c) => c.id === o.id)));
    setSelectedOrders([]);
    gridApi?.deselectAll();

    const results = await Promise.allSettled(
      cancellable.map((o) => cancelDriverOrder(o.id, {})),
    );

    if (results.some((r) => r.status === 'rejected')) {
      void loadOrders();
    }
  }, [selectedOrders, gridApi, loadOrders]);

  // Status change handler for the detail modal
  const performDetailStatusChange = useCallback(async (
    delivery: Delivery,
    newStatus: Delivery['status'],
    extras?: DriverOrderStatusExtras,
  ) => {
    if (!detailOrder) return;
    // Delivered runs the proof-of-delivery flow (camera + optional OTP), same as
    // split view — open the POD modal instead of a silent no-op. Close the detail
    // modal so the POD modal is the only thing on screen.
    if (newStatus === 'delivered') {
      setPodOrder(detailOrder);
      setDetailOrder(null);
      return;
    }
    // Assigned is not a valid transition target from the app side.
    if (newStatus === 'assigned') return;
    // 'failed' now persists as a real status (no longer remapped to cancelled),
    // so the merchant / customer / public tracker all show "Failed".
    const apiStatus = newStatus as 'picked_up' | 'in_transit' | 'cancelled' | 'failed';
    const updated: DriverOrder = { ...detailOrder, status: apiStatus };
    setDetailOrder(updated);
    setOrders((prev) => prev.map((o) => o.id === detailOrder.id ? updated : o));
    try {
      await updateDriverOrderStatus(detailOrder.id, apiStatus, extras);
    } catch {
      setDetailOrder(detailOrder);
      setOrders((prev) => prev.map((o) => o.id === detailOrder.id ? detailOrder : o));
    }
  }, [detailOrder]);

  // Interception layer for the detail modal: only 'failed' pauses on a
  // confirm (terminal + broadcast to merchant/customer); every other
  // transition runs immediately via performDetailStatusChange, as before.
  const handleDetailStatusChange = useCallback(async (delivery: Delivery, newStatus: Delivery['status']) => {
    if (newStatus === 'failed') {
      setFailReasonKey(null);
      setFailNotes('');
      setPendingAction({ kind: 'mark-failed', delivery });
      return;
    }
    await performDetailStatusChange(delivery, newStatus);
  }, [performDetailStatusChange]);

  // Copy for the shared ConfirmDialog, derived from whichever action is pending.
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    if (pendingAction.kind === 'bulk-cancel') {
      const n = pendingAction.count;
      return {
        title: t(n === 1 ? 'driver.table.cancelTitle.one' : 'driver.table.cancelTitle.other', { count: n }),
        message: n === 1
          ? t('driver.table.cancelBody.one')
          : t('driver.table.cancelBody.other', { count: n }),
        confirmLabel: n === 1 ? t('driver.table.cancelOne') : t('driver.table.cancelMany', { count: n }),
        cancelLabel: n === 1 ? t('driver.reason.keep') : t('driver.table.keepMany'),
      };
    }
    return null;
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    if (action.kind === 'bulk-cancel') {
      setPendingAction(null);
      void handleBulkCancel();
      return;
    }
    if (!failReasonKey) return;
    const extras: DriverOrderStatusExtras = {
      reason: driverFailReasonLabel(failReasonKey),
      notes: failNotes.trim(),
    };
    setPendingAction(null);
    void performDetailStatusChange(action.delivery, 'failed', extras);
  };

  const handleViewDetails = useCallback((order: DriverOrder) => {
    setDetailOrder(order);
  }, []);

  const columns = useMemo(
    // `locale` is a dependency so the headers are rebuilt when the language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    () => getDeliveryColumns({ onViewDetails: handleViewDetails, onReportIssue, onCancel }),
    [handleViewDetails, onReportIssue, onCancel, locale],
  );

  const actions = useMemo(
    () => getDeliveryActions({ onViewDetails: handleViewDetails, onReportIssue, onCancel }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handleViewDetails, onReportIssue, onCancel, locale],
  );

  const noRowsMsg = loadError
    ? t('driver.table.loadError', { error: loadError })
    : activeFilterCount > 0
      ? t('driver.table.noMatch')
      : t('driver.table.noActive');

  // Derived props for the detail modal
  const detailDelivery = detailOrder ? toDelivery(detailOrder, FALLBACK_DRIVER) : null;
  const detailPanelOrder = detailOrder ? driverOrderToPanelOrder(detailOrder, `api-${detailOrder.id}`) : null;

  return (
    <div className="flex flex-col h-full min-h-0 w-full">
      {selectedOrders.length > 0 && (
        <DeliveryBulkActionsBar
          count={selectedOrders.length}
          canPickUp={selectedOrders.some((o) => o.status === 'assigned')}
          canInTransit={selectedOrders.some((o) => o.status === 'picked_up')}
          canCancel={selectedOrders.some((o) => o.status === 'assigned')}
          onMarkPickedUp={() => handleBulkStatusUpdate('picked_up')}
          onMarkInTransit={() => handleBulkStatusUpdate('in_transit')}
          onCancel={() => setPendingAction({
            kind: 'bulk-cancel',
            count: selectedOrders.filter((o) => o.status === 'assigned').length,
          })}
          onClearSelection={() => {
            setSelectedOrders([]);
            gridApi?.deselectAll();
          }}
        />
      )}

      {actionNotice && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-800">
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          <span>{actionNotice}</span>
        </div>
      )}

      <DataTable<DriverOrder>
        rows={filteredOrders}
        columns={columns}
        actions={actions}
        rowIdField="id"
        rowSelection="multiple"
        selectedRowIds={selectedOrders.map((o) => String(o.id))}
        onSelectionChanged={setSelectedOrders}
        onGridReady={setGridApi}
        pagination
        paginationPageSize={25}
        paginationPageSizeOptions={[10, 25, 50, 100]}
        loading={loading && orders.length === 0}
        noRowsMessage={noRowsMsg}
        showColumnToggle
        csvFileName="driver-deliveries-table-v1"
        enableCsvExport
        filterPanel={
          showFilters ? (
            <DeliveryTableFilters filters={filters} orders={orders} onChange={setFilters} />
          ) : undefined
        }
        toolbarStart={
          <FilterButton
            showFilters={showFilters}
            onToggle={() => setShowFilters((v) => !v)}
            activeCount={activeFilterCount}
          />
        }
        toolbarCenter={
          activeFilterCount > 0 && showFilters ? (
            <ClearAllButton
              count={activeFilterCount}
              onClear={() => setFilters(EMPTY_DELIVERY_TABLE_FILTERS)}
            />
          ) : undefined
        }
      />

      {/* Detail modal - opens when the driver taps "View details" on a row */}
      {detailOrder && detailDelivery && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onClick={() => setDetailOrder(null)}
          role="dialog"
          aria-modal="true"
          aria-label={t('driver.table.detailsTitle')}
        >
          <div
            className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal header */}
            <div className="flex items-center justify-between border-b border-gray-100 bg-[#2548AB] px-4 py-3">
              <h2 className="text-[13px] font-semibold text-white">
                Delivery details · #{detailOrder.order_number}
              </h2>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <DriverDeliveryDetailPanel
              delivery={detailDelivery}
              order={detailPanelOrder}
              onClose={() => setDetailOrder(null)}
              onStatusChange={handleDetailStatusChange}
              onReportIssue={(delivery) => {
                setDetailOrder(null);
                onReportIssue(detailOrder);
              }}
              onCancelOrder={(delivery) => {
                setDetailOrder(null);
                onCancel(detailOrder);
              }}
              onNavigateNextStop={() => {
                const target = detailDelivery.status === 'assigned'
                  ? detailDelivery.pickup
                  : detailDelivery.dropoff;
                if (target?.lat != null && target?.lng != null) {
                  openInMaps(target.lat, target.lng);
                }
              }}
              formatTime={formatTime}
            />
          </div>
        </div>
      )}

      {/* Proof-of-delivery modal — completing a delivery from the table view.
          Mirrors split view: the modal owns the camera/OTP + the delivered
          status PATCH, then onCompleted flips the local row. */}
      {podOrder && (
        <ProofOfDeliveryModal
          order={podOrder}
          onClose={() => setPodOrder(null)}
          onCompleted={() => {
            setOrders((prev) => prev.map((o) => (o.id === podOrder.id ? { ...o, status: 'delivered' } : o)));
            setPodOrder(null);
          }}
        />
      )}

      {/* Shared confirm for the destructive actions (bulk cancel, mark failed).
          Renders above the detail modal, so a pending mark-failed keeps the
          detail panel underneath until the driver decides. */}
      <ConfirmDialog
        open={pendingAction?.kind === 'bulk-cancel'}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        confirmLabel={pendingCopy?.confirmLabel}
        cancelLabel={pendingCopy?.cancelLabel}
        variant="danger"
        onConfirm={runPendingAction}
        onCancel={() => setPendingAction(null)}
      />
      {pendingAction?.kind === 'mark-failed' && (
        <DriverFailDeliveryModal
          orderNumber={String(pendingAction.delivery.orderId)}
          reasonKey={failReasonKey}
          notes={failNotes}
          onReasonKeyChange={setFailReasonKey}
          onNotesChange={setFailNotes}
          onClose={() => setPendingAction(null)}
          onConfirm={runPendingAction}
        />
      )}
    </div>
  );
};

export default DeliveryTable;
