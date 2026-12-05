import React from 'react';
import {
  FILTER_STYLES,
  MultiSelectDropdown,
  DateRangeFilter,
} from '../../../../../components/common/FilterDropdown';
import type { CustomerOrder } from '../../orderData';
import { STATUS_CONFIG, PAYMENT_METHOD_LABELS } from '../constants';

interface FilterPanelProps {
  statusFilter: string[];
  setStatusFilter: (v: string[]) => void;
  deliveryTypeFilter: string[];
  setDeliveryTypeFilter: (v: string[]) => void;
  paymentFilter: string[];
  setPaymentFilter: (v: string[]) => void;
  priorityFilter: string[];
  setPriorityFilter: (v: string[]) => void;
  driverFilter: string[];
  setDriverFilter: (v: string[]) => void;
  addressFilter: string[];
  setAddressFilter: (v: string[]) => void;
  dateFrom: string;
  setDateFrom: (v: string) => void;
  dateTo: string;
  setDateTo: (v: string) => void;
  statusCounts: Record<string, number>;
  /** Per-facet order counts so every dropdown shows how many orders it would
   *  match — same convention as the Status dropdown (and the merchant Orders
   *  filters). Optional so older callers keep rendering without counts. */
  facetCounts?: {
    deliveryType: Record<string, number>;
    paymentMethod: Record<string, number>;
    priority: Record<string, number>;
    driver: Record<string, number>;
    address: Record<string, number>;
  };
  /** Delivery-type options derived from the orders present (or the tenant's
   *  configured types) — not a hardcoded list, so merchant-specific keys and
   *  their labels show up. */
  deliveryTypeOptions: Array<{ value: string; label: string }>;
  driverOptions: Array<{ value: string; label: string }>;
  addressOptions: Array<{ value: string; label: string }>;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  statusFilter, setStatusFilter,
  deliveryTypeFilter, setDeliveryTypeFilter,
  paymentFilter, setPaymentFilter,
  priorityFilter, setPriorityFilter,
  driverFilter, setDriverFilter,
  addressFilter, setAddressFilter,
  dateFrom, setDateFrom,
  dateTo, setDateTo,
  statusCounts,
  facetCounts,
  deliveryTypeOptions,
  driverOptions,
  addressOptions,
}) => (
  <div className={FILTER_STYLES.panel}>
    <div className={`${FILTER_STYLES.grid} grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`}>
      <MultiSelectDropdown
        label="Status"
        selected={statusFilter}
        onChange={setStatusFilter}
        options={(Object.keys(STATUS_CONFIG) as Array<CustomerOrder['status']>).map((s) => ({
          value: s,
          label: STATUS_CONFIG[s].label,
          count: statusCounts[s] || 0,
          dotColor: STATUS_CONFIG[s].dot,
        }))}
        placeholder="All statuses"
        allLabel="All statuses"
      />
      <MultiSelectDropdown
        label="Delivery type"
        selected={deliveryTypeFilter}
        onChange={setDeliveryTypeFilter}
        options={deliveryTypeOptions.map((o) => ({ ...o, count: facetCounts?.deliveryType[o.value] ?? 0 }))}
        placeholder="All types"
        allLabel="All types"
      />
      <MultiSelectDropdown
        label="Payment"
        selected={paymentFilter}
        onChange={setPaymentFilter}
        options={(Object.keys(PAYMENT_METHOD_LABELS) as Array<CustomerOrder['paymentMethod']>).map((k) => ({
          value: k,
          label: PAYMENT_METHOD_LABELS[k],
          count: facetCounts?.paymentMethod[k] ?? 0,
        }))}
        placeholder="All methods"
        allLabel="All methods"
      />
      <MultiSelectDropdown
        label="Priority"
        selected={priorityFilter}
        onChange={setPriorityFilter}
        options={[
          { value: 'normal', label: 'Normal', dotColor: 'bg-gray-400', count: facetCounts?.priority.normal ?? 0 },
          { value: 'high', label: 'High', dotColor: 'bg-amber-500', count: facetCounts?.priority.high ?? 0 },
          { value: 'urgent', label: 'Urgent', dotColor: 'bg-red-500', count: facetCounts?.priority.urgent ?? 0 },
        ]}
        placeholder="All priorities"
        allLabel="All priorities"
      />
      <MultiSelectDropdown
        label="Driver"
        selected={driverFilter}
        onChange={setDriverFilter}
        options={driverOptions.map((o) => ({ ...o, count: facetCounts?.driver[o.value] ?? 0 }))}
        placeholder="All drivers"
        allLabel="All drivers"
        searchable
      />
      <MultiSelectDropdown
        label="Address"
        selected={addressFilter}
        onChange={setAddressFilter}
        options={addressOptions.map((o) => ({ ...o, count: facetCounts?.address[o.value] ?? 0 }))}
        placeholder="All addresses"
        allLabel="All addresses"
        searchable
      />
      <DateRangeFilter
        dateFrom={dateFrom}
        dateTo={dateTo}
        onFromChange={setDateFrom}
        onToChange={setDateTo}
      />
    </div>
  </div>
);
