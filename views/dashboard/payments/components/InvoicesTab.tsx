import React, { useMemo } from 'react';
import DataTable from '../../../../components/common/DataTable';
import type { ColDef } from '../../../../components/common/DataTable';
import type { Invoice } from '../../../../data/mockDashboardData';
import { downloadCsv } from '../../../../utils/exportCsv';
import {
  IconReceipt,
  formatDate,
  getStatusColor,
  getStatusDot,
  getStatusLabel,
} from '../constants';
import { formatMoney } from '../../../../utils/money';
import { useMerchantBrand } from '../../../../services/merchantBrand';

interface InvoicesTabProps {
  invoices: Invoice[];
  setSelectedInvoice: (invoice: Invoice) => void;
}

export const InvoicesTab: React.FC<InvoicesTabProps> = ({
  invoices,
  setSelectedInvoice,
}) => {
  const { currency } = useMerchantBrand();
  const invoiceColumns = useMemo<ColDef<Invoice>[]>(() => [
    {
      field: 'invoiceNumber',
      headerName: 'Invoice',
      minWidth: 180,
      cellRenderer: (p: any) => {
        const row = p.data as Invoice;
        if (!row) return null;
        return (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-gray-100 flex items-center justify-center flex-shrink-0">
              <IconReceipt className="w-4 h-4 text-gray-400" />
            </div>
            <span className="text-[12px] font-semibold text-gray-900">{row.invoiceNumber}</span>
          </div>
        );
      },
    },
    {
      field: 'date',
      headerName: 'Date',
      minWidth: 140,
      cellRenderer: (p: any) => {
        const row = p.data as Invoice;
        if (!row) return null;
        return <span className="text-[12px] text-gray-500">{formatDate(row.date)}</span>;
      },
      comparator: (a: Date, b: Date) => a.getTime() - b.getTime(),
    },
    {
      field: 'dueDate',
      headerName: 'Due date',
      minWidth: 140,
      cellRenderer: (p: any) => {
        const row = p.data as Invoice;
        if (!row) return null;
        return <span className="text-[12px] text-gray-500">{formatDate(row.dueDate)}</span>;
      },
      comparator: (a: Date, b: Date) => a.getTime() - b.getTime(),
    },
    {
      field: 'amount',
      headerName: 'Amount',
      minWidth: 130,
      type: 'rightAligned',
      cellRenderer: (p: any) => {
        const row = p.data as Invoice;
        if (!row) return null;
        return <span className="text-[12px] font-semibold text-gray-900 tabular-nums">{formatMoney(row.amount, row.currency ?? currency)}</span>;
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      minWidth: 130,
      cellRenderer: (p: any) => {
        const row = p.data as Invoice;
        if (!row) return null;
        return (
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${getStatusColor(row.status)}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${getStatusDot(row.status)}`} />
            {getStatusLabel(row.status)}
          </span>
        );
      },
    },
  ], [currency]);

  return (
    <div className="space-y-5">
      <DataTable<Invoice>
        rows={invoices}
        columns={invoiceColumns}
        rowIdField="id"
        height={680}
        density="comfortable"
        pagination
        paginationPageSize={10}
        paginationPageSizeOptions={[10, 25, 50, 100]}
        rowSelection={false}
        searchPlaceholder="Search…"
        showColumnToggle
        enableCsvExport
        csvFileName="invoices-export"
        noRowsMessage="No invoices found"
        actions={[
          {
            label: 'View',
            icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
            onClick: (inv) => setSelectedInvoice(inv),
          },
          {
            label: 'Download CSV',
            icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
            onClick: (inv) => {
              const headers = ['Description', 'Qty', 'Rate', 'Amount'];
              const rows = inv.items.map(item => [item.description, item.quantity, item.rate, item.amount]);
              downloadCsv(headers, rows, `${inv.invoiceNumber}.csv`);
            },
          },
        ]}
      />
    </div>
  );
};
