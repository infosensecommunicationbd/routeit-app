import React from 'react';

interface UndoStatusBarProps {
  /** Order reference the held change applies to, e.g. "#rosh-pip-0006". */
  orderLabel: string;
  /** Human status label, e.g. "Delivered". */
  statusLabel: string;
  secondsLeft: number;
  onUndo: () => void;
}

/**
 * The "still time to take it back" bar for a held terminal status change.
 *
 * Deliberately amber rather than green: nothing has been saved yet, and a
 * success tone would tell the operator the job is done at the exact moment
 * they might still want to stop it.
 */
export const UndoStatusBar: React.FC<UndoStatusBarProps> = ({
  orderLabel,
  statusLabel,
  secondsLeft,
  onUndo,
}) => (
  <div
    role="alert"
    className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-xl border border-amber-400/40 bg-gray-900 px-4 py-3 text-[12px] font-medium text-white shadow-2xl"
  >
    <svg className="h-4 w-4 shrink-0 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l2.5 2.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
    <span>
      {orderLabel} marked <span className="font-semibold">{statusLabel.toLowerCase()}</span> — saving in {secondsLeft}s
    </span>
    <button
      type="button"
      onClick={onUndo}
      className="ml-1 rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/20"
    >
      Undo
    </button>
  </div>
);

export default UndoStatusBar;
