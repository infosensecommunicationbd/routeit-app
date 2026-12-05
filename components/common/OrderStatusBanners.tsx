import React from 'react';
import { formatOrderStamp } from '../../utils/date';

/**
 * Terminal-state banners for the order detail surfaces (merchant + customer).
 *
 * Promoted verbatim out of
 * `views/dashboard/orders/dialogs/orderDetail/components/StatusBanners.tsx`
 * so both pages paint the same callout from one implementation. Every class
 * string is byte-identical to that merchant source.
 *
 * The props are primitives on purpose — no `DummyOrder`, no customer payload
 * type — so either surface can feed it from whatever shape it already holds.
 * Optional props default to today's merchant output: pass nothing extra and the
 * banner renders exactly what the merchant page has always rendered.
 */

interface CancelledBannerProps {
  /** Cancellation reason text. Nothing renders when it's absent. */
  reason?: string | null;
  /**
   * Optional bold label printed before `reason` (customer surface uses
   * "Reason:"). Omitted on the merchant, which prints the bare reason.
   */
  reasonLabel?: string;
  /** Instant the order was cancelled — Date or ISO string. */
  cancelledAt?: Date | string | number | null;
  /**
   * Optional actor clause, e.g. "you" / "the merchant", producing
   * "Cancelled by you on …". Merchant omits it.
   */
  cancelledByLabel?: string | null;
  /** Optional closing line (customer surface uses it for the reorder hint). */
  footerHint?: React.ReactNode;
}

export const CancelledBanner: React.FC<CancelledBannerProps> = ({
  reason,
  reasonLabel,
  cancelledAt,
  cancelledByLabel,
  footerHint,
}) => {
  const stamp = cancelledAt !== undefined && cancelledAt !== null ? formatOrderStamp(cancelledAt) : null;
  const byClause = cancelledByLabel ? ` by ${cancelledByLabel}` : '';
  const stampLine = stamp ? `Cancelled${byClause} on ${stamp}` : (cancelledByLabel ? `Cancelled${byClause}` : null);

  return (
    <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center shrink-0">
          <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </div>
        <div className="flex-1">
          <p className="text-[13px] font-semibold text-red-800">Order cancelled</p>
          {reason && (
            <p className="text-[12px] text-red-600 mt-1">
              {reasonLabel ? <><span className="font-medium">{reasonLabel}</span>{' '}</> : null}{reason}
            </p>
          )}
          {stampLine && <p className="text-[11px] text-red-400 mt-1.5">{stampLine}</p>}
          {footerHint && <p className="text-[12px] text-red-600 mt-1.5">{footerHint}</p>}
        </div>
      </div>
    </div>
  );
};

interface FailedBannerProps {
  /** Failure reason text. Nothing renders when it's absent. */
  reason?: string | null;
  /** Free-text failure notes, printed italic under the reason. */
  notes?: string | null;
  /**
   * Merchant-only attempt counter, rendered as "· Attempt #n" after the title.
   * The customer surface omits it.
   */
  attemptCount?: number | null;
}

export const FailedBanner: React.FC<FailedBannerProps> = ({ reason, notes, attemptCount }) => {
  const showAttempt = attemptCount !== undefined && attemptCount !== null;

  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
          <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
        </div>
        <div className="flex-1">
          <p className="text-[13px] font-semibold text-rose-800">{showAttempt ? <>Delivery failed &middot; Attempt #{attemptCount}</> : 'Delivery failed'}</p>
          {reason && <p className="text-[12px] text-rose-600 mt-1">{reason}</p>}
          {notes && <p className="text-[11px] text-rose-500 mt-1 italic">{notes}</p>}
        </div>
      </div>
    </div>
  );
};
