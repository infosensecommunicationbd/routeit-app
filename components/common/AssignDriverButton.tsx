/**
 * AssignDriverButton — the single "Assign driver" affordance used wherever an
 * unassigned order needs a driver. Three variants keep the same action looking
 * native in three different containers while staying visually consistent:
 *
 *   - 'row'   compact orange outline — table rows / dense lists
 *   - 'panel' solid brand blue (#2548AB), fuller — detail panels / right rail
 *   - 'card'  subtle text link — inline on a card body
 *
 * Default label is the sentence-case "Assign driver"; callers can override
 * (e.g. "Reassign driver") via `label`.
 */

import React from 'react';

export interface AssignDriverButtonProps {
  onClick: () => void;
  variant?: 'row' | 'panel' | 'card';
  disabled?: boolean;
  label?: string;
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<AssignDriverButtonProps['variant']>, string> = {
  row: 'inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-white px-2.5 py-1 text-[12px] font-semibold text-orange-700 transition-colors hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50',
  panel: 'inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2548AB] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#1d3a8a] disabled:cursor-not-allowed disabled:opacity-50',
  card: 'inline-flex items-center gap-1 text-[12px] font-semibold text-[#2548AB] transition-colors hover:text-[#1d3a8a] hover:underline disabled:cursor-not-allowed disabled:opacity-50',
};

const AssignDriverButton: React.FC<AssignDriverButtonProps> = ({
  onClick,
  variant = 'row',
  disabled = false,
  label = 'Assign driver',
  className = '',
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`${VARIANT_CLASSES[variant]} ${className}`}
  >
    {label}
  </button>
);

export default AssignDriverButton;
