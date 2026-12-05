import React, { useEffect, useState } from 'react';
import { formatElapsed } from '../../utils/relativeTime';
import { isTerminalStatus } from '../../services/orderStatus';

/*
 * "How long has this order been open?" — the elapsed-time chip shared by the
 * merchant and driver order surfaces.
 *
 * An order row shows when it was created and (sometimes) an ETA, neither of
 * which answers the question a dispatcher or driver actually asks while
 * scanning a list: has this been sitting for ten minutes or five hours? This
 * renders that number directly and keeps it ticking without a refetch.
 *
 * A finished order stops counting and reports the total instead ("Took 42m"),
 * so history rows don't show an age that grows forever.
 */

interface OrderAgeProps {
  /** ISO string / Date the order was created. Nothing renders without it. */
  createdAt?: string | Date | null;
  /** Completion stamp (delivered_at). Turns the live clock into a total. */
  endedAt?: string | Date | null;
  /** Order status — a terminal one stops the clock even when `endedAt` is
   *  missing (a failed/cancelled order has no delivered_at). */
  status?: string | null;
  /** Show the leading clock icon. Off for dense table cells. */
  icon?: boolean;
  className?: string;
}

/** Live orders escalate with age so a stale one stands out in a long list.
 *  Ended orders are always neutral — the total is information, not an alarm. */
const toneFor = (minutes: number): string => {
  if (minutes >= 180) return 'text-rose-600 dark:text-rose-400';
  if (minutes >= 60) return 'text-amber-600 dark:text-amber-400';
  return 'text-gray-400 dark:text-gray-500';
};

const ClockIcon: React.FC = () => (
  <svg className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5V12l2.75 1.75" />
  </svg>
);

export const OrderAge: React.FC<OrderAgeProps> = ({ createdAt, endedAt, status, icon = true, className = '' }) => {
  const ended = !!endedAt || isTerminalStatus(status);
  // Re-render every 30s so a running clock stays honest between data refreshes.
  // Ended rows never tick — no timer is started for them.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (ended) return;
    const iv = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(iv);
  }, [ended]);

  if (!createdAt) return null;
  const startMs = new Date(createdAt).getTime();
  if (Number.isNaN(startMs)) return null;

  // A finished order measures created → finished; a live one measures against
  // the ticking clock.
  const endMs = endedAt ? new Date(endedAt).getTime() : null;
  if (ended && (endMs === null || Number.isNaN(endMs))) return null;

  const value = formatElapsed(createdAt, ended && endMs !== null ? endMs : now);
  if (!value) return null;

  const minutes = Math.max(0, Math.floor(((ended && endMs !== null ? endMs : now) - startMs) / 60000));
  const tone = ended ? 'text-gray-400 dark:text-gray-500' : toneFor(minutes);

  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-medium tabular-nums whitespace-nowrap ${tone} ${className}`}
      title={ended ? `Completed in ${value}` : `Placed ${value} ago`}
    >
      {icon && <ClockIcon />}
      {ended ? `Took ${value}` : value}
    </span>
  );
};

export default OrderAge;
