import React from 'react';
import type { Delivery } from '../../../../../data/mockDashboardData';
import { FILTER_STYLES, MultiSelectDropdown, ClearAllButton } from '../../../../../components/common/FilterDropdown';
import { ORDER_STATUS_LABELS } from '../../../../../services/orderStatus';
import { DISTANCE_FILTER_MAX } from '../useDeliveryFilters';

// Parse a distance-field entry, clamping to [0, DISTANCE_FILTER_MAX]; a blank /
// non-numeric value falls back to the passed bound, so clearing the Max field
// snaps to the ceiling (not 0) and clearing Min snaps to 0.
const clampKm = (raw: string, fallback: number): number => {
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(DISTANCE_FILTER_MAX, Math.max(0, n));
};

// Today as YYYY-MM-DD for the date inputs' `max` — there are no future
// deliveries to filter to. Recomputed per render (cheap) so the cap stays
// correct across a midnight boundary without extra state.
const todayISO = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

interface DeliveryFiltersPanelProps {
  dateStart: string;
  dateEnd: string;
  onApplyDateRange: (from: string, to: string) => void;
  distanceRange: [number, number];
  setDistanceRange: (r: [number, number]) => void;
  driverFilter: string[];
  setDriverFilter: (v: string[]) => void;
  cardStatusFilter: Delivery['status'][];
  setCardStatusFilter: (v: Delivery['status'][]) => void;
  /** Driver filter options, keyed by driver id — see useDeliveryFilters for
   *  why this can't be a bare name list. */
  uniqueDrivers: Array<{ value: string; label: string }>;
  activeFilterCount: number;
}

