import React from 'react';
import { formatMoney } from '../../../../../utils/money';

interface StatValues {
  totalEarned: number;
  pending: number;
  paid: number;
  rejected: number;
}

const StatsCards: React.FC<{ statValues: StatValues; currencyCode: string }> = ({ statValues, currencyCode }) => {
  return (
    /* Stats cards - four cards fed straight from the new summary endpoint. */
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-1.5">
      {[
        {
          label: 'Available balance',
          value: formatMoney(statValues.totalEarned, currencyCode),
          iconCls: 'bg-blue-50 text-blue-500',
          icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
        },
        {
          // "Requested" (not "Pending") to disambiguate from the Pending
          // payouts tab — this is money the driver requested that's awaiting
          // payout, i.e. summary.requested_pending.
          label: 'Requested',
          value: formatMoney(statValues.pending, currencyCode),
          iconCls: 'bg-amber-50 text-amber-500',
          icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
        },
        {
          label: 'Paid',
          value: formatMoney(statValues.paid, currencyCode),
          iconCls: 'bg-emerald-50 text-emerald-500',
          icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
        },
        {
          label: 'Rejected',
          value: statValues.rejected.toString(),
          iconCls: 'bg-rose-50 text-rose-500',
          icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 10l4 4m0-4l-4 4M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
        },
      ].map((stat) => (
        <div key={stat.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <p className="text-xs font-medium text-gray-500 tracking-wider mb-4">{stat.label}</p>
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${stat.iconCls}`}>
              {stat.icon}
            </div>
            <p className="min-w-0 flex-1 text-xl font-bold text-gray-900 leading-none truncate tabular-nums">{stat.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default StatsCards;
