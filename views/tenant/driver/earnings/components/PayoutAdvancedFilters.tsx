import React from 'react';
import {
  FILTER_STYLES,
  MultiSelectDropdown,
  ClearAllButton,
} from '../../../../../components/common/FilterDropdown';
import type { PayoutFilterState } from '../types';
import { PAYOUT_SOURCE_OPTIONS } from '../constants';

const PayoutAdvancedFilters: React.FC<{
  filters: PayoutFilterState;
  onChange: (f: PayoutFilterState) => void;
  onClear: () => void;
}> = ({ filters, onChange, onClear }) => {
  const activeCount = [filters.status.length > 0, filters.source.length > 0].filter(Boolean).length;
  return (
    <div className={FILTER_STYLES.panel}>
      {activeCount > 0 && (
        <div className="flex justify-end mb-2.5">
          <ClearAllButton count={activeCount} onClear={onClear} />
        </div>
      )}
      <div className={`${FILTER_STYLES.grid} grid-cols-2 sm:grid-cols-3`}>
        <MultiSelectDropdown
          label="Status"
          selected={filters.status}
          options={[
            { value: 'Paid',       label: 'Paid',       dotColor: 'bg-emerald-500' },
            { value: 'Pending',    label: 'Pending',    dotColor: 'bg-amber-500' },
            { value: 'Processing', label: 'Processing', dotColor: 'bg-blue-500' },
            { value: 'Rejected',   label: 'Rejected',   dotColor: 'bg-rose-500' },
          ]}
          onChange={(v) => onChange({ ...filters, status: v })}
          placeholder="All statuses"
          allLabel="All statuses"
        />
        <MultiSelectDropdown
          label="Source"
          selected={filters.source}
          options={PAYOUT_SOURCE_OPTIONS}
          onChange={(v) => onChange({ ...filters, source: v })}
          placeholder="All sources"
          allLabel="All sources"
        />
      </div>
    </div>
  );
};

export default PayoutAdvancedFilters;
