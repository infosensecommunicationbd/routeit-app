import React from 'react';
import { FILTER_STYLES, MultiSelectDropdown } from '../../../../components/common/FilterDropdown';
import type { MerchantPayoutStatus } from '../../../../services/driverPayouts';
import { STATUS_STYLES } from './helpers';

/** Client-side filter state held by DriverPayoutsView. The date range lives
 *  here too so the whole filter set travels as one object, but it's applied
 *  via the toolbar's DateRangePicker rather than this panel. */
export interface PayoutFilterState {
  status: string[];
  driver: string[];
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_PAYOUT_FILTERS: PayoutFilterState = {
  status: [],
  driver: [],
  dateFrom: '',
  dateTo: '',
};

export const payoutActiveFilterCount = (f: PayoutFilterState): number =>
  f.status.length + f.driver.length + (f.dateFrom || f.dateTo ? 1 : 0);

const STATUS_OPTIONS: MerchantPayoutStatus[] = ['Pending', 'Processing', 'Paid', 'Rejected', 'Cancelled'];

export const PayoutFilters: React.FC<{
  filters: PayoutFilterState;
  statusCounts: Record<string, number>;
  driverNames: string[];
  onChange: (f: PayoutFilterState) => void;
}> = ({ filters, statusCounts, driverNames, onChange }) => {
  const driverOptions = driverNames.map((name) => ({ value: name, label: name }));

  return (
    <div className={FILTER_STYLES.panel}>
      <div className={`${FILTER_STYLES.grid} grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`}>
        <MultiSelectDropdown
          label="Status"
          selected={filters.status}
          options={STATUS_OPTIONS.map((s) => ({
            value: s,
            label: s,
            count: statusCounts[s] || 0,
            dotColor: STATUS_STYLES[s].dot,
          }))}
          onChange={(v) => onChange({ ...filters, status: v })}
          placeholder="All statuses"
          allLabel="All statuses"
        />

        <MultiSelectDropdown
          label="Driver"
          selected={filters.driver}
          options={driverOptions}
          onChange={(v) => onChange({ ...filters, driver: v })}
          placeholder="All drivers"
          allLabel="All drivers"
          searchable
        />
      </div>
    </div>
  );
};
