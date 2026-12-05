import React from 'react';

export interface StorePickupBadgeProps {
  /** Compact variant drops the label and shows just the icon (table cells). */
  compact?: boolean;
  /**
   * Dense variant: the smaller `text-[10px]`/`font-semibold` pill the
   * order list cells + card grid use. Keeps the label but matches the
   * other operational badges (Scheduled / Multi-stop / COD) sitting
   * beside it.
   */
  dense?: boolean;
  className?: string;
}

/**
 * Pill marking an order as store pickup (customer collects at the store — no
 * delivery, no driver). Rendered wherever an order is summarised so the
 * fulfillment mode is obvious at a glance. The single source for this badge —
 * the order list cell + card grid render it via `dense`, the detail surfaces
 * via the default size.
 *
 * Shared by the merchant order surfaces and the customer order surfaces: it
 * takes no order data, so both callers get byte-identical markup.
 */
export const StorePickupBadge: React.FC<StorePickupBadgeProps> = ({ compact = false, dense = false, className = '' }) => {
  const sizeClass = compact
    ? 'px-1.5 py-0.5 text-[10px] font-medium'
    : dense
      ? 'gap-0.5 px-1.5 py-[1px] text-[10px] font-semibold'
      : 'gap-1 px-2 py-0.5 text-[11px] font-medium';
  const iconClass = dense ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0';
  return (
    <span
      title="Store pickup — customer collects at the store"
      className={`inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 ${sizeClass} ${className}`}
    >
      <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9.5L12 3l9 6.5M5 10v9a1 1 0 001 1h12a1 1 0 001-1v-9" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20v-6h6v6" />
      </svg>
      {!compact && 'Store pickup'}
    </span>
  );
};
