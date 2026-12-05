import React from 'react';
import { formatMoney } from '../../../../../utils/money';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import type { ApiDriver, ApiDriverEarningsBreakdown } from '../../../../../services/drivers';
import PayoutMethodsCard from '../PayoutMethodsCard';

interface EarningsTabProps {
  earnings: ApiDriverEarningsBreakdown | null;
  isLoading: boolean;
  driver: ApiDriver;
  /** Numeric driver id for the payout-methods review card. */
  driverId: number;
}

const EarningsTab: React.FC<EarningsTabProps> = ({ earnings, isLoading, driver, driverId }) => {
  const { currency } = useMerchantBrand();
  const today = earnings?.today ?? driver.earnings.today;
  const week = earnings?.week ?? driver.earnings.week;
  const month = earnings?.month ?? driver.earnings.month;
  // The per-component split, breakdown and per-delivery average come ONLY from
  // the real ledger-derived earnings payload. We never synthesize a 70/20/10
  // split or divide the month's earnings by the LIFETIME delivery count — a
  // fabricated breakdown shown while loading or on fetch failure contradicted
  // the driver's own panel (which shows the true split). When the payload is
  // absent we render an explicit unavailable state instead of fake numbers.
  const split = earnings?.split ?? null;
  const breakdown = earnings?.breakdown ?? null;
  const perDelivery = earnings?.per_delivery ?? null;
  const completedDeliveries = earnings?.completed_deliveries ?? driver.completed_deliveries;
  const deliveriesThisMonth = earnings?.deliveries_this_month ?? completedDeliveries;

  return (
    <div className="space-y-6">
      {isLoading && <p className="text-[11px] text-gray-400 italic">Loading earnings…</p>}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <PeriodCard value={formatMoney(today, currency)} label="Today" tone="emerald" />
        <PeriodCard value={formatMoney(week, currency)} label="This week" tone="blue" />
        <PeriodCard value={formatMoney(month, currency)} label="This month" tone="violet" />
      </div>

      <div>
        <p className="text-[10px] font-semibold text-gray-400 tracking-wider mb-3">Breakdown</p>
        {split && breakdown ? (
          <div className="space-y-3">
            <BreakdownRow
              label="Delivery fees"
              sub={`${deliveriesThisMonth} deliveries · ${split.base_pct}%`}
              value={breakdown.base}
              currency={currency}
              bg="bg-emerald-100"
              text="text-emerald-600"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </BreakdownRow>
            <BreakdownRow
              label="Tips"
              sub={`Customer tips · ${split.tips_pct}%`}
              value={breakdown.tips}
              currency={currency}
              bg="bg-blue-100"
              text="text-blue-600"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </BreakdownRow>
            <BreakdownRow
              label="Bonuses"
              sub={`Performance & peak-hour · ${split.bonus_pct}%`}
              value={breakdown.bonus}
              currency={currency}
              bg="bg-amber-100"
              text="text-amber-600"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.77 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z" /></svg>
            </BreakdownRow>
          </div>
        ) : (
          <p className="text-[11px] text-gray-400 italic">
            {isLoading ? 'Loading breakdown…' : 'Breakdown unavailable right now.'}
          </p>
        )}
      </div>

      <div className="bg-blue-50 rounded-xl p-5 border border-[#2548AB]/10">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] text-gray-500 font-medium">Average per delivery</p>
            <p className="text-xl font-bold text-gray-900 mt-1">{perDelivery != null ? formatMoney(perDelivery, currency) : '—'}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-gray-500 font-medium">Active orders</p>
            <p className="text-xl font-bold text-gray-900 mt-1">{driver.active_orders}</p>
          </div>
        </div>
      </div>

      {/* Where this driver gets paid — merchant review + verification of each
          saved destination, resolved here before the payouts queue pays out. */}
      <PayoutMethodsCard driverId={driverId} />
    </div>
  );
};

const PERIOD_TONES = {
  emerald: { bg: 'bg-emerald-50', border: 'border-emerald-100', text: 'text-emerald-700', sub: 'text-emerald-600' },
  blue: { bg: 'bg-blue-50', border: 'border-blue-100', text: 'text-blue-700', sub: 'text-blue-600' },
  violet: { bg: 'bg-violet-50', border: 'border-violet-100', text: 'text-violet-700', sub: 'text-violet-600' },
} as const;

const PeriodCard: React.FC<{ value: string; label: string; tone: keyof typeof PERIOD_TONES }> = ({ value, label, tone }) => {
  const t = PERIOD_TONES[tone];
  return (
    <div className={`${t.bg} rounded-xl p-5 text-center border ${t.border}`}>
      <p className={`text-2xl font-bold ${t.text}`}>{value}</p>
      <p className={`text-[11px] ${t.sub} font-medium mt-1.5`}>{label}</p>
    </div>
  );
};

const BreakdownRow: React.FC<{ label: string; sub: string; value: number; currency: string; bg: string; text: string; children: React.ReactNode }> = ({ label, sub, value, currency, bg, text, children }) => (
  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
    <div className="flex items-center gap-3">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${bg} ${text}`}>{children}</div>
      <div>
        <p className="text-[12px] font-semibold text-gray-900">{label}</p>
        <p className="text-[11px] text-gray-500">{sub}</p>
      </div>
    </div>
    <p className="text-[13px] font-bold text-gray-900">{formatMoney(value, currency)}</p>
  </div>
);

export default EarningsTab;
