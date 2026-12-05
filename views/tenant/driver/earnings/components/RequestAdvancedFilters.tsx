import React from 'react';
import {
  FILTER_STYLES,
  MultiSelectDropdown,
  ClearAllButton,
} from '../../../../../components/common/FilterDropdown';
import type { RequestFilterState } from '../types';

const RequestAdvancedFilters: React.FC<{
  filters: RequestFilterState;
  onChange: (f: RequestFilterState) => void;
  onClear: () => void;
}> = ({ filters, onChange, onClear }) => {
  const activeCount = filters.status.length > 0 ? 1 : 0;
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
            { value: 'Pending',    label: 'Pending',    dotColor: 'bg-amber-500' },
            { value: 'Processing', label: 'Processing', dotColor: 'bg-blue-500' },
            { value: 'Paid',       label: 'Paid',       dotColor: 'bg-emerald-500' },
            { value: 'Rejected',   label: 'Rejected',   dotColor: 'bg-rose-500' },
            { value: 'Cancelled',  label: 'Cancelled',  dotColor: 'bg-gray-400' },
          ]}
          onChange={(v) => onChange({ ...filters, status: v })}
          placeholder="All statuses"
          allLabel="All statuses"
        />
      </div>
    </div>
  );
};

export default RequestAdvancedFilters;
