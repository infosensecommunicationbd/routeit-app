import React from 'react';

/**
 * "New customer" / "Repeat customer (N orders)" chip.
 *
 * The primitive behind the merchant order detail's customer-intelligence chip
 * (`views/dashboard/orders/components/SourceBadge.tsx` → CustomerIntelligence),
 * with the same wording and classes, so the driver delivery detail reads the
 * customer's history exactly the way the merchant does. Takes the raw count
 * rather than an order shape so neither surface's order type leaks in.
 *
 * `null`/`undefined` means unknown (a walk-in / guest order with no linked
 * customer record) — nothing renders rather than guessing "New customer".
 */
const CustomerOrderCountChip: React.FC<{
  orderCount: number | null | undefined;
  className?: string;
}> = ({ orderCount, className = '' }) => {
  if (orderCount == null) return null;
  const isRepeat = orderCount > 1;
  return isRepeat ? (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-700 rounded-full border border-amber-200 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 ${className}`}>
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
      Repeat customer ({orderCount} orders)
    </span>
  ) : (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-gray-50 text-gray-500 rounded-full border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 ${className}`}>
      New customer
    </span>
  );
};

export default CustomerOrderCountChip;
