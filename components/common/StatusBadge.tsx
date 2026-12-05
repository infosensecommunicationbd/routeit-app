/**
 * StatusBadge — the single status pill used across every surface that shows an
 * order / delivery status (merchant tables, driver cards, customer portal,
 * public tracker). It resolves the DISPLAY label via `orderStatusLabel` and the
 * colours via the canonical `orderStatusBadge` map, so a given backend status
 * reads with the same word and the same colour everywhere ("On the way", blue —
 * never "In transit" or a one-off palette).
 *
 * Pass the raw backend status string (e.g. 'in_transit'); the component does
 * the label + colour lookup. Unknown values fall back to a neutral gray pill
 * with a humanised label rather than a raw snake_case token.
 */

import React from 'react';
import { orderStatusLabelFor, orderStatusBadge } from '../../services/orderStatus';

export interface StatusBadgeProps {
  /** Raw backend status string (e.g. 'pending', 'in_transit'). */
  status: string;
  /** Pill density. 'sm' is the compact row/table size; 'md' the default;
   *  'order' is the order list/card/table pill shared by the merchant orders
   *  table and the customer "My orders" surfaces. */
  size?: 'sm' | 'md' | 'order';
  /** Extra classes appended to the pill (e.g. layout / margins). */
  className?: string;
  /** Store-pickup order — relabels via the shared pickup vocabulary
   *  (Preparing / Ready for pickup / Collected) AND paints the "ready" stage
   *  emerald, so a pickup order waiting at the counter never reads as the
   *  violet courier "Picked up". */
  storePickup?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<StatusBadgeProps['size']>, { pill: string; dot: string }> = {
  sm: { pill: 'px-2 py-[2px] text-[11px]', dot: 'h-[6px] w-[6px]' },
  md: { pill: 'px-2.5 py-[3px] text-[12px]', dot: 'h-2 w-2' },
  order: { pill: 'px-2.5 py-[3px] text-[11px]', dot: 'h-[6px] w-[6px]' },
};

/** Display-only chrome for a store-pickup order sitting at "Ready for pickup"
 *  (backend picked_up / in_transit) — emerald, distinct from the violet courier
 *  "Picked up" pill, so waiting orders are spottable on every surface. */
const PICKUP_READY_STYLE = {
  text: 'text-emerald-700 dark:text-emerald-200',
  bg: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-500/20',
  dot: 'bg-emerald-500',
};

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md', className = '', storePickup }) => {
  const isPickupReady = !!storePickup && (status === 'picked_up' || status === 'in_transit');
  const badge = isPickupReady ? PICKUP_READY_STYLE : orderStatusBadge(status);
  const sizeCls = SIZE_CLASSES[size];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${sizeCls.pill} ${badge.bg} ${badge.text} ${className}`}
    >
      <span className={`shrink-0 rounded-full ${sizeCls.dot} ${badge.dot}`} />
      {orderStatusLabelFor(status, { storePickup })}
    </span>
  );
};

export default StatusBadge;
