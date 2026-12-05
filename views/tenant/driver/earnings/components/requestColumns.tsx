import React from 'react';
import type { ColDef } from '../../../../../components/common/DataTable';
import type { PayoutRequest } from '../../../../../services/driverApp';
import { formatDate, parseDate, payoutMethodLabel } from '../helpers';
import { formatCentsAsCurrency } from '../../../../../utils/money';
import StatusBadge from './StatusBadge';

/* Column defs - Payout requests */
export const buildRequestColumns = (): ColDef<PayoutRequest>[] => [
  {
    field: 'id',
    headerName: 'Request ID',
    flex: 1,
    minWidth: 120,
    cellRenderer: ({ data }) => (
      <span className="font-mono text-[13px] font-semibold text-gray-900">{`PR-${data.id}`}</span>
    ),
  },
  {
    field: 'requested_at',
    headerName: 'Requested',
    flex: 1.1,
    minWidth: 130,
    valueGetter: ({ data }) => {
      const d = parseDate(data.requested_at);
      return d ? d.getTime() : 0;
    },
    comparator: (a: number, b: number) => a - b,
    cellRenderer: ({ data }) => (
      <span className="text-[13px] text-gray-700">{formatDate(data.requested_at)}</span>
    ),
  },
  {
    field: 'amount_cents',
    headerName: 'Amount',
    flex: 1,
    minWidth: 110,
    cellRenderer: ({ data }) => (
      <span className="text-[13px] font-semibold text-gray-900 tabular-nums">
        {formatCentsAsCurrency(data.amount_cents, data.currency)}
      </span>
    ),
  },
  {
    headerName: 'Method',
    flex: 1,
    minWidth: 110,
    valueGetter: ({ data }) => payoutMethodLabel(data.method),
    cellRenderer: ({ data }) => (
      <span className="text-[13px] text-gray-700">
        {payoutMethodLabel(data.method)}
      </span>
    ),
  },
  {
    field: 'status',
    headerName: 'Status',
    flex: 1.3,
    minWidth: 140,
    cellRenderer: ({ data }) => (
      <div>
        <StatusBadge status={data.status} />
        {data.status === 'Rejected' && data.reason && (
          <p className="mt-0.5 max-w-[180px] truncate text-[10px] leading-tight text-rose-500" title={data.reason}>
            {data.reason}
          </p>
        )}
      </div>
    ),
    filter: false,
  },
  {
    headerName: 'Decided',
    flex: 1.1,
    minWidth: 130,
    valueGetter: ({ data }) => {
      const d = parseDate(data.decided_at);
      return d ? d.getTime() : 0;
    },
    comparator: (a: number, b: number) => a - b,
    cellRenderer: ({ data }) =>
      data.decided_at ? (
        <div>
          <p className="text-[13px] text-gray-700 leading-tight">{formatDate(data.decided_at)}</p>
          {data.decided_by_name && (
            <p className="text-[11px] text-gray-500 leading-tight mt-0.5">By {data.decided_by_name}</p>
          )}
        </div>
      ) : (
        <span className="text-[13px] text-gray-400">-</span>
      ),
  },
];
