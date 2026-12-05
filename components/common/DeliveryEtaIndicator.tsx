import React from 'react';
import { formatOrderStamp, parseServerDate } from '../../utils/date';

/**
 * Estimated-delivery / SLA callout — the tinted strip that says when the order
 * is due and whether it is still on track.
 *
 * Promoted verbatim out of `SLAIndicator` in
 * `views/dashboard/orders/components/DeliveryInfo.tsx` so the merchant right
 * rail and the customer order detail paint one implementation. Every class
 * string is byte-identical to that merchant source.
 *
 * Props are primitives on purpose — no `DummyOrder` — so either surface feeds
 * it from whatever shape it already holds. Every optional prop defaults to
 * today's merchant output.
 *
 * Bands: overdue / breached → red, under 15 minutes left → amber, otherwise
 * blue. Delivered and cancelled orders render nothing, as does an order with
 * no estimated instant.
 */
interface DeliveryEtaIndicatorLabels {
  /** Small grey caption above the instant. Merchant: "Estimated delivery". */
  heading?: string;
  /** Red pill. Merchant: "SLA breached". */
  breached?: string;
  /** Amber pill. Merchant: "At risk". */
  atRisk?: string;
  /** Blue pill. Merchant: "On track". */
  onTrack?: string;
}

interface DeliveryEtaIndicatorProps {
  /** The instant the order is due — Date or backend string. */
  estimatedDelivery: Date | string | number | null | undefined;
  /** Raw order status; 'delivered' and 'cancelled' render nothing. */
  status: string;
  /** Backend SLA-breach flag. Forces the red band regardless of the clock. */
  breached?: boolean;
  /**
   * Merchant-only pre-formatted delivery window, printed as "Window: …" under
   * the strip. The customer surface omits it (and the merchant's own
   * `deliveryWindow` is null on every API-sourced order today).
   */
  windowLabel?: string | null;
  /**
   * Copy overrides. Defaults are the merchant's ops vocabulary; the customer
   * surface passes plain-English wording instead of "SLA".
   */
  labels?: DeliveryEtaIndicatorLabels;
}

export const DeliveryEtaIndicator: React.FC<DeliveryEtaIndicatorProps> = ({
  estimatedDelivery,
  status,
  breached = false,
  windowLabel,
  labels,
}) => {
  if (status === 'delivered' || status === 'cancelled') return null;
  const eta = parseServerDate(estimatedDelivery);
  if (!eta) return null;
  const heading = labels?.heading ?? 'Estimated delivery';
  const breachedLabel = labels?.breached ?? 'SLA breached';
  const atRiskLabel = labels?.atRisk ?? 'At risk';
  const onTrackLabel = labels?.onTrack ?? 'On track';
  const now = new Date();
  const minsLeft = Math.round((eta.getTime() - now.getTime()) / 60000);
  const isOverdue = minsLeft < 0;
  const isWarning = !isOverdue && minsLeft < 15;
  return (
    <div className={`rounded-xl border p-3 ${breached || isOverdue ? 'bg-red-50 border-red-200' : isWarning ? 'bg-amber-50 border-amber-200' : 'bg-blue-50 border-blue-200'}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className={`w-4 h-4 ${breached || isOverdue ? 'text-red-500' : isWarning ? 'text-amber-500' : 'text-blue-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <p className="text-[11px] font-medium text-gray-500">{heading}</p>
            <p className={`text-[12px] font-semibold ${breached || isOverdue ? 'text-red-700' : isWarning ? 'text-amber-700' : 'text-blue-700'}`}>
              {formatOrderStamp(eta)}
            </p>
          </div>
        </div>
        {breached || isOverdue ? (
          <span className="px-2 py-0.5 text-[11px] font-semibold bg-red-100 text-red-700 rounded-full border border-red-200">{breachedLabel}</span>
        ) : isWarning ? (
          <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-700 rounded-full border border-amber-200">{atRiskLabel}</span>
        ) : (
          <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-100 text-blue-700 rounded-full border border-blue-200">{onTrackLabel}</span>
        )}
      </div>
      {windowLabel && (
        <p className="text-[11px] text-gray-500 mt-1.5 ml-6">Window: {windowLabel}</p>
      )}
    </div>
  );
};

export default DeliveryEtaIndicator;
