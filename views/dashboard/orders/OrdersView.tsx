import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import type { DataTableApi } from '../../../components/common/DataTable';
import type { BatchImport } from '../../../data/mockDashboardData';
import { useOrderRouteEta } from '../../../utils/useOrderRouteEta';

import type { DummyOrder, CSVPreviewRow, FilterState, OrderStatus } from './types';

import { ORDERS_FILTERS_STORAGE_KEY, readSavedOrderFilters } from './main/helpers';
import { useOrdersData } from './main/useOrdersData';
import { useActiveBranch } from '../../../components/common/ActiveBranchProvider';
import { useFilteredOrders } from './main/useFilteredOrders';
import { useOrderActions, type CsvImportRejection } from './main/useOrderActions';
import { OrdersErrorBanners } from './main/components/OrdersErrorBanners';
import { OrdersToolbar } from './main/components/OrdersToolbar';
import { BatchImportTab } from './main/components/BatchImportTab';
import { ImportDraftsBar } from './main/components/ImportDraftsBar';
import { useBulkPublish } from './main/useBulkPublish';
import { BULK_IMPORT_ORIGIN } from './constants';
import { OrdersTable } from './main/components/OrdersTable';
import { OrdersModals } from './main/components/OrdersModals';
import { OrdersToast } from './main/components/OrdersToast';
import { errorToast, type ToastState } from './main/toast';
import { AssignmentRulesModal } from '../drivers/dialogs/AssignmentRulesModal';
import { useDispatchSettings } from '../drivers/hooks/useDispatchSettings';
import { usePlanQuota } from '../../../components/common/usePlanQuota';
import { PlanQuotaChip } from '../../../components/common/PlanQuotaChip';
import { canDo, usePermissionsVersion } from '../layout/permissions';
import { isTerminalStatus } from '../../../services/orderStatus';

