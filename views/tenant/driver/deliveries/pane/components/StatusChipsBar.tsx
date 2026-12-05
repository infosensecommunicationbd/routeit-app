import React from 'react';
import type { Delivery } from '../../../../../../data/mockDashboardData';
import { DateRangePicker } from '../../../../../dashboard/orders/components/DateRangePicker';
import type { StatusChip } from '../types';

interface StatusChipsBarProps {
  statusChips: StatusChip[];
  selectedStatus: Delivery['status'] | 'all';
  onSelectStatus: (value: 'all' | Delivery['status']) => void;
  dateStart: string;
  dateEnd: string;
  today: string;
  onDateStartChange: (date: string) => void;
  onDateEndChange: (date: string) => void;
  viewToggle?: React.ReactNode;
}

const StatusChipsBar: React.FC<StatusChipsBarProps> = ({
  statusChips,
  selectedStatus,
  onSelectStatus,
  dateStart,
  dateEnd,
  today,
  onDateStartChange,
  onDateEndChange,
  viewToggle,
}) => {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 shrink-0">
      {/* flex-wrap so the full-lifecycle chip set folds onto a second line on a
          narrow screen instead of pushing the row into a horizontal scroll. */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white rounded-lg border border-gray-200 p-1 shadow-sm mr-auto">
        {statusChips.map(({ value, label, count, dotColor }) => {
          const isActive = selectedStatus === value;
          return (
            <button
              key={value}
              onClick={() => onSelectStatus(value)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-medium transition-all duration-200 ${
                isActive ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
              }`}
            >
              {dotColor && (
                <span className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-white/80' : dotColor}`} />
              )}
              {label}
              <span className={`text-[11px] font-bold ${isActive ? 'text-white/70' : 'text-gray-400'}`}>{count}</span>
            </button>
          );
        })}
      </div>

      <DateRangePicker
        dateFrom={dateStart}
        dateTo={dateEnd}
        onApply={(from, to) => {
          if (from && to) { onDateStartChange(from); onDateEndChange(to); }
          else { onDateStartChange(today); onDateEndChange(today); }
        }}
      />
      {viewToggle}
    </div>
  );
};

export default StatusChipsBar;
