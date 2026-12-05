import React from 'react';

export type PricingInterval = 'month' | 'year';

interface PricingIntervalToggleProps {
  value: PricingInterval;
  onChange: (interval: PricingInterval) => void;
  /** Best annual discount across the catalog, as a percentage. Null hides it. */
  savingPercent: number | null;
}

/**
 * The monthly / annual switch.
 *
 * Only rendered when the catalog actually has both — a toggle with one real
 * option is a control that lies about having a choice.
 *
 * The saving is computed from the real plans rather than written here as
 * marketing copy, so the number on the switch cannot drift from what the
 * merchant is eventually charged. That drift is the usual failure of a hardcoded
 * "save 20%".
 */
export const PricingIntervalToggle: React.FC<PricingIntervalToggleProps> = ({
  value,
  onChange,
  savingPercent,
}) => (
  <div className="flex flex-col items-center gap-2">
    <div
      role="group"
      aria-label="Billing interval"
      className="inline-flex items-center rounded-[15px] border border-slate-200 bg-white p-1 shadow-sm"
    >
      {(['month', 'year'] as const).map((interval) => {
        const active = value === interval;

        return (
          <button
            key={interval}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(interval)}
            className={`rounded-[12px] px-5 py-2 text-sm font-bold transition-all ${
              active
                ? 'bg-brand-gradient text-white shadow'
                : 'text-slate-600 hover:text-[#2548AB]'
            }`}
          >
            {interval === 'month' ? 'Monthly' : 'Annual'}
          </button>
        );
      })}
    </div>

    {savingPercent !== null && savingPercent > 0 && (
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#00C966]">
        Save up to {savingPercent}% paying annually
      </p>
    )}
  </div>
);

export default PricingIntervalToggle;
