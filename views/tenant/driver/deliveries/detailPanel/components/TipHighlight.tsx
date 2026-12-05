import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { DriverPanelOrder } from '../types';
import { formatCentsAsCurrency } from '../../../../../../utils/money';

interface TipHighlightProps {
  orderData: DriverPanelOrder | null;
  feeComponents: NonNullable<DriverPanelOrder['fee_components']> | null;
  isDone: boolean;
}

// Tip highlight - surfaces a positive tip prominently near the top
// of the panel so the driver doesn't have to expand the earnings
// breakdown to see it. When the delivery just completed (≤ 5 min
// ago) AND a tip is present, the pill briefly pulses to celebrate
// the fresh tip. Hidden entirely on legacy orders that don't carry
// a fee_components block or when tip_cents is 0.
const TipHighlight: React.FC<TipHighlightProps> = ({ orderData, feeComponents, isDone }) => {
  const { t } = useTranslator();
  if (!feeComponents) return null;
  const tipCents = Number(feeComponents.tip_cents) || 0;
  if (tipCents <= 0) return null;
  const tipLabel = formatCentsAsCurrency(tipCents);
  // Fresh-tip heuristic: delivered status + delivered timestamp within
  // the last 5 minutes. Falls back gracefully when the timestamp is
  // absent - the pill renders without the pulse animation in that case.
  const freshSourceIso = orderData?.delivered_at ?? null;
  const freshSource = freshSourceIso ? new Date(freshSourceIso) : null;
  const ageMs = freshSource && !Number.isNaN(freshSource.getTime())
    ? Date.now() - freshSource.getTime()
    : Number.POSITIVE_INFINITY;
  const isFreshTip = isDone && ageMs >= 0 && ageMs <= 5 * 60 * 1000;
  return (
    <div className="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 px-2.5 py-[3px] text-[11px] font-semibold ${
          isFreshTip ? 'animate-pulse' : ''
        }`}
        style={isFreshTip ? { animationIterationCount: 3, animationDuration: '1s' } : undefined}
        aria-label={t('driver.tip.received', { amount: tipLabel })}
      >
        <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
        </svg>
        {t('driver.tip.label', { amount: tipLabel })}
      </span>
    </div>
  );
};

export default TipHighlight;
