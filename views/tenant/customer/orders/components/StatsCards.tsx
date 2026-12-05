import React from 'react';
import { formatMoney } from '../../../../../utils/money';
import { getCachedMerchantBrand } from '../../../../../services/merchantBrand';

interface HeaderStats {
  total: number;
  active: number;
  completed: number;
  spent: number;
}

/**
 * Stats cards row — mirrors the merchant Drivers page header.
 * Four cards: Total orders, Active, Completed, Total spent.
 */
export const StatsCards: React.FC<{ headerStats: HeaderStats }> = ({ headerStats }) => (
  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
    {[
      {
        label: 'Total orders',
        value: headerStats.total.toString(),
        iconCls: 'bg-blue-50 text-blue-500 dark:bg-blue-500/15 dark:text-blue-300',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        ),
      },
      {
        label: 'Active',
        value: headerStats.active.toString(),
        iconCls: 'bg-sky-50 text-sky-500 dark:bg-sky-500/15 dark:text-sky-300',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        ),
      },
      {
        label: 'Delivered',
        value: headerStats.completed.toString(),
        iconCls: 'bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-300',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
      },
      {
        label: 'Total spent',
        value: formatMoney(headerStats.spent, getCachedMerchantBrand().currency),
        iconCls: 'bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
      },
    ].map((stat) => (
      <div key={stat.label} className="bg-white dark:bg-slate-900 rounded-xl border border-gray-100 dark:border-slate-700 shadow-sm p-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${stat.iconCls}`}>
            <div className="scale-125">{stat.icon}</div>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400 tracking-wider truncate">{stat.label}</p>
            <p className="text-lg font-bold text-gray-900 dark:text-slate-100 leading-tight truncate">{stat.value}</p>
          </div>
        </div>
      </div>
    ))}
  </div>
);
