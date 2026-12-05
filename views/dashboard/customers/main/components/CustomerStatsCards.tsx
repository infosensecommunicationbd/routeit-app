import React from 'react';
import { formatMoney } from '../../../../../utils/money';
import { useMerchantBrand } from '../../../../../services/merchantBrand';

interface CustomerStatsCardsProps {
  totalCustomers: number;
  newThisMonth: number;
  vipCount: number;
  totalRevenue: number;
  /** Average over RATED customers only; null when nobody has been rated. */
  overallRating: number | null;
  /** The load failed: show "—" instead of zeros that read as real counts. */
  failed?: boolean;
}

export const CustomerStatsCards: React.FC<CustomerStatsCardsProps> = ({
  totalCustomers,
  newThisMonth,
  vipCount,
  totalRevenue,
  overallRating,
  failed = false,
}) => {
  const { currency } = useMerchantBrand();
  const stats = [
    { label: 'Total customers', value: totalCustomers.toString(), icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>, iconCls: 'bg-blue-50 text-blue-500' },
    { label: 'New this month', value: newThisMonth.toString(), icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>, iconCls: 'bg-emerald-50 text-emerald-500' },
    { label: 'VIP customers', value: vipCount.toString(), icon: <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>, iconCls: 'bg-purple-50 text-purple-500' },
    { label: 'Total revenue', value: formatMoney(totalRevenue, currency), icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>, iconCls: 'bg-amber-50 text-amber-500' },
    { label: 'Avg rating', value: overallRating == null ? '—' : overallRating.toFixed(1), icon: <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>, iconCls: 'bg-rose-50 text-rose-500' },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 mb-1.5 sm:grid-cols-3 lg:grid-cols-5">
      {stats.map(stat => failed ? { ...stat, value: '—' } : stat).map(stat => (
        <div key={stat.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${stat.iconCls}`}>
              <div className="scale-125">{stat.icon}</div>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-gray-500 tracking-wider truncate">{stat.label}</p>
              <p className="text-lg font-bold text-gray-900 leading-tight truncate">{stat.value}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
