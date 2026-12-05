import React from 'react';
import { formatMoney } from '../../../../../utils/money';
import type { DriverEarningsSummary } from '../../../../../services/driverApp';

/**
 * This-month earnings split — Delivery fees / Tips / Bonuses — read straight
 * from the summary's real `breakdown` (the same figures the merchant earnings
 * tab now shows, so the two never disagree). The three rows reconcile with the
 * monthly total. Mirrors the merchant earnings tab's breakdown, scoped to the
 * driver's own earnings.
 */
const EarningsBreakdownCard: React.FC<{ summary: DriverEarningsSummary | null }> = ({ summary }) => {
  const month = summary?.earned_month ?? 0;
  const currencyCode = summary?.currency ?? 'USD';
  const deliveries = summary?.deliveries_month ?? 0;
  const deliveryFees = summary?.breakdown?.delivery_fees ?? 0;
  const tips = summary?.breakdown?.tips ?? 0;
  const bonuses = summary?.breakdown?.bonuses ?? 0;

  const pct = (part: number) => (month > 0 ? Math.round((part / month) * 100) : 0);
  // Per-delivery average uses only per-delivery earnings (delivery fees + tips)
  // over the delivery count — NOT the full month total, which also includes
  // referral bonuses and manual adjustments that aren't tied to a delivery and
  // would inflate the average.
  const perDelivery = deliveries > 0 ? (deliveryFees + tips) / deliveries : 0;

  const rows: Array<{ label: string; sub: string; value: number; cls: string; icon: React.ReactNode }> = [
    {
      label: 'Delivery fees',
      sub: `${deliveries} ${deliveries === 1 ? 'delivery' : 'deliveries'} · ${pct(deliveryFees)}%`,
      value: deliveryFees,
      cls: 'bg-emerald-50 text-emerald-500',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1H5" />
        </svg>
      ),
    },
    {
      label: 'Tips',
      sub: `Customer tips · ${pct(tips)}%`,
      value: tips,
      cls: 'bg-blue-50 text-blue-500',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
    },
    {
      label: 'Bonuses',
      sub: `Referrals & incentives · ${pct(bonuses)}%`,
      value: bonuses,
      cls: 'bg-amber-50 text-amber-500',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
        </svg>
      ),
    },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-1.5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-xs font-medium text-gray-500 tracking-wider">This month's earnings</p>
          <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{formatMoney(month, currencyCode)}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] font-medium text-gray-500">Avg / delivery</p>
          <p className="text-sm font-bold text-gray-900 mt-0.5 tabular-nums">{formatMoney(perDelivery, currencyCode)}</p>
        </div>
      </div>

      <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50/60 p-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${r.cls}`}>{r.icon}</div>
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-gray-900">{r.label}</p>
                <p className="text-[11px] text-gray-500 truncate">{r.sub}</p>
              </div>
            </div>
            <p className="text-[13px] font-bold text-gray-900 tabular-nums shrink-0">{formatMoney(r.value, currencyCode)}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default EarningsBreakdownCard;
