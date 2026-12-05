import React from 'react';
import type { Delivery, Order } from '../../../../../../data/mockDashboardData';
import type { ColDef } from '../../../../../../components/common/DataTable';
import { STATUS_LABELS } from '../../../types';
import { formatMoney } from '../../../../../../utils/money';
import type { ApiLabel } from '../../../../../../services/labels';
import { OrderStatusCell, PrintStatusCell, type LiveOrderStatus } from '../../printStatusCells';
import { isPickupRow } from '../helpers';

interface BuildLabelColumnsParams {
  orderMap: Map<string, Order>;
  printedIds: Set<string>;
  /** Order ids whose source order is still a draft. Drafts have no delivery
   *  status of their own, so without this they render as "Pending" — identical
   *  to a live order that's genuinely waiting on a driver. */
  draftOrderIds: Set<string>;
  labels: ApiLabel[];
  currency: string;
  /** When present, the Print pill becomes a Printed / Not printed dropdown. */
  onPrintStatusChange?: (row: Delivery, printed: boolean) => void;
}

export function buildLabelColumns({ orderMap, printedIds, draftOrderIds, labels, currency, onPrintStatusChange }: BuildLabelColumnsParams): ColDef<Delivery>[] {
  return [
    {
      field: 'orderId', headerName: 'Order', flex: 0.8, minWidth: 90,
      valueGetter: (p: { data: Delivery }) => {
        const order = orderMap.get(p.data.orderId);
        return order?.orderNumber || p.data.orderId;
      },
      cellRenderer: (p: { data: Delivery; value: any }) => (
        // An order number is an identifier shown as stored — the runtime
        // sentence-case pass must not rewrite pieces of it ("-vip-" → "-VIP-").
        <span className="font-mono text-[13px] font-bold text-gray-900" data-no-sentence-case="true">{p.value}</span>
      ),
    },
    {
      field: 'customer', headerName: 'Customer', flex: 1.5, minWidth: 160,
      valueGetter: (p: { data: Delivery }) => {
        const order = orderMap.get(p.data.orderId);
        return order?.customer?.name || '-';
      },
      cellRenderer: (p: { data: Delivery; value: any }) => {
        const order = orderMap.get(p.data.orderId);
        return (
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-gray-900 truncate">{p.value}</p>
            {order?.customer?.phone && (
              <p className="text-[10px] text-gray-400 truncate">{order.customer.phone}</p>
            )}
          </div>
        );
      },
    },
    {
      field: 'status', headerName: 'Status', flex: 0.8, minWidth: 110,
      // Sort/filter on the effective status so drafts group together rather
      // than scattering among the live pending rows.
      valueGetter: (p: { data: Delivery }) => (draftOrderIds.has(p.data.orderId) ? 'draft' : p.data.status),
      cellRenderer: (p: { data: Delivery; value: any }) => {
        // A draft is not a lifecycle stage — it's an order that hasn't been
        // placed yet. Give it its own slate badge so a merchant scanning this
        // list can't mistake it for work that's actually waiting on a driver.
        if (draftOrderIds.has(p.data.orderId)) {
          return (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
              Draft
            </span>
          );
        }
        const label = labels.find(l => String(l.id) === p.data.id);
        // Prefer the RAW order status over the mapped delivery status — the
        // delivery vocabulary folds cancelled into failed, and the chip should
        // read the order's true state.
        const raw = (label?.order?.status ?? p.data.status) as string;
        const status: LiveOrderStatus = raw in STATUS_LABELS ? (raw as LiveOrderStatus) : 'pending';
        return <OrderStatusCell status={status} storePickup={isPickupRow(p.data, orderMap)} />;
      },
    },
    {
      field: 'printStatus', headerName: 'Print', flex: 0.7, minWidth: 85,
      valueGetter: (p: { data: Delivery }) => printedIds.has(p.data.id) ? 'printed' : 'not_printed',
      cellRenderer: (p: { data: Delivery; value: any }) => (
        <PrintStatusCell
          printed={printedIds.has(p.data.id)}
          onSelect={onPrintStatusChange ? (printed) => onPrintStatusChange(p.data, printed) : undefined}
        />
      ),
    },
    {
      field: 'total', headerName: 'Total', flex: 0.7, minWidth: 90,
      valueGetter: (p: { data: Delivery }) => orderMap.get(p.data.orderId)?.total ?? 0,
      cellRenderer: (p: { data: Delivery; value: any }) => (
        <span className="text-[13px] font-semibold text-gray-900">{formatMoney(Number(p.value), currency)}</span>
      ),
    },
    {
      field: 'items', headerName: 'Items', flex: 0.5, minWidth: 70,
      valueGetter: (p: { data: Delivery }) => orderMap.get(p.data.orderId)?.items?.length ?? 0,
      cellRenderer: (p: { data: Delivery; value: any }) => {
        const count = Number(p.value);
        return <span className="text-[12px] text-gray-600 normal-case">{count} {count !== 1 ? 'items' : 'item'}</span>;
      },
    },
    {
      field: 'dropoff_address', headerName: 'Delivery address', flex: 2, minWidth: 180,
      valueGetter: (p: { data: Delivery }) => p.data.dropoff.address,
      cellRenderer: (p: { data: Delivery; value: any }) => (
        <span className="text-[12px] text-gray-600 truncate">{p.value}</span>
      ),
    },
    {
      field: 'type', headerName: 'Type', flex: 0.7, minWidth: 80,
      valueGetter: (p: { data: Delivery }) => {
        // A collected order has no delivery type worth showing.
        if (isPickupRow(p.data, orderMap)) return 'Store pickup';
        const order = orderMap.get(p.data.orderId);
        return order?.deliveryType ?? 'standard';
      },
      cellRenderer: (p: { data: Delivery; value: any }) => (
        <span className="text-[12px] font-medium text-gray-600 capitalize">{p.value}</span>
      ),
    },
    {
      field: 'paymentMethod', headerName: 'Payment', flex: 0.7, minWidth: 90,
      valueGetter: (p: { data: Delivery }) => orderMap.get(p.data.orderId)?.paymentMethod ?? '',
      cellRenderer: (p: { data: Delivery; value: any }) => {
        const v = (p.value as string) || '';
        if (!v) return <span className="text-[12px] text-gray-300">-</span>;
        return <span className="text-[12px] font-medium text-gray-600 capitalize">{v}</span>;
      },
    },
    {
      field: 'priority', headerName: 'Priority', flex: 0.7, minWidth: 90,
      valueGetter: (p: { data: Delivery }) => {
        const label = labels.find(l => String(l.id) === p.data.id);
        return label?.priority ?? '';
      },
      cellRenderer: (p: { data: Delivery; value: any }) => {
        const v = (p.value as string) || '';
        if (!v) return <span className="text-[12px] text-gray-300">-</span>;
        const tone = v === 'urgent'
          ? 'text-rose-700 bg-rose-50 border-rose-200'
          : v === 'high'
            ? 'text-amber-700 bg-amber-50 border-amber-200'
            : 'text-blue-700 bg-blue-50 border-blue-200';
        return (
          <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${tone}`}>
            {v}
          </span>
        );
      },
    },
    {
      field: 'pickup_address', headerName: 'Pickup', flex: 1.5, minWidth: 150, hide: true,
      valueGetter: (p: { data: Delivery }) => p.data.pickup.address,
      cellRenderer: (p: { data: Delivery; value: any }) => (
        <span className="text-[12px] text-gray-600 truncate">{p.value}</span>
      ),
    },
  ];
}
