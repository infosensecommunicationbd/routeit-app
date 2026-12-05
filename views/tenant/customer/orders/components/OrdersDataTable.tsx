import React, { useMemo, useState } from 'react';
import DataTable from '../../../../../components/common/DataTable';
import type { CustomerOrder } from '../../orderData';
import { columns, trackColumn } from './OrderColumns';
import { OrdersBulkActionsBar } from './OrdersBulkActionsBar';

/** Statuses a driver is actively fulfilling — archiving is blocked while an
 *  order sits in one of these (mirrors the backend
 *  CustomerOrderController::IN_FLIGHT_STATUSES). */
const IN_FLIGHT_STATUSES = new Set<CustomerOrder['status']>(['assigned', 'picked_up', 'in_transit']);

/** Statuses a customer may still cancel — before a driver has collected the
 *  order (mirrors the detail page's canCancel + the backend cancel guard). */
export const CANCELLABLE_STATUSES = new Set<CustomerOrder['status']>(['pending', 'assigned']);

interface OrdersDataTableProps {
  visible: CustomerOrder[];
  loading: boolean;
  toolbarStart: React.ReactNode;
  toolbarCenter: React.ReactNode;
  filterPanel: React.ReactNode;
  /** Active vs trash view — same flag the parent uses to drive the
   *  outer chrome. Determines which row actions and kebab items show. */
  trashView: 'active' | 'only';
  kebabItems?: Array<{
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    count?: number;
    variant?: 'default' | 'danger';
  }>;
  onSelect: (row: CustomerOrder) => void;
  /** Opens the live tracking map for an in-flight order — same target as
   *  the cards view "Track order" button (detail page with `?track=1`). */
  onTrack: (row: CustomerOrder) => void;
  /** Opens the rate-your-driver flow for a delivered order (detail page
   *  with `?review=1`). */
  onRate: (row: CustomerOrder) => void;
  /** Reopens a saved draft in the order wizard (Continue editing — drafts only). */
  onEditDraft: (row: CustomerOrder) => void;
  /** Publishes a saved draft into a live order (Place order — drafts only). */
  onPlaceDraft: (row: CustomerOrder) => void;
  /** Opens the cancel-order flow for a still-cancellable order (pending /
   *  assigned) straight from the list. */
  onCancel: (row: CustomerOrder) => void;
  /** Per-row trash handlers — mirror the merchant OrdersTable actions
   *  exactly. */
  onMoveToTrash: (row: CustomerOrder) => void;
  onRestore: (row: CustomerOrder) => void;
  /** Bulk equivalents for the selected-rows toolbar buttons. */
  onBulkMoveToTrash: (rows: CustomerOrder[]) => void;
  onBulkRestore: (rows: CustomerOrder[]) => void;
}

