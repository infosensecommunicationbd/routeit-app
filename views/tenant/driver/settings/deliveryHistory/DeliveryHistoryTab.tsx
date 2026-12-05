import React, { useMemo, useState } from 'react';
import type { DriverOrder } from '../../../../../services/driverApp';
import DataTable from '../../../../../components/common/DataTable';
import type { ColDef } from '../../../../../components/common/DataTable';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { orderStatusBadge, orderStatusLabel } from '../../../../../services/orderStatus';
import { DateRangePicker } from '../../../../dashboard/orders/components/DateRangePicker';
import { useDeliveryHistory, type TrashedDelivery } from './useDeliveryHistory';
import { TRASH_RETENTION_DAYS } from './trashStore';
import HistoryDetailModal from './components/HistoryDetailModal';
import {
  customerName,
  deliveredAtLabel,
  deliveredAtMs,
  deliveryLabel,
  earningsCents,
  earningsLabel,
  orderNoLabel,
  pickupLabel,
} from './helpers';

/* ------------------------------------------------------------------ */
/*  Column definitions                                                  */
/* ------------------------------------------------------------------ */

// Delivery history only ever lists completed orders, so the badge is always
// the canonical 'delivered' style/label sourced from services/orderStatus —
// never a hardcoded "Delivered"/emerald pill.
const StatusBadge: React.FC = () => {
  const badge = orderStatusBadge('delivered');
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.text} ${badge.bg}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} /> {orderStatusLabel('delivered')}
    </span>
  );
};

