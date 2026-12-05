import React from 'react';
import type { FilterState, AvailableDriver, OrderStatus } from '../types';
import { STATUS_FILTERS, STATUS_CONFIG, DELIVERY_TYPE_LABELS, SOURCE_CONFIG, ALL_TAGS } from '../constants';
import {
  FILTER_STYLES,
  MultiSelectDropdown,
} from '../../../../components/common/FilterDropdown';

export const AdvancedFilters: React.FC<{
  filters: FilterState;
  statusCounts: Record<string, number>;
  /** Per-facet order counts (delivery type, payment, priority, source, tag,
   *  SLA, driver) so every dropdown shows counts like the Status one — all
   *  computed over the full loaded set in useFilteredOrders. */
  facetCounts?: {
    deliveryType: Record<string, number>;
    paymentMethod: Record<string, number>;
    priority: Record<string, number>;
    source: Record<string, number>;
    driver: Record<string, number>;
    tag: Record<string, number>;
    sla: Record<string, number>;
  };
  drivers: AvailableDriver[];
  onChange: (f: FilterState) => void;
}> = ({ filters, statusCounts, facetCounts, drivers, onChange }) => {
  // Driver options come from the live roster the module already loads, so the
  // filter never lists drivers the merchant doesn't actually have.
  //
  // Keyed by driver id, never by name. Two drivers can share a name, and while
  // this was keyed by name they behaved as one entry: both rows showed the
  // combined order count, and ticking either one ticked both (the checkbox
  // value was the shared name).
  //
  // Keying by id fixes the count and the selection but leaves two visually
  // identical rows, so a name shared by more than one driver gets a
  // distinguishing suffix — the merchant has to be able to tell which is which
  // to make a meaningful choice.
  const driverOptions = React.useMemo(() => {
    const nameOccurrences = new Map<string, number>();
    for (const d of drivers) {
      const key = d.name.trim().toLowerCase();
      nameOccurrences.set(key, (nameOccurrences.get(key) ?? 0) + 1);
    }
    return drivers.map((d) => {
      const isAmbiguous = (nameOccurrences.get(d.name.trim().toLowerCase()) ?? 0) > 1;
      const distinguisher = d.phone?.trim() || d.vehicle?.trim();
      return {
        value: d.id,
        label: isAmbiguous && distinguisher ? `${d.name} · ${distinguisher}` : d.name,
        count: facetCounts?.driver[d.id] ?? 0,
      };
    });
  }, [drivers, facetCounts]);

  return (
    <div className={FILTER_STYLES.panel}>
      <div className={`${FILTER_STYLES.grid} grid-cols-3 sm:grid-cols-4 lg:grid-cols-5`}>
        <MultiSelectDropdown
          label="Status"
          selected={filters.status}
          options={STATUS_FILTERS.filter(f => f.value !== 'all').map(f => ({
            value: f.value,
            label: f.label,
            count: statusCounts[f.value] || 0,
            // 'preparing' is a derived store-pickup facet with no entry in
            // STATUS_CONFIG — amber matches its list badge.
            dotColor: STATUS_CONFIG[f.value as OrderStatus]?.dot ?? (f.value === 'preparing' ? 'bg-amber-500' : undefined),
          }))}
          onChange={(v) => onChange({ ...filters, status: v })}
          placeholder="All statuses"
          allLabel="All statuses"
        />

        <MultiSelectDropdown
          label="Delivery type"
          selected={filters.deliveryType}
          options={Object.entries(DELIVERY_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v, count: facetCounts?.deliveryType[k] ?? 0 }))}
          onChange={(v) => onChange({ ...filters, deliveryType: v })}
          placeholder="All types"
          allLabel="All types"
        />

        <MultiSelectDropdown
          label="Payment"
          selected={filters.paymentMethod}
          options={[
            { value: 'cash', label: 'Cash', count: facetCounts?.paymentMethod.cash ?? 0 },
            { value: 'card', label: 'Card', count: facetCounts?.paymentMethod.card ?? 0 },
            { value: 'online', label: 'Online', count: facetCounts?.paymentMethod.online ?? 0 },
            { value: 'wallet', label: 'Wallet', count: facetCounts?.paymentMethod.wallet ?? 0 },
          ]}
          onChange={(v) => onChange({ ...filters, paymentMethod: v })}
          placeholder="All methods"
          allLabel="All methods"
        />

        <MultiSelectDropdown
          label="Priority"
          selected={filters.priority}
          options={[
            { value: 'normal', label: 'Normal', dotColor: 'bg-gray-400', count: facetCounts?.priority.normal ?? 0 },
            { value: 'high', label: 'High', dotColor: 'bg-amber-500', count: facetCounts?.priority.high ?? 0 },
            { value: 'urgent', label: 'Urgent', dotColor: 'bg-red-500', count: facetCounts?.priority.urgent ?? 0 },
          ]}
          onChange={(v) => onChange({ ...filters, priority: v })}
          placeholder="All"
          allLabel="All priorities"
        />

        <MultiSelectDropdown
          label="Source"
          selected={filters.source}
          options={Object.entries(SOURCE_CONFIG).map(([k, v]) => ({ value: k, label: v.label, count: facetCounts?.source[k] ?? 0 }))}
          onChange={(v) => onChange({ ...filters, source: v })}
          placeholder="All sources"
          allLabel="All sources"
        />

        <MultiSelectDropdown
          label="Tag"
          selected={filters.tag}
          options={ALL_TAGS.map(t => ({ value: t, label: t, count: facetCounts?.tag[t] ?? 0 }))}
          onChange={(v) => onChange({ ...filters, tag: v })}
          placeholder="All tags"
          allLabel="All tags"
          searchable
        />

        <MultiSelectDropdown
          label="SLA"
          selected={filters.sla}
          options={[
            { value: 'on_track', label: 'On track', dotColor: 'bg-emerald-500', count: facetCounts?.sla.on_track ?? 0 },
            { value: 'breached', label: 'Breached', dotColor: 'bg-red-500', count: facetCounts?.sla.breached ?? 0 },
          ]}
          onChange={(v) => onChange({ ...filters, sla: v })}
          placeholder="All"
          allLabel="All SLA"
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
