import React from 'react';
import {
  FILTER_STYLES,
  MultiSelectDropdown,
} from '../../../../../components/common/FilterDropdown';

interface AddressFilterPanelProps {
  labelFilter: string[];
  setLabelFilter: (v: string[]) => void;
  phoneFilter: string[];
  setPhoneFilter: (v: string[]) => void;
  statusFilter: string[];
  setStatusFilter: (v: string[]) => void;
  labelOptions: Array<{ value: string; label: string }>;
  phoneOptions: Array<{ value: string; label: string }>;
  statusCounts: { default: number; standard: number };
}

/**
 * Addresses filter panel — the customer-side mirror of the My orders
 * `FilterPanel`. Same panel chrome, same `MultiSelectDropdown` controls;
 * just the three address fields: Label, Phone, and Status (default vs
 * standard — the column formerly headed "Default").
 */
export const AddressFilterPanel: React.FC<AddressFilterPanelProps> = ({
  labelFilter, setLabelFilter,
  phoneFilter, setPhoneFilter,
  statusFilter, setStatusFilter,
  labelOptions,
  phoneOptions,
  statusCounts,
}) => (
  <div className={FILTER_STYLES.panel}>
    <div className={`${FILTER_STYLES.grid} grid-cols-2 sm:grid-cols-3`}>
      <MultiSelectDropdown
        label="Label"
        selected={labelFilter}
        onChange={setLabelFilter}
        options={labelOptions}
        placeholder="All labels"
        allLabel="All labels"
        searchable
      />
      <MultiSelectDropdown
        label="Phone"
        selected={phoneFilter}
        onChange={setPhoneFilter}
        options={phoneOptions}
        placeholder="All phones"
        allLabel="All phones"
        searchable
      />
      <MultiSelectDropdown
        label="Status"
        selected={statusFilter}
        onChange={setStatusFilter}
        options={[
          { value: 'default', label: 'Default', count: statusCounts.default, dotColor: 'bg-[#2548AB]' },
          { value: 'standard', label: 'Standard', count: statusCounts.standard, dotColor: 'bg-gray-400' },
        ]}
        placeholder="All statuses"
        allLabel="All statuses"
      />
    </div>
  </div>
);
