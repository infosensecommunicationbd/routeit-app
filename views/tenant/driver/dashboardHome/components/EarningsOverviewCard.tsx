import React from 'react';
import { useTranslator } from '../../../../../services/i18n';
import { Card } from '../shared/Card';
import { currency } from '../shared/format';
import type { EarningsRange } from '../data/driverDashboardMock';

const RANGES: Array<{ key: EarningsRange; label: string; hint: string }> = [
  { key: 'today', label: 'driver.earnings.today', hint: 'driver.home.range.today.hint' },
  { key: 'week',  label: 'driver.home.range.week', hint: 'driver.home.range.week.hint' },
  { key: 'month', label: 'driver.home.range.month', hint: 'driver.home.range.month.hint' },
  { key: 'all',   label: 'driver.stats.allTime', hint: 'driver.home.range.all.hint' },
];

export const EarningsOverviewCard: React.FC<{
  total: number;
  hasTotal: boolean;
  currencyCode?: string | null;
  range: EarningsRange;
  onRangeChange: (r: EarningsRange) => void;
}> = ({ total, hasTotal, currencyCode, range, onRangeChange }) => {
  const { t } = useTranslator();
  return (
  <Card className="overflow-hidden p-5 lg:col-span-2">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{t('driver.home.earningsOverview')}</p>
        <h3 className="mt-1 text-3xl font-bold tabular-nums text-gray-900">
          {hasTotal ? currency(total, currencyCode) : <span className="text-gray-300">-</span>}
        </h3>
      </div>
      <div className="flex items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-50 p-0.5">
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => onRangeChange(r.key)}
            className={`rounded-md px-3 py-1 text-[11px] font-semibold transition-colors ${
              range === r.key ? 'bg-white text-[#2548AB] shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t(r.label)}
          </button>
        ))}
      </div>
    </div>

    <p className="mt-2 text-[11px] text-gray-400">
      {t(RANGES.find((r) => r.key === range)?.hint ?? 'driver.home.range.week.hint')}
    </p>
  </Card>
  );
};

export default EarningsOverviewCard;
