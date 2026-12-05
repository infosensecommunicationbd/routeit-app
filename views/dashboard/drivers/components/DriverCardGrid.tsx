import React from 'react';
import type { Driver } from '../../../../data/mockDashboardData';
import { getStatusColor, getStatusDot, getDocStatus, getVehicleIcon, getVehicleLabel } from './DriverHelpers';
import { driverStatusLabel } from '../../../../services/driverStatus';
import { formatMoney } from '../../../../utils/money';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../components/common/DriverRating';
import { KebabMenu } from '../../../../components/common/KebabMenu';
import EmptyState from '../../../../components/common/EmptyState';
import { canDo } from '../../layout/permissions';

interface StatusFilter {
  value: string;
  label: string;
  count: number;
  dotColor: string;
}

interface DriverCardGridProps {
  drivers: Driver[];
  driverStatuses: Record<string, Driver['status']>;
  selectedDriverIds: string[];
  hiddenFields: Set<string>;
  onSelectDriver: (d: Driver) => void;
  onToggleSelection: (id: string) => void;
  onAction: (action: 'assign' | 'message' | 'block' | 'unblock', ids: string[]) => void;
  /** Route to the driver's detail page - table row's "View details" action. */
  onViewDetails?: (d: Driver) => void;
  /** Route to the driver edit form - table row's "Edit" action. */
  onEdit?: (d: Driver) => void;
  /** Move the driver to trash - table row's "Delete" action. */
  onDelete?: (d: Driver) => void;
}