const DeliveryFiltersPanel: React.FC<DeliveryFiltersPanelProps> = ({
  dateStart,
  dateEnd,
  onApplyDateRange,
  distanceRange,
  setDistanceRange,
  driverFilter,
  setDriverFilter,
  cardStatusFilter,
  setCardStatusFilter,
  uniqueDrivers,
  activeFilterCount,
}) => (
  <div className="mt-2.5 pt-2.5 border-t border-gray-100 space-y-3">
    {/* Date range — inline From/To fields, NOT a floating popover: the card
        list's overflow-hidden scroll container clipped the popover so it was
        only half-visible. Inline inputs render in the panel flow and apply on
        change; a picked range still counts toward the Filters badge. */}
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className={FILTER_STYLES.label.replace(' mb-1', '')}>Date</label>
        {(dateStart || dateEnd) && (
          <button
            type="button"
            onClick={() => onApplyDateRange('', '')}
            className="text-[10px] font-medium text-[#2548AB] hover:underline"
          >
            Clear
          </button>
        )}
      </div>
      <div className="flex items-end gap-2">
        <label className="flex-1 min-w-0">
          <span className="block text-[9px] text-gray-400 mb-0.5">From</span>
          <input
            type="date"
            value={dateStart}
            max={dateEnd || todayISO()}
            onChange={(e) => onApplyDateRange(e.target.value, dateEnd)}
            className="w-full px-2 py-1.5 text-[12px] text-gray-700 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all"
          />
        </label>
        <span className="pb-2 text-gray-300">–</span>
        <label className="flex-1 min-w-0">
          <span className="block text-[9px] text-gray-400 mb-0.5">To</span>
          <input
            type="date"
            value={dateEnd}
            min={dateStart || undefined}
            max={todayISO()}
            onChange={(e) => onApplyDateRange(dateStart, e.target.value)}
            className="w-full px-2 py-1.5 text-[12px] text-gray-700 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all"
          />
        </label>
      </div>
    </div>

    {/* Distance range slider */}
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className={FILTER_STYLES.label.replace(' mb-1', '')}>Distance</label>
        <span className="text-[10px] font-medium text-[#2548AB]">
          {distanceRange[0]} – {distanceRange[1]} km
        </span>
      </div>
      <div className="relative h-6 flex items-center">
        {/* Track background */}
        <div className="absolute left-0 right-0 h-1.5 bg-gray-200 rounded-full" />
        {/* Active range */}
        <div
          className="absolute h-1.5 bg-[#2548AB] rounded-full"
          style={{
            left: `${(distanceRange[0] / DISTANCE_FILTER_MAX) * 100}%`,
            right: `${100 - (Math.min(distanceRange[1], DISTANCE_FILTER_MAX) / DISTANCE_FILTER_MAX) * 100}%`,
          }}
        />
        {/* Min thumb */}
        <input
          type="range"
          min={0}
          max={DISTANCE_FILTER_MAX}
          step={10}
          value={distanceRange[0]}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            if (val <= distanceRange[1]) setDistanceRange([val, distanceRange[1]]);
          }}
          className="absolute w-full h-1.5 appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#2548AB] [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:relative [&::-webkit-slider-thumb]:z-20 [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#2548AB] [&::-moz-range-thumb]:shadow-md [&::-moz-range-thumb]:cursor-pointer"
        />
        {/* Max thumb */}
        <input
          type="range"
          min={0}
          max={DISTANCE_FILTER_MAX}
          step={10}
          value={Math.min(distanceRange[1], DISTANCE_FILTER_MAX)}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            if (val >= distanceRange[0]) setDistanceRange([distanceRange[0], val]);
          }}
          className="absolute w-full h-1.5 appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#2548AB] [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:relative [&::-webkit-slider-thumb]:z-20 [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#2548AB] [&::-moz-range-thumb]:shadow-md [&::-moz-range-thumb]:cursor-pointer"
        />
      </div>
      <div className="flex justify-between mt-0.5">
        <span className="text-[9px] text-gray-400">0 km</span>
        <span className="text-[9px] text-gray-400">{DISTANCE_FILTER_MAX} km</span>
      </div>
      {/* Typable min / max — precise entry the coarse slider can't give, and
          the only way to dial a small local radius (e.g. 4 km) or an exact
          long-haul cutoff. Both clamp to [0, DISTANCE_FILTER_MAX] and keep the
          min ≤ max invariant by nudging the sibling bound. */}
      <div className="flex items-end gap-2 mt-2">
        <label className="flex-1">
          <span className="block text-[9px] text-gray-400 mb-0.5">Min (km)</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            max={DISTANCE_FILTER_MAX}
            value={distanceRange[0]}
            onChange={(e) => {
              const v = clampKm(e.target.value, 0);
              setDistanceRange([v, Math.max(v, distanceRange[1])]);
            }}
            className="w-full px-2 py-1.5 text-[12px] text-gray-700 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all"
          />
        </label>
        <span className="pb-2 text-gray-300">–</span>
        <label className="flex-1">
          <span className="block text-[9px] text-gray-400 mb-0.5">Max (km)</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            max={DISTANCE_FILTER_MAX}
            value={distanceRange[1]}
            onChange={(e) => {
              const v = clampKm(e.target.value, DISTANCE_FILTER_MAX);
              setDistanceRange([Math.min(v, distanceRange[0]), v]);
            }}
            className="w-full px-2 py-1.5 text-[12px] text-gray-700 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all"
          />
        </label>
      </div>
    </div>

    {/* Driver filter */}
    <MultiSelectDropdown
      label="Driver"
      selected={driverFilter}
      options={uniqueDrivers}
      onChange={setDriverFilter}
      placeholder="All drivers"
      allLabel="All drivers"
      searchable
    />

    {/* Status filter */}
    <MultiSelectDropdown
      label="Status"
      selected={cardStatusFilter}
      options={[
        { value: 'assigned', label: ORDER_STATUS_LABELS.assigned, dotColor: 'bg-amber-500' },
        { value: 'picked_up', label: ORDER_STATUS_LABELS.picked_up, dotColor: 'bg-violet-500' },
        { value: 'in_transit', label: ORDER_STATUS_LABELS.in_transit, dotColor: 'bg-blue-500' },
      ]}
      onChange={(v) => setCardStatusFilter(v as Delivery['status'][])}
      placeholder="All statuses"
      allLabel="All statuses"
    />

    {activeFilterCount > 0 && (
      <ClearAllButton
        count={activeFilterCount}
        onClear={() => { setDistanceRange([0, DISTANCE_FILTER_MAX]); setDriverFilter([]); setCardStatusFilter([]); onApplyDateRange('', ''); }}
      />
    )}
  </div>
);

export default DeliveryFiltersPanel;
