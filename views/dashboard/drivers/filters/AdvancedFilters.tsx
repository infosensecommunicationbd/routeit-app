import React from 'react';
import {
  FILTER_STYLES,
  MultiSelectDropdown,
} from '../../../../components/common/FilterDropdown';

interface StatusFilter {
  value: string;
  label: string;
  count: number;
  dotColor?: string;
}

interface DriverAdvancedFiltersProps {
  selectedStatus: string[];
  ratingFilter: string[];
  activeOrdersFilter: string[];
  ticketFilter: string[];
  inactiveFilter: string[];
  statusFilters: StatusFilter[];
  onStatusChange: (v: any) => void;
  onRatingChange: (v: any) => void;
  onActiveOrdersChange: (v: any) => void;
  onTicketChange: (v: any) => void;
  onInactiveChange: (v: any) => void;
}

export const DriverAdvancedFilters: React.FC<DriverAdvancedFiltersProps> = ({
  selectedStatus, ratingFilter, activeOrdersFilter, ticketFilter, inactiveFilter,
  statusFilters, onStatusChange, onRatingChange, onActiveOrdersChange, onTicketChange, onInactiveChange,
}) => {
  return (
    <div className={FILTER_STYLES.panel}>
      <div className={`${FILTER_STYLES.grid} grid-cols-5`}>
        <MultiSelectDropdown
          label="Status"
          selected={selectedStatus}
          options={statusFilters.filter(f => f.value !== 'all').map(f => ({
            value: f.value,
            label: f.label,
            count: f.count,
            dotColor: f.dotColor,
          }))}
          onChange={onStatusChange}
          placeholder={`All (${statusFilters.find(f => f.value === 'all')?.count || 0})`}
          allLabel="All statuses"
        />

        <MultiSelectDropdown
          label="Rating"
          selected={ratingFilter}
          options={[
            { value: '4.5+', label: '4.5+' },
            { value: '4+', label: '4.0+' },
            { value: 'below4', label: 'Below 4' },
          ]}
          onChange={onRatingChange}
          placeholder="All"
          allLabel="All ratings"
        />

        <MultiSelectDropdown
          label="Active orders"
          selected={activeOrdersFilter}
          options={[
            { value: 'has_orders', label: 'Has orders' },
            { value: 'no_orders', label: 'No orders' },
          ]}
          onChange={onActiveOrdersChange}
          placeholder="All"
          allLabel="All"
        />

        <MultiSelectDropdown
          label="Tickets"
          selected={ticketFilter}
          options={[
            { value: 'has_tickets', label: 'Has tickets' },
            { value: 'no_tickets', label: 'No tickets' },
          ]}
          onChange={onTicketChange}
          placeholder="All"
          allLabel="All"
        />

        <MultiSelectDropdown
          label="Inactivity"
          selected={inactiveFilter}
          options={[
            { value: '1week', label: 'Inactive 1w+' },
            { value: '1month', label: 'Inactive 1mo+' },
            { value: '3month', label: 'Inactive 3mo+' },
            { value: '6month', label: 'Inactive 6mo+' },
          ]}
          onChange={onInactiveChange}
          placeholder="All"
          allLabel="All"
        />
      </div>
    </div>
  );
};
