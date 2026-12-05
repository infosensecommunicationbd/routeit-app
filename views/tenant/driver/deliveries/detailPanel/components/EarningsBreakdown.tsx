import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { DriverPanelOrder } from '../types';
import { formatCentsAsCurrency } from '../../../../../../utils/money';
import { resolveDriverSharePercent } from '../../../../../../services/drivers';

interface EarningsBreakdownProps {
  feeComponents: NonNullable<DriverPanelOrder['fee_components']> | null;
  isDone: boolean;
  feeOpen: boolean;
  setFeeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  /** ISO 4217 currency this order's money is in. Undefined falls back to USD
   *  (formatCentsAsCurrency default) for legacy/mock rows. */
  currency?: string;
}

// Earnings breakdown - per-delivery transparency on the driver's cut.
// Collapsed by default; the headline ("$X.XX driver take") is the
// only thing visible until the row is tapped. Zero-cents components
// are hidden to keep the breakdown tight, but Base + Driver take
// always render. Hidden entirely on legacy orders that don't carry
// a fee_components block.
const EarningsBreakdown: React.FC<EarningsBreakdownProps> = ({ feeComponents, isDone, feeOpen, setFeeOpen, currency }) => {
  const { t } = useTranslator();
  if (!feeComponents) return null;
  const baseCents = Number(feeComponents.base_cents) || 0;
  const distanceCents = Number(feeComponents.distance_cents) || 0;
  const weightCents = Number(feeComponents.weight_cents) || 0;
  const tipCents = Number(feeComponents.tip_cents) || 0;
  const driverTakeCents = Number(feeComponents.driver_take_cents) || 0;
  // The driver take is the backend's share of the fee components (base +
  // distance + weight) PLUS 100% of any tip — tips are never share-scaled.
  // Caption the fee portion only so "N% of $X" reconciles with the take; the
  // tip is called out separately (the old caption used base+distance+weight+tip,
  // so on a tipped order "N% of subtotal" never equalled the shown take). The
  // share rides on the payload so this caption can't drift from the arithmetic.
  const sharePercent = resolveDriverSharePercent(feeComponents);
  const feesCents = baseCents + distanceCents + weightCents;
  const takeLabel = formatCentsAsCurrency(driverTakeCents, currency);
  const feesLabel = formatCentsAsCurrency(feesCents, currency);
  const takeCaption = tipCents > 0
    ? t('driver.earn.captionTip', { percent: sharePercent, fees: feesLabel })
    : t('driver.earn.caption', { percent: sharePercent, fees: feesLabel });
  const showTipHelper = isDone && tipCents > 0;
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <button
        type="button"
        onClick={() => setFeeOpen((v) => !v)}
        aria-expanded={feeOpen}
        className="w-full flex items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8v8m0 0v2m0-10V6m0 14a8 8 0 100-16 8 8 0 000 16z" />
          </svg>
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">{t('driver.earn.title')}</h4>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
            {t('driver.earn.takeLine', { amount: takeLabel })}
          </span>
          <svg
            className={`w-3.5 h-3.5 text-gray-400 transition-transform ${feeOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>
      {feeOpen && (
        <div className="mt-3 space-y-1.5">
          {/* Base always renders. */}
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-gray-600 dark:text-gray-300">{t('driver.earn.base')}</span>
            <span className="font-medium text-gray-800 dark:text-gray-100">{formatCentsAsCurrency(baseCents, currency)}</span>
          </div>
          {distanceCents > 0 && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-gray-600 dark:text-gray-300">{t('driver.delivery.distance')}</span>
              <span className="font-medium text-gray-800 dark:text-gray-100">{formatCentsAsCurrency(distanceCents, currency)}</span>
            </div>
          )}
          {weightCents > 0 && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-gray-600 dark:text-gray-300">{t('driver.earn.weight')}</span>
              <span className="font-medium text-gray-800 dark:text-gray-100">{formatCentsAsCurrency(weightCents, currency)}</span>
            </div>
          )}
          {tipCents > 0 && (
            <div className="flex items-center justify-between text-[12px] rounded-md bg-emerald-50 dark:bg-emerald-500/10 px-2 py-1 -mx-2">
              <span className="font-medium text-emerald-700 dark:text-emerald-300">{t('driver.earn.tip')}</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">{formatCentsAsCurrency(tipCents, currency)}</span>
            </div>
          )}
          <div className="border-t border-gray-100 dark:border-gray-800 my-2" />
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-gray-900 dark:text-white">{t('driver.earn.take')}</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              {takeLabel} <span className="text-[10px] font-normal text-gray-500 dark:text-gray-400">({takeCaption})</span>
            </span>
          </div>
          {/* Say what the cut IS. Without this the driver reads "80% of $5.00"
              with no idea what the 80% is a share of, or whether it also
              skimmed their tip. */}
          <p className="mt-2 text-[10px] italic text-gray-500 dark:text-gray-400">
            {t('driver.earn.share', { percent: sharePercent })}
          </p>
          {showTipHelper && (
            <p className="mt-1 text-[10px] italic text-gray-500 dark:text-gray-400">
              {t('driver.earn.tipsChange')}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default EarningsBreakdown;
