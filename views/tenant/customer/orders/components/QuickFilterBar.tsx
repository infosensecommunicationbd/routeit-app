import React from 'react';
import { QUICK_FILTERS } from '../constants';
import type { QuickFilterKey } from '../types';

interface QuickFilterBarProps {
  quickFilter: QuickFilterKey;
  quickFilterCounts: Record<QuickFilterKey, number>;
  onChange: (key: QuickFilterKey) => void;
}

export const QuickFilterBar: React.FC<QuickFilterBarProps> = ({ quickFilter, quickFilterCounts, onChange }) => (
  // Visual chrome matches the merchant OrdersToolbar tab switcher
  // (rounded-xl pill container, p-1 inner padding, gap-0.5 between
  // chips) so the two surfaces read identically. Counts use the same
  // pill-inside-pill treatment as merchant tabs.
  <div className="bg-white rounded-xl border border-gray-200/80 p-1 inline-flex gap-0.5">
    {QUICK_FILTERS.map((f) => {
      const isActive = quickFilter === f.key;
      const count = quickFilterCounts[f.key];
      return (
        <button
          key={f.key}
          type="button"
          onClick={() => onChange(f.key)}
          className={`px-3.5 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-200 inline-flex items-center gap-1.5 ${
            isActive
              ? 'bg-[#2548AB] text-white shadow-sm'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          }`}
        >
          {f.dot && (
            <span className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-white/80' : f.dot}`} />
          )}
          <span>{f.label}</span>
          <span className={`ml-1.5 text-[11px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'}`}>
            {count}
          </span>
        </button>
      );
    })}
  </div>
);
