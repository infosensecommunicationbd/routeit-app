import React from 'react';
import { StatusFilter } from '../constants';
import { SupportTicketStatus } from '../../../../data/mockDashboardData';

interface StatusFilterBarProps {
  statusFilterItems: Array<{ value: StatusFilter; label: string; count: number; dotColor: string }>;
  statusFilter: SupportTicketStatus[];
  setStatusFilter: (value: SupportTicketStatus[]) => void;
  onCreateTicket: () => void;
}

export const StatusFilterBar: React.FC<StatusFilterBarProps> = ({
  statusFilterItems,
  statusFilter,
  setStatusFilter,
  onCreateTicket,
}) => {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <button
        onClick={onCreateTicket}
        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2548AB] text-white text-[12px] font-semibold rounded-lg hover:bg-[#1e3d8f] transition-colors shadow-sm"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Add support ticket
      </button>
      <div className="flex items-center gap-1.5 bg-white rounded-lg border border-gray-200 p-1 shadow-sm">
        {statusFilterItems.map(({ value, label, count, dotColor }) => {
          const isActive = value === 'all'
            ? statusFilter.length === 0
            : statusFilter.length === 1 && statusFilter[0] === value;
          return (
            <button
              key={value}
              onClick={() => setStatusFilter(value === 'all' ? [] : [value as SupportTicketStatus])}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-[#2548AB] text-white shadow-sm'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
              }`}
            >
              {dotColor && (
                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white' : dotColor}`} />
              )}
              {label}
              <span className={`text-[11px] font-semibold ${isActive ? 'text-white/80' : 'text-gray-400'}`}>{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
