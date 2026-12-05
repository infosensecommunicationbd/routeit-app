import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import { STATUS_ORDER } from '../constants';
import { driverStatusLabel } from '../../statusLabels';
import { orderStatusBadge } from '../../../../../../services/orderStatus';

/** Banner copy per terminal-negative status. A cancelled run must never read
 *  "Delivery failed" — the two are different outcomes for the driver (and for
 *  the merchant / customer notified about them). Colours come from the
 *  canonical ORDER_STATUS_BADGE palette so the banner matches the status pill
 *  on the card above it. */
const ENDED_LABEL: Record<'failed' | 'cancelled', string> = {
  failed: 'driver.home.activity.failed',
  cancelled: 'driver.home.activity.cancelled',
};

/** Why / when / by whom the run ended — the context the merchant's cancelled
 *  and failed banners carry. Every field optional: legacy rows recorded none. */
export interface EndedRunDetail {
  reason?: string | null;
  /** Free-text failure notes, printed under the reason. */
  notes?: string | null;
  /** Actor clause already resolved from the driver's side ("the customer",
   *  "the merchant", "you"). Cancellations only. */
  byLabel?: string | null;
  /** Already-formatted instant the run ended. */
  at?: string | null;
}

interface StatusProgressProps {
  /** The terminal-negative status this run ended in, or null while it is still
   *  on the happy path (or already delivered). */
  endedStatus: 'failed' | 'cancelled' | null;
  currentStepIndex: number;
  endedDetail?: EndedRunDetail | null;
}

const StatusProgress: React.FC<StatusProgressProps> = ({ endedStatus, currentStepIndex, endedDetail }) => {
  const { t } = useTranslator();
  const badge = endedStatus ? orderStatusBadge(endedStatus) : null;
  // "Cancelled by the customer on Sep 9, 3:12 PM" — mirrors the merchant
  // banner's stamp line, worded from the driver's side.
  const stampLine = endedStatus === 'cancelled' && endedDetail && (endedDetail.byLabel || endedDetail.at)
    ? t(`driver.ended.cancelled${endedDetail.byLabel ? 'By' : ''}${endedDetail.at ? 'On' : ''}`, { by: endedDetail.byLabel ?? '', time: endedDetail.at ?? '' })
    : endedStatus === 'failed' && endedDetail?.at
      ? t('driver.ended.failedOn', { time: endedDetail.at })
      : null;
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      {endedStatus && badge ? (
        <div className={`px-3 py-2 rounded-lg ${badge.bg}`}>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${badge.dot}`} />
            <span className={`text-[12px] font-semibold ${badge.text}`}>{t(ENDED_LABEL[endedStatus])}</span>
          </div>
          {endedDetail?.reason && (
            <p className={`mt-1 text-[11px] ${badge.text}`}>{endedDetail.reason}</p>
          )}
          {endedDetail?.notes && (
            <p className={`mt-0.5 text-[11px] italic ${badge.text} opacity-80`}>{endedDetail.notes}</p>
          )}
          {stampLine && (
            <p className={`mt-1 text-[10px] ${badge.text} opacity-70`}>{stampLine}</p>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1">
          {STATUS_ORDER.map((step, i) => {
            const isCompleted = i < currentStepIndex;
            const isCurrent = i === currentStepIndex;
            return (
              <div key={step} className="flex-1 flex flex-col items-center gap-1.5">
                <div className={`h-1.5 w-full rounded-full transition-all ${
                  isCompleted ? 'bg-[#2548AB]' :
                  isCurrent ? 'bg-[#2548AB] ring-2 ring-[#2548AB]/20' :
                  'bg-gray-100 dark:bg-gray-700'
                }`} />
                <span className={`text-[10px] font-medium ${
                  isCompleted || isCurrent ? 'text-[#2548AB] dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'
                }`}>
                  {driverStatusLabel(step)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StatusProgress;
