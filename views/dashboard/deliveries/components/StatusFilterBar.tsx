import React from 'react';
import type { Delivery } from '../../../../data/mockDashboardData';
import type { SelectedStatus } from '../main/types';
import { ORDER_STATUS_LABELS, orderStatusBadge } from '../../../../services/orderStatus';

interface StatusFilterBarProps {
  deliveries: Delivery[];
  selectedStatus: SelectedStatus;
  onStatusChange: (status: SelectedStatus) => void;
}

const StatusFilterBar: React.FC<StatusFilterBarProps> = ({
  deliveries,
  selectedStatus,
  onStatusChange,
}) => {
  // The dispatch board only ever loads LIVE deliveries (terminal + store-pickup
  // orders are filtered out at fetch time), so the chips cover just the active
  // lifecycle — there's no Delivered / Failed bucket to switch to here.
  const activeCount = deliveries.filter(d => ['pending', 'assigned', 'picked_up', 'in_transit'].includes(d.status)).length;
  const pendingCount = deliveries.filter(d => d.status === 'pending').length;
  const assignedCount = deliveries.filter(d => d.status === 'assigned').length;
  const pickedUpCount = deliveries.filter(d => d.status === 'picked_up').length;
  const inTransitCount = deliveries.filter(d => d.status === 'in_transit').length;

  // Real-status chips source their dot from the canonical status palette so a
  // bucket reads the same hue + word as every other surface. The synthetic
  // "Active" bucket spans the live statuses, so it keeps a plain accent dot.
  const statusFilters: Array<{ value: SelectedStatus; label: string; count: number; dotColor: string }> = [
    { value: 'active', label: 'Active', count: activeCount, dotColor: 'bg-blue-500' },
    { value: 'pending', label: ORDER_STATUS_LABELS.pending, count: pendingCount, dotColor: orderStatusBadge('pending').dot },
    { value: 'assigned', label: ORDER_STATUS_LABELS.assigned, count: assignedCount, dotColor: orderStatusBadge('assigned').dot },
    { value: 'picked_up', label: ORDER_STATUS_LABELS.picked_up, count: pickedUpCount, dotColor: orderStatusBadge('picked_up').dot },
    { value: 'in_transit', label: ORDER_STATUS_LABELS.in_transit, count: inTransitCount, dotColor: orderStatusBadge('in_transit').dot },
  ];

  return (
    <div className="mb-2">
      {/* Status filter chips.
       *
       * The row scrolls sideways rather than wrapping. Sharing the width with
       * the live-tracking panel used to squeeze it until the labels broke
       * mid-phrase — "Driver / assigned" over two lines, "On / the / way" over
       * three — which made a tidy row of chips read as a broken layout. Each
       * chip is now nowrap and non-shrinking, so they keep their shape and the
       * strip scrolls when there is not enough room. */}
      <div className="flex items-center gap-1.5 bg-white rounded-lg border border-gray-200 p-1 shadow-sm flex-wrap">
        {statusFilters.map(({ value, label, count, dotColor }) => {
          const isActive = selectedStatus === value;
          return (
            <button
              key={value}
              onClick={() => onStatusChange(value)}
              title={`${label} — ${count}`}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-md text-[11px] font-medium transition-colors duration-200 ${
                isActive
                  ? 'bg-[#2548AB] text-white shadow-sm'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
              }`}
            >
              {dotColor && (
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isActive ? 'bg-white/80' : dotColor}`} />
              )}
              {label}
              {/* The count sits in its own pill so it reads as a number
                  attached to the bucket rather than the last word of it. */}
              <span
                className={`ml-0.5 min-w-[1.25rem] rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  isActive ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default StatusFilterBar;
