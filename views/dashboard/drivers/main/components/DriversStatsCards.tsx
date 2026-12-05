import React from 'react';
import { formatMoney } from '../../../../../utils/money';

interface DriversStatsCardsProps {
  totalDrivers: number;
  onlineCount: number;
  idleCount: number;
  busyCount: number;
  /** Average over RATED drivers only; null when no driver has a rating yet. */
  avgRating: number | null;
  totalEarnings: number;
  /** Merchant ISO 4217 currency, so the earnings card matches the driver table column. */
  currency: string;
  /** The load failed: show "—" instead of zeros that read as real counts. */
  failed?: boolean;
}

export const DriversStatsCards: React.FC<DriversStatsCardsProps> = ({
  totalDrivers,
  onlineCount,
  idleCount,
  busyCount,
  avgRating,
  totalEarnings,
  currency,
  failed = false,
}) => {
  return (
    <div className="grid grid-cols-2 gap-3 mb-1.5 sm:grid-cols-3 lg:grid-cols-6">
      {[
        { label: 'Total drivers', value: totalDrivers.toString(), icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>, iconCls: 'bg-blue-50 text-blue-500' },
        { label: 'Online', value: onlineCount.toString(), icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728m-9.9-2.829a5 5 0 010-7.07m7.072 0a5 5 0 010 7.07M13 12a1 1 0 11-2 0 1 1 0 012 0z" /></svg>, iconCls: 'bg-emerald-50 text-emerald-500' },
        { label: 'Idle', value: idleCount.toString(), icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>, iconCls: 'bg-orange-50 text-orange-500' },
        { label: 'Busy', value: busyCount.toString(), icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>, iconCls: 'bg-amber-50 text-amber-500' },
        { label: 'Avg rating', value: avgRating == null ? '—' : avgRating.toFixed(1), icon: <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>, iconCls: 'bg-purple-50 text-purple-500' },
        { label: "Today's earnings", value: formatMoney(totalEarnings, currency), icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>, iconCls: 'bg-rose-50 text-rose-500' },
      ].map(stat => failed ? { ...stat, value: '—' } : stat).map(stat => (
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