export const OrdersDataTable: React.FC<OrdersDataTableProps> = ({
  visible,
  loading,
  toolbarStart,
  toolbarCenter,
  filterPanel,
  trashView,
  kebabItems,
  onSelect,
  onTrack,
  onRate,
  onEditDraft,
  onPlaceDraft,
  onCancel,
  onMoveToTrash,
  onRestore,
  onBulkMoveToTrash,
  onBulkRestore,
}) => {
  const [selected, setSelected] = useState<CustomerOrder[]>([]);
  const isTrash = trashView === 'only';

  // Action set is mode-dependent — active rows can be viewed,
  // tracked, or moved to trash; trashed rows can be viewed or
  // restored. There is no permanent delete: customers may only
  // cancel and archive orders.
  const actions = useMemo(() => (isTrash ? [
    {
      label: 'View',
      icon: (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      ),
      onClick: onSelect,
    },
    {
      label: 'Restore',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
        </svg>
      ),
      onClick: onRestore,
    },
  ] : [
    {
      // Continue editing — reopens a saved draft in the order wizard, where it
      // can be changed, saved again or placed. Drafts only.
      label: 'Continue editing',
      icon: (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      ),
      hidden: (row: CustomerOrder) => row.status !== 'draft',
      onClick: onEditDraft,
    },
    {
      // Place order — publishes a saved draft into a live order. Drafts only.
      label: 'Place order',
      icon: (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ),
      hidden: (row: CustomerOrder) => row.status !== 'draft',
      onClick: onPlaceDraft,
    },
    {
      label: 'View',
      icon: (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      ),
      // A draft has no detail page — it opens in the order wizard instead
      // (Continue editing), so View is hidden and its actions are Continue
      // editing, Place order and Archive.
      hidden: (row: CustomerOrder) => row.status === 'draft',
      onClick: onSelect,
    },
    {
      // Rate shows only on delivered orders that haven't been rated yet — a
      // delivery is rated exactly once (the detail page + backend enforce it
      // too), so the action disappears the moment a review exists.
      label: 'Rate driver',
      icon: (
        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z" />
        </svg>
      ),
      // Hidden once rated (a delivery is rated exactly once) and for store-pickup
      // orders (no driver to rate).
      hidden: (row: CustomerOrder) => row.status !== 'delivered' || !!row.hasReview || row.fulfillmentType === 'store_pickup',
      onClick: onRate,
    },
    {
      // Cancel — only while the order can still be stopped (pending / assigned,
      // i.e. before pickup). Disappears once a driver has collected it, matching
      // the detail page's Cancel action and the backend cancel guard.
      label: 'Cancel order',
      icon: (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      hidden: (row: CustomerOrder) => !CANCELLABLE_STATUSES.has(row.status) || !!row.placedByStore,
      variant: 'danger' as const,
      onClick: onCancel,
    },
    {
      label: 'Archive',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" />
        </svg>
      ),
      // Hidden while a driver is actively fulfilling the order — archiving
      // only hides the row from the customer's own list, so allowing it
      // mid-delivery would strand a live order out of view. Matches the
      // backend guard (CustomerOrderController::IN_FLIGHT_STATUSES). To cancel
      // a pre-pickup order the customer uses the Cancel action on the detail page.
      hidden: (row: CustomerOrder) => IN_FLIGHT_STATUSES.has(row.status),
      onClick: onMoveToTrash,
    },
  ]), [isTrash, onSelect, onRate, onEditDraft, onPlaceDraft, onCancel, onMoveToTrash, onRestore]);

  // Append the merchant-style Track column (a labelled pill) — kept here rather
  // than in the static `columns` because it needs the onTrack navigation
  // handler. Track is no longer a row-action icon; this is the single entry point.
  const tableColumns = useMemo(() => [...columns, trackColumn(onTrack)], [onTrack]);

  return (
    <>
      {/* Selection-driven bulk-actions strip — only renders when the
          user has selected one or more rows. Styled to match the
          merchant bulk bars. Active view → Archive; archived view →
          Restore. */}
      {selected.length > 0 && (
        <OrdersBulkActionsBar
          count={selected.length}
          trashView={isTrash}
          onMoveToTrash={() => { onBulkMoveToTrash(selected); setSelected([]); }}
          onRestore={() => { onBulkRestore(selected); setSelected([]); }}
          onClear={() => setSelected([])}
        />
      )}

      <DataTable<CustomerOrder>
        rows={visible}
        columns={tableColumns}
        rowIdField="id"
        rowSelection="multiple"
        density="comfortable"
        pagination
        paginationPageSize={10}
        paginationPageSizeOptions={[10, 25, 50, 100]}
        searchPlaceholder="Search…"
        noRowsMessage={isTrash ? 'No archived orders.' : 'No orders found. Try adjusting your filters.'}
        showColumnToggle
        enableCsvExport
        csvFileName={isTrash ? 'my-orders-archived' : 'my-orders'}
        loading={loading}
        toolbarStart={toolbarStart}
        toolbarCenter={toolbarCenter}
        kebabItems={kebabItems}
        filterPanel={filterPanel}
        selectedRowIds={selected.map((o) => String(o.id))}
        onSelectionChanged={setSelected}
        actions={actions}
      />
    </>
  );
};
