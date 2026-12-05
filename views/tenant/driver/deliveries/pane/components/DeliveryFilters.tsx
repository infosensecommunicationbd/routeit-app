import React from 'react';
import type { Delivery } from '../../../../../../data/mockDashboardData';
import { FILTER_STYLES, FilterButton as SharedFilterButton, MultiSelectDropdown, ClearAllButton } from '../../../../../../components/common/FilterDropdown';
import { useTranslator } from '../../../../../../services/i18n';
import { driverStatusLabel } from '../../statusLabels';

interface DeliveryFiltersProps {
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  distanceRange: [number, number];
  onDistanceRangeChange: (range: [number, number]) => void;
  cardStatusFilter: Delivery['status'][];
  onCardStatusFilterChange: (v: Delivery['status'][]) => void;
}

const DeliveryFilters: React.FC<DeliveryFiltersProps> = ({
  showFilters,
  onToggleFilters,
  activeFilterCount,
  searchQuery,
  onSearchQueryChange,
  distanceRange,
  onDistanceRangeChange,
  cardStatusFilter,
  onCardStatusFilterChange,
}) => {
  const { t } = useTranslator();
  return (
    <div className="px-3 py-2.5 border-b border-gray-100 shrink-0">
      <div className="flex items-center gap-2">
        <SharedFilterButton
          showFilters={showFilters}
          onToggle={onToggleFilters}
          activeCount={activeFilterCount}
        />
        <div className="relative flex-1">
          <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input
            type="text"
            placeholder={t('driver.search.placeholder')}
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all placeholder:text-gray-400"
          />
        </div>
      </div>

      {showFilters && (
        <div className="mt-2.5 pt-2.5 border-t border-gray-100 space-y-3">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className={FILTER_STYLES.label.replace(' mb-1', '')}>{t('driver.delivery.distance')}</label>
              <span className="text-[10px] font-medium text-[#2548AB]">
                {distanceRange[0]} – {distanceRange[1]} km
              </span>
            </div>
            <div className="relative h-6 flex items-center">
              <div className="absolute left-0 right-0 h-1.5 bg-gray-200 rounded-full" />
              <div
                className="absolute h-1.5 bg-[#2548AB] rounded-full"
                style={{
                  left: `${(distanceRange[0] / 15) * 100}%`,
                  right: `${100 - (distanceRange[1] / 15) * 100}%`,
                }}
              />
              <input
                type="range"
                min={0}
                max={15}
                step={0.5}
                value={distanceRange[0]}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (val <= distanceRange[1]) onDistanceRangeChange([val, distanceRange[1]]);
                }}
                className="absolute w-full h-1.5 appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#2548AB] [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:relative [&::-webkit-slider-thumb]:z-20 [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#2548AB] [&::-moz-range-thumb]:shadow-md [&::-moz-range-thumb]:cursor-pointer"
              />
              <input
                type="range"
                min={0}
                max={15}
                step={0.5}
                value={distanceRange[1]}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (val >= distanceRange[0]) onDistanceRangeChange([distanceRange[0], val]);
                }}
                className="absolute w-full h-1.5 appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#2548AB] [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:relative [&::-webkit-slider-thumb]:z-20 [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#2548AB] [&::-moz-range-thumb]:shadow-md [&::-moz-range-thumb]:cursor-pointer"
              />
            </div>
            <div className="flex justify-between mt-0.5">
              <span className="text-[9px] text-gray-400">0 km</span>
              <span className="text-[9px] text-gray-400">15 km</span>
            </div>
          </div>

          <MultiSelectDropdown
            label={t('driver.deliveries.status')}
            selected={cardStatusFilter}
            options={[
              // In-flight statuses only — the board never loads terminal rows
              // (those live on Order history), so delivered/failed options
              // here could only ever produce an empty list.
              { value: 'assigned', label: driverStatusLabel('assigned'), dotColor: 'bg-amber-500' },
              { value: 'picked_up', label: driverStatusLabel('picked_up'), dotColor: 'bg-violet-500' },
              { value: 'in_transit', label: driverStatusLabel('in_transit'), dotColor: 'bg-blue-500' },
            ]}
            onChange={(v) => onCardStatusFilterChange(v as Delivery['status'][])}
            placeholder={t('driver.deliveries.allStatuses')}
            allLabel={t('driver.deliveries.allStatuses')}
          />

          {activeFilterCount > 0 && (
            <ClearAllButton
              count={activeFilterCount}
              onClear={() => { onDistanceRangeChange([0, 15]); onCardStatusFilterChange([]); }}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default DeliveryFilters;
