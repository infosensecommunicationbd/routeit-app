import React, { useState } from 'react';

/**
 * Explanatory copy for the `Notify customer` reporting tag. Lives here (next to
 * the tooltip that renders it) so the merchant Tags editor and the read-only
 * customer Tags section quote the exact same sentence.
 */
export const NOTIFY_CUSTOMER_TOOLTIP = 'Triggers an automatic notification to the customer when this order status changes.';

export interface TagTooltipProps {
  /** Tooltip body copy. */
  text: string;
  /** The chip the tooltip is anchored to. */
  children: React.ReactNode;
}

/**
 * Inline tooltip wrapper — only renders for tags that have explanatory copy.
 *
 * Promoted verbatim out of `views/dashboard/orders/components/TagChips.tsx`
 * (where it was module-private) so the customer order-details Tags section
 * shows the identical panel. Hover *and* focus/blur are both wired so the
 * tooltip stays keyboard-reachable.
 */
export const TagTooltip: React.FC<TagTooltipProps> = ({ text, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <span className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-20 w-56 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-2 text-[10px] font-medium leading-4 text-white shadow-xl">
          {text}
          <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-slate-900" />
        </span>
      )}
    </span>
  );
};

export default TagTooltip;
