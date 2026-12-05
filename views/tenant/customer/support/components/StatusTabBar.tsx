import React from 'react';
import type { StatusFilter } from '../types';

interface StatusTabBarProps {
  statusTabs: Array<{ value: StatusFilter; label: string; count: number; dotColor: string }>;
  statusFilter: StatusFilter;
  setStatusFilter: (value: StatusFilter) => void;
  onCreate: () => void;
}

export const StatusTabBar: React.FC<StatusTabBarProps> = ({ statusTabs, statusFilter, setStatusFilter, onCreate }) => {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {/* Add button sits at the very left to match every other "Add"
          surface across the app; the status pills follow it. */}
      <button
        onClick={onCreate}
        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2548AB] text-white text-[12px] font-semibold rounded-lg hover:bg-[#1e3d8f] transition-colors shadow-sm"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Add support ticket
      </button>
      <div className="flex items-center gap-1.5 bg-white rounded-lg border border-gray-200 p-1 shadow-sm flex-wrap">
        {statusTabs.map(({ value, label, count, dotColor }) => {
          const isActive = statusFilter === value;
          return (
            <button
              key={value}
              onClick={() => setStatusFilter(value)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-medium transition-all duration-200 ${
                isActive ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
              }`}
            >
              {dotColor && <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white' : dotColor}`} />}
              {label}
              <span className={`text-[11px] font-semibold ${isActive ? 'text-white/80' : 'text-gray-400'}`}>{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