const OrdersView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  // Re-render on a permissions refresh so the action controls below follow
  // the member's current role.
  usePermissionsVersion();
  const canCreateOrders = canDo('createOrder');
  const canManageAutoDispatch = canDo('manageAutoDispatch');

  // URL-driven trash view (/dashboard/orders/trash) — see Customers/Drivers
  // for rationale. Sidebar uses prefix-match for active state, so the
  // "Orders" item stays highlighted in both views.
  const trashView: 'active' | 'only' = location.pathname.endsWith('/trash') ? 'only' : 'active';

  // Active branch — filters the order list to that branch's fulfilment
  // (null = all branches).
  const { activeLocationId } = useActiveBranch();

  /* ---- Data ---- */
  const {
    allOrders,
    setAllOrders,
    draftOrders,
    ordersLoading,
    ordersError,
    availableDrivers,
    driversError,
    driversLoading,
    trashedOrderCount,
    setTrashedOrderCount,
    loadOrders,
    loadAvailableDrivers,
  } = useOrdersData(trashView, activeLocationId);

  // Plan's monthly order cap, re-read whenever the order count moves (a
  // create, an import, or the 20s poll picking up storefront orders).
  const { quota: orderQuota } = usePlanQuota('orders_per_month', allOrders.length);

  // Starts empty — there is no batch-history API yet, so we show the genuine
  // empty state and only list imports the merchant performs this session,
  // rather than seeding fabricated demo rows.
  const [batchImports, setBatchImports] = useState<BatchImport[]>([]);

  /* ---- UI state ---- */
  const [activeTab, setActiveTab] = useState<'all' | 'draft' | 'batch'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [filters, setFilters] = useState<FilterState>(() => readSavedOrderFilters());
  const [selectedOrders, setSelectedOrders] = useState<DummyOrder[]>([]);
  const [cardSearch, setCardSearch] = useState('');
  const [detailOrder, setDetailOrder] = useState<DummyOrder | null>(null);
  const [trackingOrder, setTrackingOrder] = useState<DummyOrder | null>(null);
  const [cancelOrder, setCancelOrder] = useState<DummyOrder | null>(null);
  const [assignOrder, setAssignOrder] = useState<DummyOrder | null>(null);
  const [failOrder, setFailOrder] = useState<DummyOrder | null>(null);
  // Archive confirmation — every archive path confirms first. Single
  // (table row / card kebab) holds the order so the ConfirmDialog can name
  // it; bulk holds the selected ids so the dialog can state the count.
  const [trashOrder, setTrashOrder] = useState<DummyOrder | null>(null);
  const [bulkTrashIds, setBulkTrashIds] = useState<string[] | null>(null);
  // Restore confirmation — mirrors the archive pair above: single holds the
  // order so the ConfirmDialog can name it; bulk holds the selected ids so the
  // dialog can state the count.
  const [restoreOrder, setRestoreOrder] = useState<DummyOrder | null>(null);
  const [bulkRestoreIds, setBulkRestoreIds] = useState<string[] | null>(null);
  const [printingLabelOrderId, setPrintingLabelOrderId] = useState<string | null>(null);
  const [gridApi, setGridApi] = useState<DataTableApi | null>(null);
  const [csvPreview, setCsvPreview] = useState<CSVPreviewRow[] | null>(null);
  const [csvRejections, setCsvRejections] = useState<CsvImportRejection[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<ToastState>(null);
  // Tenant-wide auto-dispatch — the toggle + Rules modal moved here from the
  // Deliveries board (this is where operators create/manage orders). Hydrates
  // from and persists to the same dispatch_settings the backend
  // AutoDispatchService reads at order creation.
  const {
    autoDispatch,
    dispatchRules,
    settingsError: dispatchSettingsError,
    dismissSettingsError,
    toggleAutoDispatch,
    saveRules: saveDispatchRules,
  } = useDispatchSettings();
  const [showDispatchRules, setShowDispatchRules] = useState(false);
  // Auto-assign toggle confirmation — flipping tenant-wide dispatch is
  // consequential in both directions, so both get a confirm step.
  const [pendingAutoDispatch, setPendingAutoDispatch] = useState<'on' | 'off' | null>(null);

  /* ---- Effects ---- */
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3000); return () => clearTimeout(t); }, [toast]);

  // Persist filter selection across navigation. Debounced ~500ms so rapid
  // toggling (e.g. clicking through several status pills) doesn't thrash
  // localStorage. Wrapped in try/catch — Safari Private mode + a few
  // enterprise browser lockdowns throw on setItem.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(ORDERS_FILTERS_STORAGE_KEY, JSON.stringify(filters));
      } catch { /* ignore quota / private-mode errors */ }
    }, 500);
    return () => window.clearTimeout(id);
  }, [filters]);

  // Clear the current selection whenever the filter set changes. Selected rows
  // may drop out of the filtered view, which would leave the BulkActionsBar
  // showing a count for rows the operator can no longer see — matches how the
  // view-mode and tab switches reset selection.
  useEffect(() => {
    setSelectedOrders([]);
    gridApi?.deselectAll();
  }, [filters, gridApi]);

  // One-shot toast when we land here from the Add Order wizard — signals the
  // order was accepted by the backend and (potentially) already auto-assigned.
  useEffect(() => {
    const state = (location.state as {
      createdOrderId?: number | string;
      draftSavedOrderId?: number | string;
      publishedOrderId?: number | string;
      assignDriverId?: number | string;
      assignDriverIds?: (number | string)[];
      assignDriverName?: string;
    } | null) ?? {};
    const { createdOrderId, draftSavedOrderId, publishedOrderId, assignDriverId, assignDriverIds, assignDriverName } = state;
    if (createdOrderId) {
      setToast('Order created and routed to dispatch.');
      // Clear history state so the toast doesn't re-fire on back/forward.
      navigate(location.pathname, { replace: true, state: null });
      return;
    }
    // Saved a draft from the wizard (Save draft / Save draft & leave).
    if (draftSavedOrderId) {
      setToast('Draft saved.');
      navigate(location.pathname, { replace: true, state: null });
      return;
    }
    // Published a draft from the wizard (Publish order).
    if (publishedOrderId) {
      setToast('Draft published and routed to dispatch.');
      navigate(location.pathname, { replace: true, state: null });
      return;
    }
    // Driver "Assign order" handoff — the orders assignment dialog picks a
    // driver for a chosen order, so guide the operator to select an order
    // first, naming the driver they came from.
    if (assignDriverId || (assignDriverIds && assignDriverIds.length > 0)) {
      setToast(
        assignDriverName
          ? `Select an order to assign to ${assignDriverName}.`
          : 'Select an order to assign to the chosen driver.',
      );
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  // Auto-assign is now authoritative on the backend (AutoDispatchService runs
  // inside OrderService::createOrder) — polling above picks up the assignment
  // within 20s of creation, so the old mock simulation block was removed.

  /* ---- Derived data ---- */
  // The Draft tab shows only drafts (fetched separately); every other tab shows
  // the active list. Feed the scoped set into the derived-data hook so filters,
  // search, and counts all reflect the visible tab.
  // The Import tab lists only the drafts the importer created (they carry the
  // import marker), so hand-saved drafts stay in the Draft tab's list.
  const importDrafts = useMemo(
    () => draftOrders.filter((o) => o.rawOrderOrigin === BULK_IMPORT_ORIGIN),
    [draftOrders],
  );
  const scopedOrders = activeTab === 'draft' ? draftOrders : activeTab === 'batch' ? importDrafts : allOrders;
  const { filteredOrders, activeFilterCount, cardFilteredOrders, statusCounts, facetCounts, driverOrderCounts } =
    useFilteredOrders(scopedOrders, filters, cardSearch);

  // Real-time distance + ETA computed against the same routing source the
  // Track / DeliveryMap surfaces use. For an unassigned or pre-pickup order
  // this sums driver → warehouse → customer; once the driver picks up
  // (status=in_transit) it switches to the remaining driver → customer leg
  // only — matching what the merchant sees on the live map.
  // #45/A5: ETA routing runs over the FILTERED set, not the whole
  // history — previously every poll recomputed OSRM routes for orders
  // the merchant had filtered out of view.
  const orderDistanceEta = useOrderRouteEta(filteredOrders, availableDrivers);

  /* ---- Actions ---- */
  const actions = useOrderActions({
    allOrders, setAllOrders, setSelectedOrders, setTrashedOrderCount,
    setDetailOrder, setAssignOrder, setCancelOrder, setFailOrder,
    setToast, setCsvPreview, setCsvRejections, setPrintingLabelOrderId,
    detailOrder, availableDrivers, gridApi, csvPreview, selectedOrders, loadOrders,
  });

  const bulkPublish = useBulkPublish({
    setToast,
    loadOrders,
    onDone: () => { setSelectedOrders([]); gridApi?.deselectAll(); },
  });

  // Inline status pill — a "Cancelled" selection must not skip the mandatory
  // reason capture, so it routes into the existing CancelDialog flow instead
  // of firing updateOrderStatus directly. Every other status keeps the
  // immediate optimistic update.
  const handleInlineStatusUpdate = useCallback((orderId: string, status: OrderStatus) => {
    if (status === 'cancelled') {
      const order = allOrders.find(o => o.id === orderId) ?? draftOrders.find(o => o.id === orderId);
      if (order) { setCancelOrder(order); return; }
    }
    void actions.handleStatusUpdate(orderId, status);
  }, [allOrders, draftOrders, actions]);

  // Restore requests (row action + bulk bar) open a confirm step first —
  // the actual restoreOrdersFromTrash call only fires from the dialog.
  const requestRestoreFromTrash = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    if (ids.length === 1) {
      const order = allOrders.find(o => o.id === ids[0]);
      if (order) { setRestoreOrder(order); return; }
    }
    setBulkRestoreIds(ids);
  }, [allOrders]);

  const onCsvConfirm = useCallback(() => {
    // Returned so the preview can hold its Import button busy until the
    // request settles — a large batch takes a while, and a second click
    // used to fire a duplicate import.
    return actions.handleCsvConfirm((count, status) => {
      // Resolve the batch row this confirm belongs to — the first still
      // "processing" one — instead of a hardcoded index 0, so a second upload
      // started mid-import can't get the completion misattributed to it. Both
      // success and failure flip it out of "processing" so the row never hangs.
      setBatchImports(prev => {
        const idx = prev.findIndex(b => b.status === 'processing');
        const target = idx >= 0 ? idx : 0;
        return prev.map((b, i) => i === target
          ? { ...b, status, orderCount: status === 'completed' ? count : b.orderCount }
          : b);
      });
    });
  }, [actions]);

  const openDetail = useCallback((order: DummyOrder) => {
    navigate(`/dashboard/orders/${order.id}`);
  }, [navigate]);

  const openDetailForEdit = useCallback((order: DummyOrder) => {
    // Editing now opens the full wizard (same UX as Add order).
    navigate(`/dashboard/orders/${order.id}/edit`);
  }, [navigate]);

  // Deeplinks from elsewhere in the app (e.g. the Deliveries panel's "Open
  // order" button) land on /dashboard/orders?focus=<id>. Forward those to the
  // detail route so a single URL shape is canonical.
  //
  // This used to forward straight into the edit wizard, which is the wrong
  // destination now that content edits stop at pickup: Deliveries is mostly
  // showing in-flight orders, so the link dead-ended on the edit gate. The
  // detail page works for every status and offers Edit when it's allowed.
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const focusId = params.get('focus');
    if (!focusId) return;
    navigate(`/dashboard/orders/${focusId}`, { replace: true });
  }, [navigate]);

  const switchViewMode = useCallback((mode: 'table' | 'cards') => {
    setViewMode(mode);
    setSelectedOrders([]);
    gridApi?.deselectAll();
  }, [gridApi]);

  const handleChangeTab = useCallback((tab: 'all' | 'draft' | 'batch') => {
    setActiveTab(tab);
    setSelectedOrders([]);
    gridApi?.deselectAll();
  }, [gridApi]);

  /* ---- Render ---- */
  return (
    <div className="dashboard-page min-h-screen">
      <OrdersErrorBanners
        ordersError={ordersError}
        ordersLoading={ordersLoading}
        onRetryOrders={() => void loadOrders()}
        driversError={driversError}
        driversLoading={driversLoading}
        onRetryDrivers={() => void loadAvailableDrivers()}
      />

      <OrdersToolbar
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        // The badge counts what its label says: orders still in progress in
        // the live list, every archived order in the archive view. Delivered,
        // cancelled and failed orders are finished, not active. (statusCounts
        // is scoped to the visible tab, so it can't drive this badge.)
        statusCountAll={trashView === 'only' ? allOrders.length : allOrders.filter((o) => !isTerminalStatus(o.status)).length}
        allTabLabel={trashView === 'only' ? 'Archived orders' : 'Active orders'}
        hideCounts={!!ordersError && allOrders.length === 0 && draftOrders.length === 0}
        draftCount={draftOrders.length}
        loading={ordersLoading}
        viewMode={viewMode}
        onSwitchViewMode={switchViewMode}
        onAddOrder={canCreateOrders ? () => navigate('/dashboard/orders/create-advanced') : undefined}
        showImportTab={canDo('importOrders')}
        autoDispatch={autoDispatch}
        onAutoDispatchToggle={canManageAutoDispatch ? () => setPendingAutoDispatch(autoDispatch ? 'off' : 'on') : undefined}
        onAutoDispatchRulesClick={canManageAutoDispatch ? () => setShowDispatchRules(true) : undefined}
      />

      {/* Monthly order allowance — rendered only when the plan caps it. */}
      {orderQuota?.limit != null && (
        <div className="mb-3 flex justify-end">
          <PlanQuotaChip quota={orderQuota} noun="orders" period="this month" />
        </div>
      )}

      {dispatchSettingsError && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-700">
          <svg className="mt-px h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          <span>{dispatchSettingsError}</span>
          <button type="button" onClick={dismissSettingsError} className="ml-auto shrink-0 text-red-500 hover:text-red-700" aria-label="Dismiss">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      )}

      {/* Batch Import Tab */}
      {activeTab === 'batch' && (
        <BatchImportTab
          fileInputRef={fileInputRef}
          batchImports={batchImports}
          setBatchImports={setBatchImports}
          csvPreview={csvPreview}
          csvRejections={csvRejections}
          onDismissRejections={() => setCsvRejections([])}
          onCsvCancel={() => {
            setCsvPreview(null);
            setCsvRejections([]);
            // Cancelling the preview must also drop the batch row this upload
            // created — otherwise it hangs on "processing" forever. Mirror the
            // confirm path's findIndex('processing') so a second upload
            // started mid-import isn't the one removed.
            setBatchImports(prev => {
              const idx = prev.findIndex(b => b.status === 'processing');
              return idx >= 0 ? prev.filter((_, i) => i !== idx) : prev;
            });
          }}
          onCsvConfirm={onCsvConfirm}
          parseCSVForPreview={actions.parseCSVForPreview}
          onFileError={(message) => setToast(errorToast(message))}
        />
      )}

      {activeTab === 'batch' && (
        <div className="mt-6">
          <ImportDraftsBar
            drafts={importDrafts}
            selected={selectedOrders}
            publishing={bulkPublish.publishing}
            failures={bulkPublish.failures}
            canPublish={canDo('editOrder')}
            onPublish={(orders) => { void bulkPublish.publish(orders); }}
            onDismissFailures={bulkPublish.clearFailures}
          />
        </div>
      )}

      {/* All Orders — also the imported-drafts list under the Import tab */}
      {(activeTab !== 'batch' || importDrafts.length > 0) && (viewMode === 'table' || viewMode === 'cards') && (
        <OrdersTable
          selectedOrders={selectedOrders}
          setSelectedOrders={setSelectedOrders}
          setGridApi={setGridApi}
          gridApi={gridApi}
          filteredOrders={filteredOrders}
          cardFilteredOrders={cardFilteredOrders}
          ordersLoading={ordersLoading}
          ordersError={ordersError}
          statusCounts={statusCounts}
          facetCounts={facetCounts}
          driverOrderCounts={driverOrderCounts}
          availableDrivers={availableDrivers}
          orderDistanceEta={orderDistanceEta}
          filters={filters}
          setFilters={setFilters}
          showFilters={showFilters}
          setShowFilters={setShowFilters}
          activeFilterCount={activeFilterCount}
          cardSearch={cardSearch}
          setCardSearch={setCardSearch}
          viewMode={viewMode}
          trashView={trashView}
          trashedOrderCount={trashedOrderCount}
          printingLabelOrderId={printingLabelOrderId}
          loadAvailableDrivers={loadAvailableDrivers}
          onOpenDetail={openDetail}
          onOpenDetailForEdit={openDetailForEdit}
          onSetAssignOrder={setAssignOrder}
          onSetCancelOrder={setCancelOrder}
          onSetFailOrder={setFailOrder}
          onSetTrackingOrder={setTrackingOrder}
          onPrintLabel={(o) => { void actions.printLabelForOrder(o); }}
          onPrintInvoice={(o) => { void actions.printInvoiceForOrder(o); }}
          onBulkStatus={actions.handleBulkStatus}
          onRequestBulkMoveToTrash={(ids) => { if (ids.length > 0) setBulkTrashIds(ids); }}
          onRequestMoveToTrash={setTrashOrder}
          onRestoreFromTrash={requestRestoreFromTrash}
          onReattempt={(orderId) => actions.handleStatusUpdate(orderId, 'pending')}
          onMarkCollected={(order) => actions.handleStatusUpdate(
            order.id,
            // Store-pickup stage advance: Preparing (pending) → Ready for
            // pickup (picked_up) → Picked up (delivered).
            order.status === 'pending' || order.status === 'assigned' ? 'picked_up' : 'delivered',
          )}
          onStatusUpdate={handleInlineStatusUpdate}
          onPublishDraft={(order) => { void actions.handlePublishDraft(order.id); }}
          onNavigateTrashToggle={() => navigate(trashView === 'only' ? '/dashboard/orders' : '/dashboard/orders/trash')}
          onBackToActive={() => navigate('/dashboard/orders')}
        />
      )}

      {/* Order detail is now its own full-page route (/dashboard/orders/:id).
          OrdersView no longer renders OrderDetailModal — row clicks navigate. */}

      <OrdersModals
        trackingOrder={trackingOrder}
        setTrackingOrder={setTrackingOrder}
        assignOrder={assignOrder}
        setAssignOrder={setAssignOrder}
        cancelOrder={cancelOrder}
        setCancelOrder={setCancelOrder}
        failOrder={failOrder}
        setFailOrder={setFailOrder}
        availableDrivers={availableDrivers}
        onAssignDriver={actions.handleAssignDriver}
        onConfirmCancel={actions.handleConfirmCancel}
        onConfirmFail={actions.handleFailOrder}
        trashOrder={trashOrder}
        onConfirmMoveToTrash={() => {
          if (trashOrder) actions.moveOrdersToTrash([trashOrder.id]);
          setTrashOrder(null);
        }}
        onCancelMoveToTrash={() => setTrashOrder(null)}
        bulkTrashIds={bulkTrashIds}
        onConfirmBulkMoveToTrash={() => {
          if (bulkTrashIds) actions.moveOrdersToTrash(bulkTrashIds);
          setBulkTrashIds(null);
        }}
        onCancelBulkMoveToTrash={() => setBulkTrashIds(null)}
        restoreOrder={restoreOrder}
        onConfirmRestore={() => {
          if (restoreOrder) void actions.restoreOrdersFromTrash([restoreOrder.id]);
          setRestoreOrder(null);
        }}
        onCancelRestore={() => setRestoreOrder(null)}
        bulkRestoreIds={bulkRestoreIds}
        onConfirmBulkRestore={() => {
          if (bulkRestoreIds) void actions.restoreOrdersFromTrash(bulkRestoreIds);
          setBulkRestoreIds(null);
        }}
        onCancelBulkRestore={() => setBulkRestoreIds(null)}
        pendingAutoDispatch={pendingAutoDispatch}
        onConfirmAutoDispatch={() => {
          setPendingAutoDispatch(null);
          toggleAutoDispatch();
        }}
        onCancelAutoDispatch={() => setPendingAutoDispatch(null)}
      />

      {showDispatchRules && (
        <AssignmentRulesModal
          rules={dispatchRules}
          onSave={saveDispatchRules}
          onClose={() => setShowDispatchRules(false)}
        />
      )}

      <OrdersToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default OrdersView;
