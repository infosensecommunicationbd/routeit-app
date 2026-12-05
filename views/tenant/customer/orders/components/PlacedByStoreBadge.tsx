import React from 'react';

export interface PlacedByStoreBadgeProps {
  /** Smaller pill for list cells and cards; default size for the detail header. */
  dense?: boolean;
}

/**
 * Marks an order the store created for the customer. They can follow it and
 * rate, tip or ask for a refund, but only the store can cancel or change it,
 * so the label explains why those actions are missing.
 */
export const PlacedByStoreBadge: React.FC<PlacedByStoreBadgeProps> = ({ dense = false }) => (
  <span
    title="The store created this order for you. Contact the store to change it."
    className={`inline-flex items-center rounded-full bg-indigo-50 font-semibold text-indigo-700 ${
      dense ? 'px-1.5 py-[1px] text-[10px]' : 'px-2 py-0.5 text-[11px]'
    }`}
  >
    Placed by the store
  </span>
);
