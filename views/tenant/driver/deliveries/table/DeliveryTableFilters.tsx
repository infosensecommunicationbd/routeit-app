import React, { useMemo } from 'react';
import { useTranslator } from '../../../../../services/i18n';
import type { DriverOrder } from '../../../../../services/driverApp';
import { FILTER_STYLES, MultiSelectDropdown, SingleSelect } from '../../../../../components/common/FilterDropdown';
import { driverStatusLabel } from '../statusLabels';

export interface DeliveryTableFilterState {
  status: string[];
  deliveryType: string[];
  paymentMethod: string[];
  /** Order priority - mirrors the merchant Orders filter. Maps to the
   *  Urgent/High pills already shown in the Order column. */
  priority: string[];
  /** Single- vs multi-stop runs. Values: 'single' | 'multi'. Driver-centric
   *  (the merchant filter has no equivalent) - maps to `is_multi_stop`. */
  stops: string[];
  /** Minimum delivery fee threshold (as a string so it can sit in a
   *  <select>). '' = any amount. Driver-centric - lets a driver hide the
   *  low-paying runs. Maps to `delivery_fee` (the Fee column). */
  minFee: string;
}

export const EMPTY_DELIVERY_TABLE_FILTERS: DeliveryTableFilterState = {
  status: [],
  deliveryType: [],
  paymentMethod: [],
  priority: [],
  stops: [],
  minFee: '',
};

export const countActiveDeliveryTableFilters = (f: DeliveryTableFilterState): number =>
  [f.status, f.deliveryType, f.paymentMethod, f.priority, f.stops].filter((a) => a.length > 0).length +
  (f.minFee ? 1 : 0);

interface DeliveryTableFiltersProps {
  filters: DeliveryTableFilterState;
  orders: DriverOrder[];
  onChange: (f: DeliveryTableFilterState) => void;
}

// Labels are looked up at render time (driverStatusLabel / the `driver.table.*`
// and `driver.priority.*` keys) so they follow the driver's language.
const STATUS_OPTIONS = [
  { value: 'assigned',   dotColor: 'bg-amber-500' },
  { value: 'picked_up',  dotColor: 'bg-violet-500' },
  { value: 'in_transit', dotColor: 'bg-blue-500' },
  { value: 'delivered',  dotColor: 'bg-emerald-500' },
  // Failed and cancelled are separate outcomes and both are filterable.
  { value: 'failed',     dotColor: 'bg-rose-500' },
  { value: 'cancelled',  dotColor: 'bg-red-500' },
];

// Priority dot colors match the merchant Orders advanced filter so the two
// surfaces stay visually consistent (gray = normal, amber = high, red = urgent).
const PRIORITY_OPTIONS = [
  { value: 'normal', dotColor: 'bg-gray-400' },
  { value: 'high',   dotColor: 'bg-amber-500' },
  { value: 'urgent', dotColor: 'bg-red-500' },
];

const STOPS_OPTIONS = [
  { value: 'single' },
  { value: 'multi',  dotColor: 'bg-blue-500' },
];

// Min-fee thresholds. '' (placeholder) means no lower bound.
const MIN_FEE_OPTIONS = [
  { value: '5',  label: '$5+' },
  { value: '10', label: '$10+' },
  { value: '20', label: '$20+' },
  { value: '50', label: '$50+' },
];

const humanize = (v: string) =>
  v.charAt(0).toUpperCase() + v.slice(1).replace(/_/g, ' ');

const DeliveryTableFilters: React.FC<DeliveryTableFiltersProps> = ({ filters, orders, onChange }) => {
  const { t } = useTranslator();
  const statusOptions = STATUS_OPTIONS.map((o) => ({ ...o, label: driverStatusLabel(o.value) }));
  const priorityOptions = PRIORITY_OPTIONS.map((o) => ({ ...o, label: t(`driver.priority.${o.value}`) }));
  const stopsOptions = STOPS_OPTIONS.map((o) => ({ ...o, label: t(`driver.table.stops.${o.value}`) }));
  const typeOptions = useMemo(
    () =>
      Array.from(new Set(orders.map((o) => o.delivery_type).filter(Boolean)))
        .map((v) => ({ value: v, label: humanize(v) })),
    [orders],
  );

  const paymentOptions = useMemo(
    () =>
      Array.from(new Set(orders.map((o) => o.payment_method).filter(Boolean)))
        .map((v) => ({ value: v, label: humanize(v) })),
    [orders],
  );

  return (
    <div className={FILTER_STYLES.panel}>
      <div className={`${FILTER_STYLES.grid} grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`}>
        <div>
          <label className={FILTER_STYLES.label}>{t('driver.deliveries.status')}</label>
          <MultiSelectDropdown
            selected={filters.status}
            options={statusOptions}
            onChange={(status) => onChange({ ...filters, status })}
            placeholder={t('driver.deliveries.allStatuses')}
            allLabel={t('driver.deliveries.allStatuses')}
          />
        </div>
        <div>
          <label className={FILTER_STYLES.label}>{t('driver.info.deliveryType')}</label>
          <MultiSelectDropdown
            selected={filters.deliveryType}
            options={typeOptions}
            onChange={(deliveryType) => onChange({ ...filters, deliveryType })}
            placeholder={t('driver.table.allTypes')}
            allLabel={t('driver.table.allTypes')}
          />
        </div>
        <div>
          <label className={FILTER_STYLES.label}>{t('driver.table.paymentMethod')}</label>
          <MultiSelectDropdown
            selected={filters.paymentMethod}
            options={paymentOptions}
            onChange={(paymentMethod) => onChange({ ...filters, paymentMethod })}
            placeholder={t('driver.table.allMethods')}
            allLabel={t('driver.table.allMethods')}
          />
        </div>
        <div>
          <label className={FILTER_STYLES.label}>{t('driver.table.priority')}</label>
          <MultiSelectDropdown
            selected={filters.priority}
            options={priorityOptions}
            onChange={(priority) => onChange({ ...filters, priority })}
            placeholder={t('driver.table.allPriorities')}
            allLabel={t('driver.table.allPriorities')}
          />
        </div>
        <div>
          <label className={FILTER_STYLES.label}>{t('driver.delivery.stops')}</label>
          <MultiSelectDropdown
            selected={filters.stops}
            options={stopsOptions}
            onChange={(stops) => onChange({ ...filters, stops })}
            placeholder={t('driver.table.allDeliveries')}
            allLabel={t('driver.table.allDeliveries')}
          />
        </div>
        <SingleSelect
          label={t('driver.table.minFee')}
          value={filters.minFee || 'all'}
          options={MIN_FEE_OPTIONS}
          onChange={(v) => onChange({ ...filters, minFee: v === 'all' ? '' : v })}
          placeholder={t('driver.table.anyAmount')}
        />
      </div>
    </div>
  );
};

export default DeliveryTableFilters;
