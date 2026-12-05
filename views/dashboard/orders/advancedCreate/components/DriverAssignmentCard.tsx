import React from 'react';
import ProfileAvatar from '../../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../../components/common/DriverRating';
import { inputClass, labelClass, segmentedTrackClass, segmentedButtonClass, vehicleIconMap, vehicleOptions, manualDriverStatusOptions } from '../constants';
import { getDriverStatusDotClass, getDriverStatusBadgeClass } from '../helpers';
import { driverStatusLabel } from '../../../../../services/driverStatus';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';
import type { OrderType } from '../types';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Driver assignment card — auto / manual / don't-assign toggle, vehicle
// preference, driver search + status filters, and the recommended / manual
// roster. OptionsStep renders it behind its !isStorePickup gate. `orderType`
// tunes the hint copy: for scheduled orders Auto assigns at release time
// (the scheduled:release cron), not at creation.
export const DriverAssignmentCard: React.FC<{
  drivers: WizardGroups['drivers'];
  isCustomerMode: boolean;
  orderType: OrderType;
}> = ({ drivers, isCustomerMode, orderType }) => {
  const isScheduled = orderType === 'scheduled';
  const {
    assignmentDrivers,
    driversLoading, driversError,
    loadWizardDrivers, driversFetchedRef,
    driverAssignment, setDriverAssignment,
    selectedDriverId, setSelectedDriverId,
    driverSearch, setDriverSearch,
    manualDriverStatusFilter, setManualDriverStatusFilter,
    vehicleType, setVehicleType,
    formatDriverDistance,
    recommendedDrivers, manualDrivers, activeDriver,
  } = drivers;
  return (
    <div className="rounded-2xl border border-gray-300 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/60">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <h3 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">Driver assignment</h3>
            <p className="text-[11px] font-medium text-gray-700 dark:text-slate-300">{driverAssignment === 'none' ? 'Assign later' : driverAssignment === 'auto' && isScheduled ? 'Auto at scheduled time' : activeDriver ? activeDriver.name : 'No driver selected'}</p>
          </div>
        </div>
        {!isCustomerMode && (
          <div className={`${segmentedTrackClass} grid-cols-3`}>
            {(['auto', 'manual', 'none'] as const).map((modeOption) => (
              <button
                key={modeOption}
                type="button"
                onClick={() => {
                  setDriverAssignment(modeOption);
                  if (modeOption === 'manual' && !selectedDriverId) {
                    setSelectedDriverId(manualDrivers[0]?.id ?? assignmentDrivers[0]?.id ?? '');
                  }
                }}
                className={`${segmentedButtonClass} ${
                  driverAssignment === modeOption ? 'bg-white text-[#2548AB] shadow-sm dark:bg-blue-600 dark:!text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {modeOption === 'auto' ? 'Auto' : modeOption === 'manual' ? 'Manual' : "Don't assign"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 space-y-2">
        {/* Vehicle preference + driver search + driver list
            are all hidden in Auto mode. The vehicle filters
            and the multi-driver list both imply "pick one"
            UX — but in Auto the dispatcher cannot pick;
            auto-dispatch decides. Showing those controls
            confused the user ("what's the point of
            showing them"). Auto now collapses to a single
            "Recommended driver" card and a hint that the
            full roster is available under Manual. */}
        {driverAssignment === 'manual' && (
          <div>
            <label className={labelClass}>Vehicle preference</label>
            <div className="flex flex-wrap gap-1.5">
              {vehicleOptions.map((option) => {
                const Icon = vehicleIconMap[option.value];
                const isActive = vehicleType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setVehicleType(isActive ? null : option.value)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      isActive
                        ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:border-slate-500'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {option.label}
                  </button>
                );
              })}
            </div>
            {vehicleType && (
              <p className="mt-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                Showing only drivers with a matching vehicle.
              </p>
            )}
          </div>
        )}
        {driverAssignment === 'manual' && (
          <>
            <div className="relative">
              <svg className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={driverSearch}
                onChange={(event) => setDriverSearch(event.target.value)}
                placeholder="Search…"
                className={`${inputClass} pl-8`}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {manualDriverStatusOptions.map((option) => {
                const isActive = manualDriverStatusFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setManualDriverStatusFilter(option.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold transition ${
                      isActive
                        ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB]'
                        : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:border-slate-500'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {driverAssignment === 'none' || (driverAssignment === 'auto' && isScheduled) ? (
          /* No roster here. "Don't assign" skips driver selection by
             design; Auto + scheduled deliberately shows NO recommended
             driver — who's available now says nothing about the scheduled
             slot, and no driver is pinned at create (the scheduled:release
             cron picks from whoever is available shortly before). */
          <div className="rounded-lg border border-slate-100 bg-slate-50/50 px-3 py-3 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
            {driverAssignment === 'auto'
              ? 'A driver will be picked automatically shortly before the scheduled time, based on who is available then. To lock in a specific driver now, switch to Manual.'
              : isScheduled
                ? 'No driver will be assigned. The order is released at the scheduled time and waits on the orders board until you assign a driver.'
                : 'No driver will be assigned now. The order stays unassigned so you can pick a driver from the orders board at any time.'}
          </div>
        ) : (
        <div className="max-h-80 space-y-1 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50/50 p-1 dark:border-slate-700 dark:bg-slate-900/40">
          {/* Auto mode shows only the top-recommended driver
              (a single card, not a list) — every other
              driver in Auto is unselectable so listing them
              just clutters the panel. Manual mode shows the
              full filtered roster. */}
          {(driverAssignment === 'manual' ? manualDrivers : recommendedDrivers.slice(0, 1)).length === 0 ? (
            <div className="px-3 py-4 text-center text-[11px] text-slate-500 dark:text-slate-400">
              {driversLoading ? (
                'Loading drivers…'
              ) : driversError ? (
                <div className="flex flex-col items-center gap-2">
                  <span>Could not load drivers: {driversError}</span>
                  <button
                    type="button"
                    onClick={() => { driversFetchedRef.current = true; void loadWizardDrivers(); }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-500 dark:hover:bg-slate-700"
                  >
                    <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                    Retry
                  </button>
                </div>
              ) : assignmentDrivers.length === 0 ? (
                'No assignable drivers - a driver must be verified and not blocked before they can take orders. Add or verify drivers from the Drivers page.'
              ) : driverAssignment === 'manual' ? (
                'No drivers match the current filters.'
              ) : (
                'No online drivers right now - switch to Manual to pick an offline driver.'
              )}
            </div>
          ) : (
            (driverAssignment === 'manual' ? manualDrivers : recommendedDrivers.slice(0, 1)).map((driver, idx) => {
              const isSelected = driverAssignment === 'manual' ? selectedDriverId === driver.id : idx === 0;
              const statusColor = getDriverStatusDotClass(driver.status);
              const isOffline = driver.status === 'offline';
              // Live straight-line km-to-pickup (ranking heuristic) wins
              // over the driver record's stale distance string. Falls back
              // to whatever the API reported when we don't have a coord.
              const distanceLabel = formatDriverDistance(driver) || driver.distance || '-';
              return (
                <button
                  key={driver.id}
                  type="button"
                  onClick={() => {
                    if (driverAssignment === 'manual') setSelectedDriverId(driver.id);
                  }}
                  className={`w-full rounded-lg px-2 py-2 text-left transition ${
                    isSelected
                      ? 'border-2 border-[#2548AB] bg-[#2548AB]/5 shadow-sm dark:border-blue-400 dark:bg-blue-500/15'
                      : 'border-2 border-transparent hover:bg-white/80 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className="relative shrink-0">
                      <ProfileAvatar name={driver.name} avatar={driver.avatar} size="xs" />
                      <span className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-[1.5px] border-white dark:border-slate-900 ${statusColor}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <p className="text-[12px] font-bold text-slate-900 dark:text-slate-100 truncate" data-no-sentence-case="true">{driver.name}</p>
                        {isSelected && driverAssignment === 'auto' && !isOffline && (
                          <span className="shrink-0 rounded bg-[#2548AB]/8 px-1 py-px text-[8px] font-bold text-[#2548AB] dark:bg-blue-500/30 dark:text-white">Recommended</span>
                        )}
                        {isSelected && driverAssignment === 'auto' && isOffline && (
                          <span className="shrink-0 rounded bg-gray-100 px-1 py-px text-[8px] font-bold text-gray-600 dark:bg-slate-600 dark:text-white">Offline</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-700 dark:text-slate-300">
                        <DriverRating rating={driver.rating} />
                        <span className="text-slate-500 dark:text-slate-500">·</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{distanceLabel}</span>
                        <span className="text-slate-500 dark:text-slate-500">·</span>
                        <span className={`rounded px-1 py-px font-semibold ${
                          driver.activeOrders === 0
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-100'
                            : driver.activeOrders < 3
                              ? 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-100'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-400/20 dark:text-amber-100'
                        }`}>
                          {driver.activeOrders} active
                        </span>
                        <span className="text-slate-500 dark:text-slate-500">·</span>
                        <span className={`font-semibold ${driver.onTimeRate >= 95 ? 'text-emerald-700 dark:text-emerald-300' : driver.onTimeRate >= 85 ? 'text-slate-700 dark:text-slate-200' : 'text-rose-600 dark:text-rose-300'}`}>
                          {driver.onTimeRate}% on-time
                        </span>
                        <span className="text-slate-500 dark:text-slate-500">·</span>
                        <span className="truncate font-medium text-slate-700 dark:text-slate-300">{driver.vehicle}</span>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[8px] font-semibold ${getDriverStatusBadgeClass(driver.status)}`}>
                      {driverStatusLabel(driver.status)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
        )}
        {driverAssignment === 'auto' && !isScheduled && !driversLoading && !driversError && assignmentDrivers.length > 1 && (
          <p className="px-1 text-[12px] text-slate-500 dark:text-slate-400">
            Auto-assign picks the best match for this order. Switch to <span className="font-semibold text-slate-700 dark:text-slate-200">Manual</span> to choose a specific driver from the full roster.
          </p>
        )}
      </div>
    </div>
  );
};

export default DriverAssignmentCard;