export const DriverCardGrid: React.FC<DriverCardGridProps> = ({
  drivers, driverStatuses, selectedDriverIds, hiddenFields,
  onSelectDriver, onToggleSelection, onAction,
  onViewDetails, onEdit, onDelete,
}) => {
  const { currency } = useMerchantBrand();
  return (
  <>
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {drivers.map((driver) => {
        const status = driverStatuses[driver.id] || driver.status;
        const docs = getDocStatus(driver.documents, driver.vehicle?.type);
        // Submitted count + review-state colour — see DriverColumns for why.
        const docsTone = docs.verified === docs.total
          ? 'text-emerald-700 bg-emerald-50'
          : docs.submitted > 0
            ? 'text-amber-700 bg-amber-50'
            : 'text-gray-600 bg-gray-100';
        const isSelected = selectedDriverIds.includes(driver.id);
        const showDriver = !hiddenFields.has('driver');
        const showStatus = !hiddenFields.has('status');
        const showVehicle = !hiddenFields.has('vehicle');
        const showRating = !hiddenFields.has('rating');
        const showOnTime = !hiddenFields.has('on_time');
        const showAccept = !hiddenFields.has('accept');
        const showDeliveries = !hiddenFields.has('deliveries');
        const showToday = !hiddenFields.has('today_earnings');
        const showDocs = !hiddenFields.has('docs');
        const showIdentity = showDriver || showVehicle;
        const showMetrics = showRating || showOnTime || showAccept;
        const showSummary = showDeliveries || showToday || showDocs;
        return (
          <div key={driver.id} className={`group bg-white rounded-xl border shadow transition-all duration-200 overflow-hidden cursor-pointer ${isSelected ? 'border-blue-300 ring-1 ring-blue-200' : 'border-gray-200 hover:shadow-md hover:border-gray-300'}`} onClick={() => onSelectDriver(driver)}>
            <div className={`h-0.5 w-full ${getStatusDot(status)}`} />
            <div className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="min-w-0">
                  {showIdentity && (
                    <div className="flex items-center gap-2.5">
                      {showDriver && (
                        <div className="relative shrink-0">
                          <ProfileAvatar name={driver.name} avatar={driver.avatar} size="md" />
                          <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${getStatusDot(status)}`} />
                        </div>
                      )}
                      <div className="min-w-0">
                        {showDriver && (
                          <p className="font-semibold text-gray-900 text-[11px] truncate" data-no-sentence-case="true">{driver.name}</p>
                        )}
                        {showVehicle && (
                          <div className={`flex items-center gap-1.5 ${showDriver ? 'mt-0.5' : ''}`}>
                            <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                              {getVehicleIcon(driver.vehicle.type, 'w-3 h-3')}
                              <span>{getVehicleLabel(driver.vehicle.type)}</span>
                            </span>
                            <span className="text-[11px] text-gray-300">|</span>
                            <span className="text-xs text-gray-500">{driver.vehicle.plate}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {driver.isBlocked && (
                    <span className="text-[11px] font-semibold tracking-wider px-2 py-0.5 rounded-full text-rose-700 bg-rose-50 border border-rose-200">Blocked</span>
                  )}
                  {showStatus && <span className={`text-[11px] font-semibold tracking-wider px-2 py-0.5 rounded-full ${getStatusColor(status)}`}>{driverStatusLabel(status)}</span>}
                  <input type="checkbox" checked={isSelected} onClick={e => e.stopPropagation()} onChange={() => onToggleSelection(driver.id)} className="cursor-pointer" />
                </div>
              </div>
              {showMetrics && (
                <div className="mb-3 flex items-center gap-3 text-[11px]">
                  {showRating && (
                    driver.rating > 0 ? <DriverRating rating={driver.rating} /> : <span className="text-gray-400">—</span>
                  )}
                  {showRating && (showOnTime || showAccept) && <span className="text-gray-300">|</span>}
                  {showOnTime && (
                    <span><span className="font-semibold text-emerald-600">{driver.onTimeRate}%</span> <span className="text-gray-400">on-time</span></span>
                  )}
                  {showOnTime && showAccept && <span className="text-gray-300">|</span>}
                  {showAccept && (
                    <span><span className="font-semibold text-blue-600">{driver.acceptanceRate}%</span> <span className="text-gray-400">accept</span></span>
                  )}
                </div>
              )}
              {showSummary && (
                <div className="flex items-center justify-between text-[11px] text-gray-500 py-2 px-2.5 bg-gray-100/70 rounded-lg">
                  {showDeliveries ? (
                    <span className="flex items-center gap-1"><span className="font-medium text-gray-700">{driver.completedDeliveries.toLocaleString()}</span> deliveries</span>
                  ) : <span />}
                  {showToday ? (
                    <span className="flex items-center gap-1"><span className="font-medium text-gray-700">{formatMoney(driver.earnings.today, currency)}</span> today</span>
                  ) : <span />}
                  {showDocs ? (
                    <span
                      className={`font-medium px-1.5 py-0.5 rounded ${docsTone}`}
                      title={`${docs.submitted} of ${docs.total} documents submitted · ${docs.verified} verified`}
                    >{docs.submitted}/{docs.total} docs</span>
                  ) : <span />}
                </div>
              )}
              <div className="mt-3 flex items-center gap-2">
                {canDo('dispatchOrder') && <button onClick={e => { e.stopPropagation(); onAction('assign', [driver.id]); }} className="flex-1 flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg text-[#2548AB] bg-blue-50 border border-blue-200 hover:bg-blue-100">Assign</button>}
                <button onClick={e => { e.stopPropagation(); onAction('message', [driver.id]); }} className="flex-1 flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg text-gray-600 bg-gray-50 border border-gray-200 hover:bg-gray-100">Message</button>
                {!canDo('reviewDriver') ? null : driver.isBlocked ? (
                  <button onClick={e => { e.stopPropagation(); onAction('unblock', [driver.id]); }} className="flex-1 flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100">Unblock</button>
                ) : (
                  <button onClick={e => { e.stopPropagation(); onAction('block', [driver.id]); }} className="flex-1 flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100">Block</button>
                )}
                {/* More-actions kebab - parity with the table row's
                    "View details / Edit / Delete" actions so card view
                    isn't a feature-poor cousin. */}
                <span onClick={(e) => e.stopPropagation()}>
                  <KebabMenu
                    title="More actions"
                    items={[
                      ...(onViewDetails ? [{
                        label: 'View details',
                        icon: <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
                        onClick: () => onViewDetails(driver),
                      }] : []),
                      ...(onEdit ? [{
                        label: 'Edit',
                        icon: <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>,
                        onClick: () => onEdit(driver),
                      }] : []),
                      ...(onDelete ? [{
                        label: 'Delete',
                        icon: <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>,
                        variant: 'danger' as const,
                        onClick: () => onDelete(driver),
                      }] : []),
                    ]}
                  />
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
    {drivers.length === 0 && (
      <EmptyState
        className="py-16"
        message="No drivers found"
        hint="Try adjusting your search or filters"
        icon={
          <svg className="w-10 h-10 text-gray-300 dark:text-slate-600 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
        }
      />
    )}
  </>
  );
};
