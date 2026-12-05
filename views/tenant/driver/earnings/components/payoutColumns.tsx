import React from 'react';
import type { ColDef } from '../../../../../components/common/DataTable';
import type { Payout } from '../../../../../services/driverApp';
import {
  formatPeriod,
  formatShortDate,
  formatSource,
  parseDate,
} from '../helpers';
import { formatCentsAsCurrency } from '../../../../../utils/money';
import StatusBadge from './StatusBadge';

/* Column defs - Payouts */
export const buildPayoutColumns = (): ColDef<Payout>[] => [
  {
    field: 'id',
    headerName: 'Payout',
    flex: 1,
    minWidth: 110,
    cellRenderer: ({ data }) => (
      <span className="text-[13px] font-semibold text-gray-900">{`PO-${data.id}`}</span>
    ),
  },
  {
    field: 'period_start',
    headerName: 'Period',
    flex: 1.4,
    minWidth: 150,
    valueGetter: ({ data }) => {
      const d = parseDate(data.period_start);
      return d ? d.getTime() : 0;
    },
    comparator: (a: number, b: number) => a - b,
    cellRenderer: ({ data }) => (
      <div>
        <p className="whitespace-nowrap text-[13px] font-medium leading-tight text-gray-900">
          {formatPeriod(data.period_start, data.period_end)}
        </p>
        {data.status === 'Paid' && (
          <p className="mt-0.5 whitespace-nowrap text-[11px] leading-tight text-gray-500">
            Paid {formatShortDate(data.created_at)}
          </p>
        )}
      </div>
    ),
  },
  {
    field: 'source',
    headerName: 'Source',
    flex: 1.1,
    minWidth: 130,
    cellRenderer: ({ data }) => <span className="text-[13px] text-gray-700">{formatSource(data.source)}</span>,
  },
  {
    field: 'deliveries_count',
    headerName: 'Deliveries',
    flex: 0.8,
    minWidth: 100,
    cellRenderer: ({ data }) => (
      <span className="text-[13px] text-gray-700 tabular-nums">{data.deliveries_count}</span>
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
    field: 'status',
    headerName: 'Status',
    flex: 1.1,
    minWidth: 120,
    cellRenderer: ({ data }) => <StatusBadge status={data.status} />,
    filter: false,
  },
];
