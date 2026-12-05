/**
 * MarkCollectedButton — the "mark collected" affordance for a store-pickup
 * order that has no driver to assign. The customer collects at the counter, so
 * instead of dispatching a courier the merchant taps this to move the order
 * straight to delivered. Mirrors AssignDriverButton's variant API so the same
 * action looks native in each container:
 *
 *   - 'row'  compact emerald outline — table rows / dense lists
 *   - 'card' fuller emerald button — order card footer
 *
 * Stops click propagation itself so it never also triggers the surrounding
 * row/card open-detail handler.
 */

import React from 'react';

export interface MarkCollectedButtonProps {
  onClick: () => void;
  variant?: 'row' | 'card';
  disabled?: boolean;
  label?: string;
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<MarkCollectedButtonProps['variant']>, string> = {
  row: 'inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[12px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50',
  card: 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50',
};

const MarkCollectedButton: React.FC<MarkCollectedButtonProps> = ({
  onClick,
  variant = 'row',
  disabled = false,
  label = 'Mark collected',
  className = '',
}) => (
  <button
    type="button"
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    disabled={disabled}
    title="Advance this store-pickup order to its next stage"
    className={`${VARIANT_CLASSES[variant]} ${className}`}
  >
    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
    {label}
  </button>
);

export default MarkCollectedButton;
