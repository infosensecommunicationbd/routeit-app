import React from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { Customer } from '../../../../data/mockDashboardData';
import {
  FILTER_STYLES,
  MultiSelectDropdown,
  SingleSelect,
  FilterButton as SharedFilterButton,
} from '../../../../components/common/FilterDropdown';

interface StatusFilter {
  value: string;
  label: string;
  count: number;
  dotColor: string;
}

/** Tri-state verification filter (issue #10). Server-side, so 'Pending'
 *  isolates unverified sign-ups across every page. */
export type VerifiedFilter = 'all' | 'verified' | 'pending';

const VERIFIED_SEGMENTS: Array<{ value: VerifiedFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'verified', label: 'Verified' },
  { value: 'pending', label: 'Pending' },
];

export const AdvancedFilterPanel: React.FC<{
  selectedType: Customer['type'][];
  setSelectedType: Dispatch<SetStateAction<Customer['type'][]>>;
  selectedStatus: Customer['status'][];
  setSelectedStatus: Dispatch<SetStateAction<Customer['status'][]>>;
  verifiedFilter: VerifiedFilter;
  setVerifiedFilter: (v: VerifiedFilter) => void;
  statusFilters: StatusFilter[];
  totalCustomers: number;
  activeCount: number;
  inactiveCount: number;
  blockedCount: number;
}> = ({
  selectedType,
  setSelectedType,
  selectedStatus,
  setSelectedStatus,
  verifiedFilter,
  setVerifiedFilter,
  statusFilters,
  totalCustomers,
  activeCount,
  inactiveCount,
  blockedCount,
}) => {
  return (
    <div className={FILTER_STYLES.panel}>
      <div className={`${FILTER_STYLES.grid} grid-cols-3 max-w-3xl`}>
        <MultiSelectDropdown
          label="Customer type"
          selected={selectedType}
          options={statusFilters.filter(f => f.value !== 'all').map(f => ({
            value: f.value,
            label: f.label,
            count: f.count,
            dotColor: f.dotColor,
          }))}
          onChange={(v) => setSelectedType(v as Customer['type'][])}
          placeholder="All types"
          allLabel="All types"
        />

        <MultiSelectDropdown
          label="Account status"
          selected={selectedStatus}
          options={[
            { value: 'active', label: 'Active', count: activeCount, dotColor: 'bg-emerald-500' },
            { value: 'inactive', label: 'Inactive', count: inactiveCount, dotColor: 'bg-gray-400' },
            { value: 'blocked', label: 'Blocked', count: blockedCount, dotColor: 'bg-red-500' },
          ]}
          onChange={(v) => setSelectedStatus(v as Customer['status'][])}
          placeholder={`All (${totalCustomers})`}
          allLabel={`All (${totalCustomers})`}
        />

        {/* Verification — single-choice, so it's a styled <select> matching the
            two dropdowns beside it (was a segmented button group). 'all' is a
            real option here, so no separate placeholder. */}
        <SingleSelect
          label="Verification"
          value={verifiedFilter}
          options={VERIFIED_SEGMENTS.map((s) => ({ value: s.value, label: s.label }))}
          onChange={(v) => setVerifiedFilter(v as VerifiedFilter)}
        />
      </div>
    </div>
  );
};

export const FilterButton: React.FC<{
  showFilters: boolean;
  setShowFilters: (v: boolean | ((prev: boolean) => boolean)) => void;
  selectedType: Customer['type'][];
  selectedStatus: Customer['status'][];
}> = ({ showFilters, setShowFilters, selectedType, selectedStatus }) => {
  const activeFilterCount = [selectedType.length > 0, selectedStatus.length > 0].filter(Boolean).length;

  return (
    <SharedFilterButton
      showFilters={showFilters}
      onToggle={() => setShowFilters(v => !v)}
      activeCount={activeFilterCount}
    />
  );
};
