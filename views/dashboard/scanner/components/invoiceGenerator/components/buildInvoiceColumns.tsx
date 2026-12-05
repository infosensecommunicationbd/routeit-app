import React from 'react';
import type { ColDef } from '../../../../../../components/common/DataTable';
import type { ApiInvoice } from '../../../../../../services/invoices';
import { formatMoney } from '../../../../../../utils/money';
import { STATUS_LABELS } from '../../../types';
import PaymentStatusBadge from './PaymentStatusBadge';
import { OrderStatusCell, PrintStatusCell, type LiveOrderStatus } from '../../printStatusCells';

interface BuildColumnsOptions {
  currency: string;
  /** When present, the Print pill becomes a Printed / Not printed dropdown. */
  onPrintStatusChange?: (row: ApiInvoice, printed: boolean) => void;
}

export function buildInvoiceColumns({ currency, onPrintStatusChange }: BuildColumnsOptions): ColDef<ApiInvoice>[] {
  return [
    {
      field: 'invoice_number', headerName: 'Invoice #', flex: 0.9, minWidth: 110,
      cellRenderer: (p: { data: ApiInvoice; value: any }) => (
        <span className="font-mono text-[13px] font-bold text-gray-900">{p.value}</span>
      ),
    },
    {
      field: 'customer', headerName: 'Customer', flex: 1.5, minWidth: 160,
      valueGetter: (p: { data: ApiInvoice }) => p.data.customer_name ?? '-',
      cellRenderer: (p: { data: ApiInvoice; value: any }) => (
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-gray-900 truncate">{p.value}</p>
          {p.data.customer_phone && (
            <p className="text-[10px] text-gray-400 truncate">{p.data.customer_phone}</p>
          )}
        </div>
      ),
    },
    {
      // Order status — the invoice's source order, read-only (lifecycle
      // changes belong to the Orders/Deliveries surfaces). Manual invoices
      // (no order) show "-".
      field: 'order_status', headerName: 'Status', flex: 0.8, minWidth: 110,
      valueGetter: (p: { data: ApiInvoice }) => p.data.order?.status ?? '',
      cellRenderer: (p: { data: ApiInvoice; value: any }) => {
        const raw = (p.data.order?.status ?? '') as string;
        if (raw === 'draft') {
          return (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
              Draft
            </span>
          );
        }
        if (!(raw in STATUS_LABELS)) {
          return <span className="text-[12px] text-gray-300">-</span>;
        }
        return <OrderStatusCell status={raw as LiveOrderStatus} />;
      },
    },
    {
      field: 'total', headerName: 'Total', flex: 0.7, minWidth: 90,
      valueGetter: (p: { data: ApiInvoice }) => Number(p.data.total),
      cellRenderer: (p: { data: ApiInvoice; value: any }) => (
        <span className="text-[13px] font-semibold text-gray-900">{formatMoney(Number(p.value), p.data.currency || currency)}</span>
      ),
    },
    {
      field: 'items_count', headerName: 'Items', flex: 0.5, minWidth: 70,
      valueGetter: (p: { data: ApiInvoice }) => p.data.items?.length ?? 0,
      cellRenderer: (p: { data: ApiInvoice; value: any }) => {
        const count = Number(p.value);
        return <span className="text-[12px] text-gray-600 normal-case">{count} {count !== 1 ? 'items' : 'item'}</span>;
      },
    },
    {
      field: 'payment_method', headerName: 'Payment', flex: 0.7, minWidth: 90,
      cellRenderer: (p: { data: ApiInvoice; value: any }) => {
        const v = (p.value as string) || '';
        if (!v) return <span className="text-[12px] text-gray-300">-</span>;
        return <span className="text-[12px] font-medium text-gray-600 capitalize">{v}</span>;
      },
    },
    {
      field: 'payment_status', headerName: 'Payment status', flex: 0.7, minWidth: 100,
      cellRenderer: (p: { data: ApiInvoice }) => <PaymentStatusBadge status={p.data.payment_status} />,
    },
    {
      field: 'print_status', headerName: 'Print', flex: 0.7, minWidth: 85,
      cellRenderer: (p: { data: ApiInvoice; value: any }) => (
        <PrintStatusCell
          printed={p.value === 'printed'}
          onSelect={onPrintStatusChange ? (printed) => onPrintStatusChange(p.data, printed) : undefined}
        />
      ),
    },
    {
      field: 'source', headerName: 'Source', flex: 0.6, minWidth: 80,
      cellRenderer: (p: { data: ApiInvoice; value: any }) => (
        <span className="text-[12px] font-medium text-gray-600 capitalize">{p.value}</span>
      ),
    },
    {
      field: 'order_reference', headerName: 'Order', flex: 0.9, minWidth: 100, hide: true,
      valueGetter: (p: { data: ApiInvoice }) => p.data.order_reference ?? p.data.order?.order_number ?? '',
      cellRenderer: (p: { data: ApiInvoice; value: any }) => (
        <span className="text-[12px] text-gray-600 font-mono">{p.value || '-'}</span>
      ),
    },
  ];
}
