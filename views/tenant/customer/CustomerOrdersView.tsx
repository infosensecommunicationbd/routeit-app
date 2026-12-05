import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { type CustomerOrder, type CustomerDeliveryType } from './orderData';
import CustomerCreateOrderModal, { type CustomerOrderDraft } from './dialogs/CustomerCreateOrderModal';
import {
  archiveCustomerOrder,
  bulkArchiveCustomerOrders,
  bulkRestoreArchivedCustomerOrders,
  cancelCustomerOrder,
  createCustomerOrder,
  normalizeOrderNumber,
  restoreArchivedCustomerOrder,
  type CustomerCancelReasonCode,
} from '../../../services/orders';
import { CancelOrderModal } from './orderDetails/dialogs/CancelOrderModal';
import type { QuickFilterKey } from './orders/types';
import { draftToCreatePayload, placedOrderMessage } from './orders/helpers';
import { useCustomerOrders } from './orders/useCustomerOrders';
import { useDraftEditing } from './orders/useDraftEditing';
import { useOrderFilters } from './orders/useOrderFilters';
import { DELIVERY_TYPE_LABELS } from './orders/constants';
import { useMerchantBrand } from '../../../services/merchantBrand';
import { pluralize } from '../../../utils/pluralize';
import { StatsCards } from './orders/components/StatsCards';
import { QuickFilterBar } from './orders/components/QuickFilterBar';
import { FilterPanel } from './orders/components/FilterPanel';
import { OrdersDataTable } from './orders/components/OrdersDataTable';
import { OrdersCardsView } from './orders/components/OrdersCardsView';
import { Toast } from './orders/components/Toast';
import { AddOrderButton } from './orders/components/AddOrderButton';
import { useOrdersToolbar } from './orders/components/OrdersToolbar';
import { ViewModeToggle } from '../../../components/common/ViewModeToggle';
import EmptyState from '../../../components/common/EmptyState';
import ConfirmDialog from '../../../components/common/ConfirmDialog';

