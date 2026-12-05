import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { resolveDriverAvatarUrl, type ApiDriver } from '../../../../services/drivers';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../components/common/DriverRating';
import { getVehicleIcon } from '../../drivers/components/DriverHelpers';
import { driverStatusBadgeClass, driverStatusDotClass, driverStatusLabel } from '../../../../services/driverStatus';

/* "Active" here means on duty and working or ready to — online (or its legacy
   spelling) and busy. Idle drivers are excluded on purpose: they have gone
   quiet. Colours and words come from the shared presence vocabulary. */
const ACTIVE_STATUSES = new Set(['online', 'available', 'busy']);
const styleFor = (status: string) => ({
  dot: driverStatusDotClass(status),
  label: driverStatusLabel(status),
  badge: driverStatusBadgeClass(status),
});

export const ActiveDrivers: React.FC<{ drivers: ApiDriver[]; isLoading?: boolean }> = ({ drivers, isLoading = false }) => {
  const navigate = useNavigate();
  // Count from the FULL active set; only the rendered rows are capped at 5.
  const activeAll = drivers.filter(d => ACTIVE_STATUSES.has(d.status));
  const active = activeAll.slice(0, 5);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-[#2548AB]/[0.03]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div>
            <h2 className="text-[14px] font-bold text-gray-900">Drivers</h2>
            <p className="text-[11px] text-gray-400 font-normal mt-0.5">{activeAll.filter(d => d.status === 'busy').length} delivering now, {activeAll.length} on duty</p>
          </div>
        </div>
        <Link
          to="/dashboard/drivers"
          className="text-xs font-medium text-[#2548AB] hover:text-[#1a3278] flex items-center gap-1 transition-colors"
        >
          View all{' '}
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      </div>

      {/* Driver list */}
      <div className="flex-1 divide-y divide-gray-200">
        {isLoading ? (
          <div className="px-5 py-6 text-center">
            <p className="text-xs text-gray-400">Loading drivers…</p>
          </div>
        ) : active.length > 0 ? (
          active.map((driver) => {
            const style = styleFor(driver.status);
            return (
              <div
                key={driver.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/dashboard/drivers/${driver.id}`)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/dashboard/drivers/${driver.id}`); } }}
                className="px-5 py-3 flex items-center gap-3 hover:bg-gray-50/50 transition-colors cursor-pointer"
              >
                {/* Avatar + status dot */}
                <div className="relative flex-shrink-0">
                  {/* Resolve the relative `/storage/...` avatar_url to an absolute
                      URL (same helper the Orders driver column uses) so the photo
                      loads off the API host instead of 404-ing against the SPA
                      origin and falling back to initials. */}
                  <ProfileAvatar name={driver.name} avatar={resolveDriverAvatarUrl(driver.avatar_url) ?? undefined} size="sm" />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${style.dot}`}
                  />
                </div>

                {/* Name + meta */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-[13px] font-normal text-gray-900 truncate">
                      {driver.name}
                    </p>
                    <span
                      className={`text-[10px] font-normal tracking-wide px-1.5 py-0.5 rounded ${style.badge}`}
                    >
                      {style.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="flex items-center gap-1 text-xs text-gray-400">
                      <span className="text-gray-400 shrink-0">{getVehicleIcon(driver.vehicle.type, 'w-3.5 h-3.5')}</span>
                      {driver.vehicle.model}
                    </span>
                    {driver.active_orders > 0 && (
                      <>
                        <span className="text-gray-200">|</span>
                        <span className="text-xs text-gray-400">
                          {driver.active_orders} active order
                          {driver.active_orders !== 1 ? 's' : ''}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Rating */}
                {driver.rating > 0
                  ? <DriverRating rating={driver.rating} className="flex-shrink-0" />
                  : <span className="flex-shrink-0 text-[11px] text-gray-400">—</span>}
              </div>
            );
          })
        ) : (
          <div className="px-5 py-6 text-center">
            <p className="text-xs text-gray-500">No drivers currently active.</p>
          </div>
        )}
      </div>
    </div>
  );
};
