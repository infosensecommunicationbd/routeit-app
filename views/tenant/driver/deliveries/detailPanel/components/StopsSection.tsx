import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { DriverPanelOrder } from '../types';
import { dropoffTypeLabels } from '../../../../../dashboard/orders/advancedCreate/constants';
import { formatInMerchantTz } from '../../../../../../utils/date';

interface StopsSectionProps {
  orderData: DriverPanelOrder | null;
}

// Human label for a stop's handoff style. Plain 'customer' is the default
// handoff and reads as noise on a run sheet, so it renders no chip - the
// same suppression DeliveryNotes applies to the final stop.
const handoffLabel = (dropoffType: string | null | undefined, t: (key: string) => string): string | null => {
  const dt = dropoffType?.trim();
  if (!dt || dt === 'customer') return null;
  return dt in dropoffTypeLabels ? t(`driver.stops.handoff.${dt}`) : dt.replace(/_/g, ' ');
};

// Multi-stop run sheet - every dropoff on a batched order with its contact,
// notes, handoff style, proof flag and completion state, mirroring the
// merchant "Stops (N)" list. The Route section keeps the pickup → final
// dropoff summary; this fills in everything between. Hidden on single-stop
// orders (RouteSection already covers the one dropoff) and on mock rows.
const StopsSection: React.FC<StopsSectionProps> = ({ orderData }) => {
  const { t } = useTranslator();
  const stops = orderData?.stops ?? [];
  if (stops.length <= 1) return null;
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex items-center gap-1.5 mb-2">
        <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
          {t('driver.delivery.stops')}
        </h4>
        <span className="text-[11px] text-gray-400 dark:text-gray-500">{stops.length}</span>
      </div>
      <ol className="space-y-2.5">
        {stops.map((stop, idx) => {
          const done = stop.status === 'completed';
          const handoff = handoffLabel(stop.dropoff_type, t);
          const completedStamp = done && stop.completed_at
            ? formatInMerchantTz(stop.completed_at, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
            : null;
          return (
            <li key={`${stop.address}-${idx}`} className="flex items-start gap-2.5">
              {done ? (
                <span
                  className="mt-0.5 w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center shrink-0"
                  aria-label={t('driver.stops.completedAria', { number: idx + 1 })}
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
              ) : (
                <span className="mt-0.5 w-5 h-5 rounded-full bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300 flex items-center justify-center text-[10px] font-bold shrink-0">
                  {idx + 1}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-[12px] font-semibold text-gray-800 dark:text-gray-100 truncate">
                    {stop.customer_name?.trim() || t('driver.stops.recipient', { number: idx + 1 })}
                  </p>
                  {stop.phone && (
                    <a
                      href={`tel:${stop.phone}`}
                      className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                    >
                      {stop.phone}
                    </a>
                  )}
                </div>
                {stop.address && (
                  <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-snug">{stop.address}</p>
                )}
                {(handoff || stop.proof_required || completedStamp) && (
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {handoff && (
                      <span className="inline-flex items-center text-[10px] font-medium rounded-full border border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 px-2 py-[2px]">
                        {handoff}
                      </span>
                    )}
                    {stop.proof_required && (
                      <span className="inline-flex items-center text-[10px] font-medium rounded-full border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 px-2 py-[2px]">
                        {t('driver.stops.proofRequired')}
                      </span>
                    )}
                    {completedStamp && (
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-300">
                        {t('driver.stops.completedAt', { time: completedStamp })}
                      </span>
                    )}
                  </div>
                )}
                {stop.notes?.trim() && (
                  <p className="mt-1 text-[11px] italic text-gray-500 dark:text-gray-400 leading-snug">
                    "{stop.notes.trim()}"
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default StopsSection;
