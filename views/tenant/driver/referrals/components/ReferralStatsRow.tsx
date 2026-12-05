import React from 'react';
import { formatMoney } from '../../../../../utils/money';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg: string;
  loading?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, icon, iconBg, loading }) => (
  <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
    <p className="text-xs font-medium text-gray-500 mb-4">{label}</p>
    <div className="flex items-center gap-3">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${iconBg}`}>
        {icon}
      </div>
      {loading ? (
        <div className="h-6 w-16 rounded bg-gray-100 animate-pulse" />
      ) : (
        <p className="text-xl font-bold text-gray-900">{value}</p>
      )}
    </div>
  </div>
);

interface ReferralStatsRowProps {
  invited: number;
  completed: number;
  earned: number;
  currency: string;
  loading?: boolean;
}

export const ReferralStatsRow: React.FC<ReferralStatsRowProps> = ({ invited, completed, earned, currency, loading }) => (
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
    <StatCard
      label="Drivers invited"
      value={invited}
      loading={loading}
      iconBg="bg-blue-50"
      icon={
        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      }
    />
    <StatCard
      label="Completed first delivery"
      value={completed}
      loading={loading}
      iconBg="bg-emerald-50"
      icon={
        <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      }
    />
    <StatCard
      label="Total earned"
      value={formatMoney(earned, currency)}
      loading={loading}
      iconBg="bg-amber-50"
      icon={
        <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      }
    />
  </div>
);
