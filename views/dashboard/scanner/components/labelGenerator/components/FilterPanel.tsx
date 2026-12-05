import React from 'react';
import {
  FILTER_STYLES,
  MultiSelectDropdown,
} from '../../../../../../components/common/FilterDropdown';
import {
  STATUS_OPTIONS,
  PAYMENT_OPTIONS,
  PRIORITY_OPTIONS,
  TYPE_OPTIONS,
  PRINT_STATUS_OPTIONS,
} from '../constants';
import type { LabelFilters } from '../types';

interface FilterPanelProps {
  filters: LabelFilters;
  setFilters: (f: LabelFilters) => void;
  statusCounts: Record<string, number>;
  printStatusCounts: { printed: number; not_printed: number };
}

export const FilterPanel: React.FC<FilterPanelProps> = ({ filters, setFilters, statusCounts, printStatusCounts }) => {
  return (
    <div className={FILTER_STYLES.panel}>
      <div className={`${FILTER_STYLES.grid} grid-cols-2 sm:grid-cols-3 lg:grid-cols-6`}>
        <MultiSelectDropdown
          label="Print status"
          selected={filters.printStatus}
          options={PRINT_STATUS_OPTIONS.map(s => ({ ...s, count: printStatusCounts[s.value as keyof typeof printStatusCounts] || 0 }))}
          onChange={(v) => setFilters({ ...filters, printStatus: v })}
          placeholder="All"
          allLabel="All"
        />
        <MultiSelectDropdown
          label="Status"
          selected={filters.status}
          options={STATUS_OPTIONS.map(s => ({ ...s, count: statusCounts[s.value] || 0 }))}
          onChange={(v) => setFilters({ ...filters, status: v })}
          placeholder="All statuses"
          allLabel="All statuses"
        />
        <MultiSelectDropdown
          label="Delivery type"
          selected={filters.deliveryType}
          options={TYPE_OPTIONS}
          onChange={(v) => setFilters({ ...filters, deliveryType: v })}
          placeholder="All types"
          allLabel="All types"
        />
        <MultiSelectDropdown
          label="Payment"
          selected={filters.paymentMethod}
          options={PAYMENT_OPTIONS}
          onChange={(v) => setFilters({ ...filters, paymentMethod: v })}
          placeholder="All methods"
          allLabel="All methods"
        />
        <MultiSelectDropdown
          label="Priority"
          selected={filters.priority}
          options={PRIORITY_OPTIONS}
          onChange={(v) => setFilters({ ...filters, priority: v })}
          placeholder="All"
          allLabel="All"
        />
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Total amount</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="Min"
              value={filters.amountMin}
              onChange={(e) => setFilters({ ...filters, amountMin: e.target.value })}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12px] text-gray-800 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-1 focus:ring-[#2548AB]/30"
            />
            <span className="text-gray-400">–</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="Max"
              value={filters.amountMax}
              onChange={(e) => setFilters({ ...filters, amountMax: e.target.value })}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12px] text-gray-800 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-1 focus:ring-[#2548AB]/30"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