const DaysBadge: React.FC<{ days: number }> = ({ days }) => (
  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
    days <= 2
      ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
      : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
  }`}>
    {days} {days === 1 ? 'day' : 'days'} left
  </span>
);

// comparator receives the valueGetter's return value (a, b are cell values).
const historyColumns: ColDef<DriverOrder>[] = [
  {
    field: 'order_number',
    headerName: 'Order',
    flex: 0.8,
    minWidth: 100,
    sortable: true,
    valueGetter: ({ data }: { data: DriverOrder }) => orderNoLabel(data),
    cellRenderer: ({ data }: { data: DriverOrder }) => (
      <span className="font-semibold text-gray-900 dark:text-slate-100">{orderNoLabel(data)}</span>
    ),
  },
  {
    field: 'customer_name',
    headerName: 'Customer',
    flex: 1,
    minWidth: 120,
    sortable: true,
    valueGetter: ({ data }: { data: DriverOrder }) => customerName(data),
    cellRenderer: ({ data }: { data: DriverOrder }) => (
      <span className="text-gray-700 dark:text-slate-300">{customerName(data)}</span>
    ),
  },
  {
    field: 'pickup',
    headerName: 'Pickup',
    flex: 1.2,
    minWidth: 140,
    hide: true,
    sortable: false,
    valueGetter: () => pickupLabel(),
    cellRenderer: () => (
      <span className="truncate text-gray-500 dark:text-slate-400">{pickupLabel()}</span>
    ),
  },
  {
    field: 'delivery_address',
    headerName: 'Delivery address',
    flex: 1.5,
    minWidth: 160,
    sortable: false,
    valueGetter: ({ data }: { data: DriverOrder }) => deliveryLabel(data),
    cellRenderer: ({ data }: { data: DriverOrder }) => (
      <span className="truncate text-gray-500 dark:text-slate-400">{deliveryLabel(data)}</span>
    ),
  },
  {
    // valueGetter returns ms timestamp so the numeric comparator sorts correctly.
    field: 'delivered_at',
    headerName: 'Delivered',
    flex: 1,
    minWidth: 140,
    sortable: true,
    valueGetter: ({ data }: { data: DriverOrder }) => deliveredAtMs(data),
    comparator: (a: number, b: number) => a - b,
    cellRenderer: ({ data }: { data: DriverOrder }) => (
      <span className="whitespace-nowrap text-gray-500 dark:text-slate-400">{deliveredAtLabel(data)}</span>
    ),
  },
  {
    field: 'status',
    headerName: 'Status',
    flex: 0.7,
    minWidth: 100,
    sortable: false,
    valueGetter: () => orderStatusLabel('delivered'),
    cellRenderer: () => <StatusBadge />,
  },
  {
    // valueGetter returns cents so numeric sort works; cellRenderer formats for display.
    field: 'earnings',
    headerName: 'Earnings',
    flex: 0.7,
    minWidth: 90,
    sortable: true,
    valueGetter: ({ data }: { data: DriverOrder }) => earningsCents(data) ?? 0,
    comparator: (a: number, b: number) => a - b,
    cellRenderer: ({ data }: { data: DriverOrder }) => (
      <span className="font-semibold text-emerald-600 dark:text-emerald-400">{earningsLabel(data)}</span>
    ),
  },
];

const trashColumns: ColDef<TrashedDelivery>[] = [
  {
    field: 'order_number',
    headerName: 'Order',
    flex: 0.8,
    minWidth: 100,
    sortable: true,
    valueGetter: ({ data }: { data: TrashedDelivery }) => orderNoLabel(data.order),
    cellRenderer: ({ data }: { data: TrashedDelivery }) => (
      <span className="font-semibold text-gray-900 dark:text-slate-100">{orderNoLabel(data.order)}</span>
    ),
  },
  {
    field: 'customer_name',
    headerName: 'Customer',
    flex: 1,
    minWidth: 120,
    sortable: true,
    valueGetter: ({ data }: { data: TrashedDelivery }) => customerName(data.order),
    cellRenderer: ({ data }: { data: TrashedDelivery }) => (
      <span className="text-gray-700 dark:text-slate-300">{customerName(data.order)}</span>
    ),
  },
  {
    field: 'delivery_address',
    headerName: 'Delivery address',
    flex: 1.5,
    minWidth: 160,
    sortable: false,
    valueGetter: ({ data }: { data: TrashedDelivery }) => deliveryLabel(data.order),
    cellRenderer: ({ data }: { data: TrashedDelivery }) => (
      <span className="truncate text-gray-500 dark:text-slate-400">{deliveryLabel(data.order)}</span>
    ),
  },
  {
    field: 'delivered_at',
    headerName: 'Delivered',
    flex: 1,
    minWidth: 130,
    sortable: true,
    valueGetter: ({ data }: { data: TrashedDelivery }) => deliveredAtMs(data.order),
    comparator: (a: number, b: number) => a - b,
    cellRenderer: ({ data }: { data: TrashedDelivery }) => (
      <span className="whitespace-nowrap text-gray-500 dark:text-slate-400">
        {deliveredAtLabel(data.order)}
      </span>
    ),
  },
  {
    field: 'earnings',
    headerName: 'Earnings',
    flex: 0.7,
    minWidth: 90,
    sortable: true,
    valueGetter: ({ data }: { data: TrashedDelivery }) => earningsCents(data.order) ?? 0,
    comparator: (a: number, b: number) => a - b,
    cellRenderer: ({ data }: { data: TrashedDelivery }) => (
      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
        {earningsLabel(data.order)}
      </span>
    ),
  },
  {
    field: 'daysLeft',
    headerName: 'Expires',
    flex: 0.7,
    minWidth: 90,
    sortable: true,
    comparator: (a: number, b: number) => a - b,
    cellRenderer: ({ data }: { data: TrashedDelivery }) => <DaysBadge days={data.daysLeft} />,
  },
];

/* ------------------------------------------------------------------ */
/*  Main component                                                      */
/* ------------------------------------------------------------------ */

const DeliveryHistoryTab: React.FC = () => {
  const { loading, activeOrders, trashedOrders, moveToTrash, restore, purge } = useDeliveryHistory();

  const [view, setView]         = useState<'history' | 'trash'>('history');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo]     = useState('');
  const [detail, setDetail]     = useState<DriverOrder | null>(null);
  const [confirm, setConfirm]   = useState<{ kind: 'trash' | 'purge' | 'restore'; id: number; orderNo: string } | null>(null);

  const filteredActive = useMemo(
    () => {
      if (!dateFrom && !dateTo) return [...activeOrders].sort((a, b) => deliveredAtMs(b) - deliveredAtMs(a));
      return activeOrders
        .filter((o) => {
          const ms = deliveredAtMs(o);
          if (!ms) return false;
          if (dateFrom && ms < new Date(`${dateFrom}T00:00:00`).getTime()) return false;
          if (dateTo   && ms > new Date(`${dateTo}T23:59:59`).getTime())   return false;
          return true;
        })
        .sort((a, b) => deliveredAtMs(b) - deliveredAtMs(a));
    },
    [activeOrders, dateFrom, dateTo],
  );

  // Flatten trash rows with a top-level `id` so DataTable's rowIdField works.
  const filteredTrash = useMemo(() => {
    const rows = !dateFrom && !dateTo
      ? trashedOrders
      : trashedOrders.filter(({ order: o }) => {
          const ms = deliveredAtMs(o);
          if (!ms) return false;
          if (dateFrom && ms < new Date(`${dateFrom}T00:00:00`).getTime()) return false;
          if (dateTo   && ms > new Date(`${dateTo}T23:59:59`).getTime())   return false;
          return true;
        });
    return rows.map((t) => ({ ...t, id: t.order.id }));
  }, [trashedOrders, dateFrom, dateTo]);

  const confirmAction = () => {
    if (!confirm) return;
    if (confirm.kind === 'trash') moveToTrash(confirm.id);
    else if (confirm.kind === 'restore') restore(confirm.id);
    else purge(confirm.id);
    setConfirm(null);
  };

  const trashIcon = (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M4 7h16M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" />
    </svg>
  );

  return (
    <div className="space-y-4">
      {/* Page header - no external toggle; trash lives in the three-dot menu */}
      <div>
        <h2 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">Delivery history</h2>
        <p className="text-[12px] text-gray-500 dark:text-slate-400">Your completed deliveries.</p>
      </div>

      {/* DataTable - history */}
      {view === 'history' && (
        <DataTable<DriverOrder>
          rows={filteredActive}
          columns={historyColumns}
          rowIdField="id"
          density="comfortable"
          loading={loading}
          pagination
          paginationPageSize={25}
          paginationPageSizeOptions={[10, 25, 50, 100]}
          enableCsvExport
          csvFileName="delivery-history"
          searchPlaceholder="Search by order or customer…"
          showColumnToggle
          noRowsMessage={
            dateFrom || dateTo
              ? 'No deliveries in this date range.'
              : 'No completed deliveries yet.'
          }
          onRowClicked={(row) => setDetail(row)}
          toolbarCenter={
            <DateRangePicker
              dateFrom={dateFrom}
              dateTo={dateTo}
              onApply={(from, to) => { setDateFrom(from); setDateTo(to); }}
            />
          }
          kebabItems={[{
            label: 'Trash',
            count: trashedOrders.length,
            icon: trashIcon,
            onClick: () => setView('trash'),
          }]}
          actions={[
            {
              label: 'View details',
              icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              ),
              onClick: (row) => setDetail(row),
            },
            {
              label: 'Move to trash',
              variant: 'danger',
              icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              ),
              onClick: (row) => setConfirm({ kind: 'trash', id: row.id, orderNo: orderNoLabel(row) }),
            },
          ]}
        />
      )}

      {/* DataTable - trash (Trash is accessed via the three-dot kebab on history view) */}
      {view === 'trash' && (
        <DataTable<TrashedDelivery & { id: number }>
          rows={filteredTrash}
          columns={trashColumns as ColDef<TrashedDelivery & { id: number }>[]}
          rowIdField="id"
          density="comfortable"
          loading={loading}
          pagination
          paginationPageSize={25}
          paginationPageSizeOptions={[10, 25, 50, 100]}
          enableCsvExport
          csvFileName="delivery-trash"
          searchPlaceholder="Search by order or customer…"
          showColumnToggle
          noRowsMessage={`Trash is empty. Deleted items are removed automatically after ${TRASH_RETENTION_DAYS} days.`}
          onRowClicked={(row) => setDetail(row.order)}
          toolbarStart={
            <div className="inline-flex items-center gap-2">
              <span className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">Trash</span>
              <button
                type="button"
                onClick={() => setView('history')}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
                Back
              </button>
            </div>
          }
          toolbarCenter={
            <DateRangePicker
              dateFrom={dateFrom}
              dateTo={dateTo}
              onApply={(from, to) => { setDateFrom(from); setDateTo(to); }}
            />
          }
          kebabItems={[{
            label: 'Back to history',
            icon: (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            ),
            onClick: () => setView('history'),
          }]}
          actions={[
            {
              label: 'Restore',
              icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M4 9a8 8 0 11-1 4" />
                </svg>
              ),
              onClick: (row) => setConfirm({ kind: 'restore', id: row.order.id, orderNo: orderNoLabel(row.order) }),
            },
            {
              label: 'Delete permanently',
              variant: 'danger',
              icon: (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              ),
              onClick: (row) => setConfirm({ kind: 'purge', id: row.order.id, orderNo: orderNoLabel(row.order) }),
            },
          ]}
        />
      )}

      {detail && <HistoryDetailModal order={detail} onClose={() => setDetail(null)} />}

      <ConfirmDialog
        open={!!confirm}
        title={
          confirm?.kind === 'purge' ? 'Delete permanently?'
            : confirm?.kind === 'restore' ? 'Restore this delivery?'
            : 'Move to trash?'
        }
        message={
          confirm?.kind === 'purge'
            ? <>This permanently removes <span className="font-semibold">{confirm?.orderNo}</span> from your history. This can&apos;t be undone.</>
            : confirm?.kind === 'restore'
              ? <><span className="font-semibold">{confirm?.orderNo}</span> moves out of Trash and back into your delivery history list.</>
              : <>This removes <span className="font-semibold">{confirm?.orderNo}</span> from your history. You can restore it from Trash within {TRASH_RETENTION_DAYS} days.</>
        }
        confirmLabel={
          confirm?.kind === 'purge' ? 'Delete permanently'
            : confirm?.kind === 'restore' ? 'Restore delivery'
            : 'Move to trash'
        }
        variant={confirm?.kind === 'restore' ? 'primary' : 'danger'}
        onConfirm={confirmAction}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
};

export default DeliveryHistoryTab;
