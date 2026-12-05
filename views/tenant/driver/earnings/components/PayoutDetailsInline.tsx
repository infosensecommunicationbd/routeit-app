import React from 'react';
import type { Payout } from '../../../../../services/driverApp';
import { formatDate, formatPeriod, formatSource } from '../helpers';
import { formatCentsAsCurrency } from '../../../../../utils/money';
import StatusBadge from './StatusBadge';

const PayoutDetailsInline: React.FC<{
  payout: Payout | null;
  onClose: () => void;
}> = ({ payout, onClose }) => {
  if (!payout) return null;

  const rows: Array<{ label: string; value: React.ReactNode }> = [
    { label: 'Payout ID', value: <span className="font-mono">{`PO-${payout.id}`}</span> },
    { label: 'Period', value: formatPeriod(payout.period_start, payout.period_end) },
    { label: 'Source', value: formatSource(payout.source) },
    { label: 'Deliveries', value: payout.deliveries_count },
    {
      label: 'Amount',
      value: <span className="font-bold tabular-nums">{formatCentsAsCurrency(payout.amount_cents, payout.currency)}</span>,
    },
    { label: 'Status', value: <StatusBadge status={payout.status} /> },
    { label: 'Created', value: formatDate(payout.created_at) },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-md mx-4 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg ring-4 bg-[#2548AB] ring-[#2548AB]/20">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900">Payout details</h3>
            <p className="text-xs text-gray-500">Scheduled payout breakdown</p>
          </div>
        </div>

        <dl className="divide-y divide-gray-100 rounded-lg border border-gray-100 overflow-hidden">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-2.5 bg-gray-50/60">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{row.label}</dt>
              <dd className="text-[12px] text-gray-900">{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="flex items-center justify-end mt-5">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default PayoutDetailsInline;