const CustomerOrdersView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const filterFromUrl = (searchParams.get('filter') || 'all') as QuickFilterKey;
  const validFilter: QuickFilterKey = ['all', 'active', 'delivered', 'failed', 'drafts'].includes(filterFromUrl)
    ? filterFromUrl
    : 'all';

  // Trash view is driven by the URL — `/customer/dashboard/orders/trash`
  // flips this to 'only'. Mirrors the merchant pattern. Sidebar's
  // prefix-match keeps "My orders" highlighted in both views.
  const trashView: 'active' | 'only' = location.pathname.endsWith('/trash') ? 'only' : 'active';

  const {
    orders,
    ordersLoading,
    ordersError,
    trashedCount,
    refresh,
  } = useCustomerOrders({ archived: trashView });

  // Warm the merchant-brand cache (currency + timezone) so the orders table
  // and cards format money in the tenant currency via getCachedMerchantBrand().
  // Resolving it re-renders this view, which re-renders the money cells.
  useMerchantBrand();

  const [showCreateModal, setShowCreateModal] = useState(false);
  // "Reorder" on an order's page lands here with that order named in the
  // URL; the wizard then opens filled in from it instead of blank.
  const [reorderFrom, setReorderFrom] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  // The wide orders table scrolls sideways, so on a phone only the order number
  // and row actions were in view — status, total and date sat off-screen. The
  // card view stacks all of them in one column, so a phone starts there (the
  // toggle still switches back).
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(max-width: 639px)').matches ? 'cards' : 'table',
  );
  const [cardSearch, setCardSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilterKey>(validFilter);
  const [showFilters, setShowFilters] = useState(false);

  const filters = useOrderFilters({ orders, quickFilter, cardSearch });

  // Delivery-type filter options derived from the orders actually present
  // (rather than a hardcoded list) so merchant-specific delivery types and
  // their labels surface. Falls back to a humanised key when a type has no
  // canonical label in DELIVERY_TYPE_LABELS.
  const deliveryTypeOptions = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => { if (o.deliveryType) set.add(o.deliveryType); });
    return Array.from(set).sort().map((k) => ({
      value: k,
      label: DELIVERY_TYPE_LABELS[k as CustomerDeliveryType]
        ?? (k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, ' ')),
    }));
  }, [orders]);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // Saved drafts: reopening one in the wizard, saving over it, placing it.
  const {
    editingDraft,
    openDraftEditor,
    closeDraftEditor,
    placeDraftTarget,
    requestPlaceDraft,
    cancelPlaceDraft,
    confirmPlaceDraft,
    saveEditedDraft,
    placeEditedDraft,
  } = useDraftEditing({ refresh, showToast, setSubmitting: setIsSubmittingOrder });

  // Row click → push onto the customer order detail route. The detail
  // page hosts every customer-side action (tip, refund, cancel, review).
  const openOrderDetails = useCallback((order: CustomerOrder) => {
    // A draft has no detail / tracking page: it opens in the order wizard to
    // be finished (the same as its Continue editing action). An archived
    // draft stays put until it is restored.
    if (order.status === 'draft') {
      if (trashView === 'active') openDraftEditor(order);
      return;
    }
    navigate(`/customer/dashboard/orders/${encodeURIComponent(order.orderNumber)}`);
  }, [navigate, trashView, openDraftEditor]);
  // Track opens the order detail page (which hosts the live map) with the map
  // auto-expanded via ?track=1. The dedicated tracking page was removed.
  const trackOrderRow = useCallback((order: CustomerOrder) =>
    navigate(`/customer/dashboard/orders/${encodeURIComponent(order.orderNumber)}?track=1`),
    [navigate],
  );
  // Rate opens the order detail page with the review flow auto-launched
  // (mirrors ?track=1). The rating UI lives on the detail page, which already
  // gates it to delivered + not-yet-reviewed.
  const rateOrderRow = useCallback((order: CustomerOrder) =>
    navigate(`/customer/dashboard/orders/${encodeURIComponent(order.orderNumber)}?review=1`),
    [navigate],
  );

  useEffect(() => {
    if (validFilter !== quickFilter) setQuickFilter(validFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validFilter]);

  useEffect(() => {
    if (searchParams.get('action') === 'create') {
      const source = searchParams.get('source')?.trim();
      if (source) setReorderFrom(source);
      setShowCreateModal(true);
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      next.delete('source');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateQuickFilter = (key: QuickFilterKey) => {
    setQuickFilter(key);
    const next = new URLSearchParams(searchParams);
    if (key === 'all') next.delete('filter');
    else next.set('filter', key);
    setSearchParams(next, { replace: true });
  };

  const handleCreateOrder = async (draft: CustomerOrderDraft) => {
    setIsSubmittingOrder(true);
    try {
      const { order } = await createCustomerOrder(draftToCreatePayload(draft));
      const orderNumber = normalizeOrderNumber(order.order_number);

      // Re-pull from the server so the new row reflects whatever the
      // backend assigned (order_number, status, dispatch decision).
      refresh();

      showToast(placedOrderMessage(draft, orderNumber));

      // Surface the backend-assigned number to the wizard's success
      // overlay so the customer sees it the moment the order is placed.
      return { orderNumber };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to place order.', 'error');
      // Re-throw so the wizard's catch resets to the editable Review step
      // instead of falling through to the false "Sent to merchant" overlay.
      throw err;
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // Save the wizard's current state as a NEW draft order. Posts with
  // is_draft=true so the backend persists status='draft' and skips dispatch /
  // charge / notify; the customer reopens it later from the Drafts tab
  // (Continue editing). Throws on failure so the wizard stays open for a
  // retry. Saving a draft that is already open goes through `saveEditedDraft`
  // instead, which saves over it.
  const handleSaveDraft = async (draft: CustomerOrderDraft) => {
    setIsSubmittingOrder(true);
    try {
      await createCustomerOrder({ ...draftToCreatePayload(draft), is_draft: true });
      refresh();
      showToast('Draft saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save draft.', 'error');
      throw err;
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  /* ----- Customer-side trash handlers ----- */

  const moveToTrash = useCallback(async (order: CustomerOrder) => {
    try {
      await archiveCustomerOrder(order.orderNumber);
      showToast(`${order.orderNumber} archived`);
      refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not archive order.', 'error');
    }
  }, [refresh, showToast]);

  const restoreFromTrash = useCallback(async (order: CustomerOrder) => {
    try {
      await restoreArchivedCustomerOrder(order.orderNumber);
      showToast(`${order.orderNumber} restored`);
      refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to restore order.', 'error');
    }
  }, [refresh, showToast]);

  // Archive confirmation — both entry points (row action, bulk bar) park the
  // target here and only call the archive API once the user confirms.
  const [archiveTarget, setArchiveTarget] = useState<CustomerOrder | null>(null);
  const [bulkArchiveTarget, setBulkArchiveTarget] = useState<CustomerOrder[] | null>(null);

  // Same target-state pattern for restoring archived orders: each control
  // parks its target here and the mutation fires only on confirm. (Placing a
  // draft follows it too — its target lives in `useDraftEditing`.)
  const [restoreTarget, setRestoreTarget] = useState<CustomerOrder | null>(null);
  const [bulkRestoreTarget, setBulkRestoreTarget] = useState<CustomerOrder[] | null>(null);

  /* ----- Cancel-before-pickup (list) ----- */
  // A pending / assigned order can be cancelled straight from the list without
  // opening the detail page — mirrors the merchant list and the detail page's
  // own Cancel action. The shared CancelOrderModal collects a reason.
  const [cancelTarget, setCancelTarget] = useState<CustomerOrder | null>(null);
  const [cancelReasonCode, setCancelReasonCode] = useState<CustomerCancelReasonCode | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  const openCancel = useCallback((order: CustomerOrder) => {
    setCancelTarget(order);
    setCancelReasonCode(null);
    setCancelReason('');
  }, []);
  const closeCancel = useCallback(() => {
    if (cancelSubmitting) return;
    setCancelTarget(null);
  }, [cancelSubmitting]);
  const confirmCancel = useCallback(async () => {
    if (!cancelTarget) return;
    setCancelSubmitting(true);
    try {
      await cancelCustomerOrder(cancelTarget.orderNumber, {
        reasonCode: cancelReasonCode ?? undefined,
        reason: cancelReason.trim() || undefined,
      });
      showToast(`${cancelTarget.orderNumber} cancelled`);
      setCancelTarget(null);
      refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to cancel order.', 'error');
    } finally {
      setCancelSubmitting(false);
    }
  }, [cancelTarget, cancelReasonCode, cancelReason, refresh, showToast]);

  const bulkMoveToTrash = useCallback(async (rows: CustomerOrder[]) => {
    if (rows.length === 0) return;
    try {
      const result = await bulkArchiveCustomerOrders(rows.map((o) => o.id));
      showToast(`Archived ${pluralize(result.archived, 'order')}`);
      refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to archive orders.', 'error');
    }
  }, [refresh, showToast]);

  const bulkRestoreFromTrash = useCallback(async (rows: CustomerOrder[]) => {
    if (rows.length === 0) return;
    try {
      const result = await bulkRestoreArchivedCustomerOrders(rows.map((o) => o.id));
      showToast(`Restored ${pluralize(result.restored, 'order')}`);
      refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to restore orders.', 'error');
    }
  }, [refresh, showToast]);

  const { toolbarStart, toolbarCenter } = useOrdersToolbar({
    showFilters,
    setShowFilters,
    activeFilterCount: filters.activeFilterCount,
    clearAllFilters: filters.clearAllFilters,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    applyDateRange: (from, to) => { filters.setDateFrom(from); filters.setDateTo(to); },
  });

  const filterPanel = showFilters ? (
    <FilterPanel
      statusFilter={filters.statusFilter} setStatusFilter={filters.setStatusFilter}
      deliveryTypeFilter={filters.deliveryTypeFilter} setDeliveryTypeFilter={filters.setDeliveryTypeFilter}
      paymentFilter={filters.paymentFilter} setPaymentFilter={filters.setPaymentFilter}
      priorityFilter={filters.priorityFilter} setPriorityFilter={filters.setPriorityFilter}
      driverFilter={filters.driverFilter} setDriverFilter={filters.setDriverFilter}
      addressFilter={filters.addressFilter} setAddressFilter={filters.setAddressFilter}
      dateFrom={filters.dateFrom} setDateFrom={filters.setDateFrom}
      dateTo={filters.dateTo} setDateTo={filters.setDateTo}
      statusCounts={filters.statusCounts}
      facetCounts={filters.facetCounts}
      deliveryTypeOptions={deliveryTypeOptions}
      driverOptions={filters.driverOptions}
      addressOptions={filters.addressOptions}
    />
  ) : null;

  // Kebab item — surface the "Archived" entry on the active view and
  // "Back to active" on the archived view. Mirrors the merchant
  // OrdersTable kebab behaviour exactly so the customer surface
  // reads identically.
  const kebabItems = useMemo(() => [{
    label: trashView === 'only' ? 'Back to active' : 'Archived',
    count: trashedCount,
    icon: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" />
      </svg>
    ),
    onClick: () => {
      navigate(trashView === 'only' ? '/customer/dashboard/orders' : '/customer/dashboard/orders/trash');
    },
  }], [trashView, trashedCount, navigate]);

  // Trash-mode toolbar replacement — when in `/orders/trash` the
  // toolbar's left slot shows the "Trash" label + a Back-to-active
  // button instead of the Filters chip.
  const toolbarStartForTable = trashView === 'only' ? (
    <div className="inline-flex items-center gap-2">
      <span className="text-[14px] font-semibold text-gray-900">Archived</span>
      <button
        type="button"
        onClick={() => navigate('/customer/dashboard/orders')}
        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
      >
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Back to active
      </button>
    </div>
  ) : toolbarStart;

  // Failed initial load with no orders to show — render a real error +
  // retry instead of silently falling through to an empty/fabricated list.
  // (In dev the hook seeds mock rows, so this only fires in production.)
  if (ordersError && orders.length === 0) {
    return (
      <div className="dashboard-page min-h-screen">
        <div className="mt-3 rounded-2xl border border-gray-100 bg-white p-12 shadow-sm">
          <EmptyState message="Couldn't load your orders" hint={ordersError} />
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
            >
              Try again
            </button>
          </div>
        </div>
        {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />}
      </div>
    );
  }

  return (
    // Same outer chrome as the merchant OrdersView so this page sits on
    // the dashboard background and stretches to the viewport height.
    <div className="dashboard-page min-h-screen">
      {/* Stats cards row — customer-only quick-glance summary. Hidden
          on the trash view to match the merchant pattern (where trash
          is a focused sub-view, not the main dashboard). */}
      {trashView !== 'only' && (
        <StatsCards headerStats={filters.headerStats} />
      )}

      {/* Outer toolbar — mirrors the merchant OrdersToolbar layout:
          Add order button on the left, a vertical divider, the
          segmented quick-filter pills, then the view-mode toggle
          flush against the right edge. Hidden in trash view; the
          DataTable's toolbar replaces it there. */}
      {trashView !== 'only' && (
        <div className="mb-3 mt-3 flex items-center gap-3 flex-wrap">
          <AddOrderButton onClick={() => { setReorderFrom(null); setShowCreateModal(true); }} />
          <div className="hidden lg:block w-px h-7 bg-gray-200" />
          <QuickFilterBar
            quickFilter={quickFilter}
            quickFilterCounts={filters.quickFilterCounts}
            onChange={updateQuickFilter}
          />
          <div className="ml-auto flex items-center gap-2">
            <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
          </div>
        </div>
      )}
      {viewMode === 'table' && (
        <OrdersDataTable
          visible={trashView === 'only' ? orders : filters.visible}
          loading={ordersLoading}
          trashView={trashView}
          toolbarStart={toolbarStartForTable}
          toolbarCenter={toolbarCenter}
          kebabItems={kebabItems}
          filterPanel={trashView === 'only' ? null : filterPanel}
          onSelect={openOrderDetails}
          onTrack={trackOrderRow}
          onRate={rateOrderRow}
          onEditDraft={openDraftEditor}
          onPlaceDraft={requestPlaceDraft}
          onCancel={openCancel}
          onMoveToTrash={setArchiveTarget}
          onRestore={setRestoreTarget}
          onBulkMoveToTrash={(rows) => { if (rows.length > 0) setBulkArchiveTarget(rows); }}
          onBulkRestore={(rows) => { if (rows.length > 0) setBulkRestoreTarget(rows); }}
        />
      )}

      {viewMode === 'cards' && (
        <OrdersCardsView
          toolbarStart={toolbarStart}
          toolbarCenter={toolbarCenter}
          filterPanel={filterPanel}
          cardSearch={cardSearch}
          setCardSearch={setCardSearch}
          ordersLoading={ordersLoading}
          ordersTotal={orders.length}
          cardFilteredOrders={trashView === 'only' ? orders : filters.cardFilteredOrders}
          trashView={trashView}
          kebabItems={kebabItems}
          onSelect={openOrderDetails}
          onTrack={trackOrderRow}
          onRate={rateOrderRow}
          onEditDraft={openDraftEditor}
          onPlaceDraft={requestPlaceDraft}
          onCancel={openCancel}
          onBulkMoveToTrash={(rows) => { if (rows.length > 0) setBulkArchiveTarget(rows); }}
          onBulkRestore={(rows) => { if (rows.length > 0) setBulkRestoreTarget(rows); }}
        />
      )}

      {/* One wizard for both a new order and a saved draft. Opened on a draft
          it loads that draft and its Save draft / final action go to the
          draft-editing handlers, which save over it — never a second draft.
          The key remounts it between the two so no state carries across. */}
      {(showCreateModal || editingDraft) && (
        <CustomerCreateOrderModal
          key={editingDraft ? `draft-${editingDraft.draftKey}` : reorderFrom ? `reorder-${reorderFrom}` : 'new'}
          show
          isSubmitting={isSubmittingOrder}
          recentDestinations={filters.recentDestinations}
          onDismissRecentDestination={filters.dismissRecentDestination}
          onClearRecentDestinations={filters.clearRecentDestinations}
          onClose={() => {
            setShowCreateModal(false);
            setReorderFrom(null);
            closeDraftEditor();
          }}
          editDraft={editingDraft}
          reorderFrom={editingDraft ? null : reorderFrom}
          onSubmit={editingDraft ? placeEditedDraft : handleCreateOrder}
          onSaveDraft={editingDraft ? saveEditedDraft : handleSaveDraft}
        />
      )}

      {cancelTarget && (
        <CancelOrderModal
          reasonCode={cancelReasonCode}
          reason={cancelReason}
          submitting={cancelSubmitting}
          onReasonCodeChange={setCancelReasonCode}
          onReasonChange={setCancelReason}
          onConfirm={confirmCancel}
          onClose={closeCancel}
        />
      )}

      <ConfirmDialog
        open={!!archiveTarget}
        title="Archive this order?"
        message={`Archive order ${archiveTarget?.orderNumber ?? ''}? You can restore it from Archived at any time.`}
        confirmLabel="Archive"
        variant="primary"
        onConfirm={() => {
          if (archiveTarget) void moveToTrash(archiveTarget);
          setArchiveTarget(null);
        }}
        onCancel={() => setArchiveTarget(null)}
      />

      <ConfirmDialog
        open={!!bulkArchiveTarget}
        title="Archive selected orders?"
        message={`Archive ${bulkArchiveTarget?.length ?? 0} order${(bulkArchiveTarget?.length ?? 0) === 1 ? '' : 's'}? You can restore them from Archived at any time.`}
        confirmLabel="Archive"
        variant="primary"
        onConfirm={() => {
          if (bulkArchiveTarget) void bulkMoveToTrash(bulkArchiveTarget);
          setBulkArchiveTarget(null);
        }}
        onCancel={() => setBulkArchiveTarget(null)}
      />

      <ConfirmDialog
        open={!!placeDraftTarget}
        title="Place this order?"
        message={`Your draft ${placeDraftTarget?.orderNumber ?? ''} becomes a live order — it will be scheduled, charged, and dispatched.`}
        confirmLabel="Place order"
        variant="primary"
        onConfirm={() => { void confirmPlaceDraft(); }}
        onCancel={cancelPlaceDraft}
      />

      <ConfirmDialog
        open={!!restoreTarget}
        title="Restore this order?"
        message={`Restore order ${restoreTarget?.orderNumber ?? ''}? It moves back to your active orders.`}
        confirmLabel="Restore"
        variant="primary"
        onConfirm={() => {
          if (restoreTarget) void restoreFromTrash(restoreTarget);
          setRestoreTarget(null);
        }}
        onCancel={() => setRestoreTarget(null)}
      />

      <ConfirmDialog
        open={!!bulkRestoreTarget}
        title="Restore selected orders?"
        message={`Restore ${bulkRestoreTarget?.length ?? 0} order${(bulkRestoreTarget?.length ?? 0) === 1 ? '' : 's'}? They move back to your active orders.`}
        confirmLabel="Restore"
        variant="primary"
        onConfirm={() => {
          if (bulkRestoreTarget) void bulkRestoreFromTrash(bulkRestoreTarget);
          setBulkRestoreTarget(null);
        }}
        onCancel={() => setBulkRestoreTarget(null)}
      />

      {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />}
    </div>
  );
};

export default CustomerOrdersView;
