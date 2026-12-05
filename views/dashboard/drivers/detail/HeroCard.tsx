import React from 'react';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import CopyButton from '../../../../components/common/CopyButton';
import { getStatusColor, getStatusDot, getVehicleIcon, getVehicleLabel } from '../components/DriverHelpers';
import { driverStatusLabel } from '../../../../services/driverStatus';
import type { ApiDriver } from '../../../../services/drivers';
import { fullName, formatDate, formatRelative } from './formatters';

interface HeroCardProps {
  driver: ApiDriver;
  avatarUrl?: string;
}

const HeroCard: React.FC<HeroCardProps> = ({ driver, avatarUrl }) => {
  const displayName = fullName(driver);
  const statusBadgeCls = getStatusColor(driver.status);
  // `joined_date` can be null (never-set) — `new Date(null)` silently renders as
  // "Jan 1, 1970", so guard it (and any invalid date) down to an em dash.
  const joinedDate = driver.joined_date ? new Date(driver.joined_date) : null;
  const joinedLabel = joinedDate && !Number.isNaN(joinedDate.getTime()) ? formatDate(joinedDate) : '—';
  const stats = {
    rating: Number(driver.rating) || 0,
    onTime: driver.on_time_rate,
    acceptance: driver.acceptance_rate,
    deliveries: driver.completed_deliveries,
    activeOrders: driver.active_orders,
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mb-4 dark:bg-slate-800/60 dark:border-slate-700 dark:shadow-none">
      <div className="p-6 flex items-start gap-5">
        <ProfileAvatar name={displayName} avatar={avatarUrl} size="lg" className="rounded-2xl shadow-sm shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 mb-1">
            <h1 className="text-[22px] font-bold text-gray-900 dark:text-slate-100">{displayName}</h1>
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full uppercase ${statusBadgeCls}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${getStatusDot(driver.status)}`} />
              {driverStatusLabel(driver.status)}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full text-gray-700 bg-gray-50 border border-gray-200 dark:text-slate-200 dark:bg-slate-700/50 dark:border-slate-600">
              {getVehicleIcon(driver.vehicle.type, 'w-3 h-3')}
              {getVehicleLabel(driver.vehicle.type)}
              {driver.vehicle.plate && <span className="text-gray-400 ml-0.5 dark:text-slate-500">· {driver.vehicle.plate}</span>}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-gray-500 dark:text-slate-400">
            {driver.email && (
              <a href={`mailto:${driver.email}`} className="inline-flex items-center gap-1.5 hover:text-[#2548AB] transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                {driver.email}
              </a>
            )}
            {driver.email && <CopyButton value={driver.email} label="Copy email address" className="-ml-3" />}
            {driver.phone && (
              <a href={`tel:${driver.phone}`} className="inline-flex items-center gap-1.5 hover:text-[#2548AB] transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                {driver.phone}
              </a>
            )}
            {driver.phone && <CopyButton value={driver.phone} label="Copy phone number" className="-ml-3" />}
            <span className="inline-flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
              Joined {joinedLabel}
            </span>
            {driver.last_seen_at && (
              <span className="inline-flex items-center gap-1.5" title="Last device contact (GPS ping or heartbeat)">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Last seen {formatRelative(new Date(driver.last_seen_at))}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-gray-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-x divide-gray-100 dark:border-slate-700 dark:divide-slate-700">
        <StatCell label="Rating" value={stats.rating > 0 ? stats.rating.toFixed(1) : '-'} iconColor="text-amber-500">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
        </StatCell>
        <StatCell label="Deliveries" value={String(stats.deliveries)} iconColor="text-blue-500">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1" /></svg>
        </StatCell>
        <StatCell label="On-time" value={`${stats.onTime}%`} iconColor="text-emerald-500">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </StatCell>
        <StatCell label="Acceptance" value={`${stats.acceptance}%`} iconColor="text-violet-500">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </StatCell>
        <StatCell label="Active orders" value={String(stats.activeOrders)} iconColor="text-rose-500">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
        </StatCell>
      </div>
    </div>
  );
};

const StatCell: React.FC<{ label: string; value: string; iconColor: string; children: React.ReactNode }> = ({ label, value, iconColor, children }) => (
  <div className="px-5 py-4">
    <div className="flex items-center gap-2 mb-1">
      <span className={iconColor}>{children}</span>
      <p className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase dark:text-slate-500">{label}</p>
    </div>
    <p className="text-[18px] font-bold text-gray-900 dark:text-slate-100">{value}</p>
  </div>
);

export default HeroCard;
