import React from 'react';
import type { CustomerOrderWithExtras } from '../types';

interface TipCallToActionProps {
  order: CustomerOrderWithExtras;
  onOpen: () => void;
}

/** Tip-your-driver CTA. Surfaces only inside the 7-day window
 *  when no tip has been recorded yet so a delivered order
 *  isn't permanently nagged about tipping. */
export const TipCallToAction: React.FC<TipCallToActionProps> = ({ order, onOpen }) => {
  return (
    <div className="rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 to-amber-100 p-4 shadow-sm dark:border-amber-500/40 dark:from-amber-500/10 dark:to-amber-500/15">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-200/70 dark:bg-amber-500/30">
          <svg className="h-4 w-4 text-amber-700 dark:text-amber-200" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
          </svg>
        </div>
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold text-amber-900 dark:text-amber-100">Tip your driver</h3>
          <p className="mt-1 text-[11px] text-amber-800/80 dark:text-amber-200/80">Show <span data-no-sentence-case="true">{order.driver ? order.driver.split(' ')[0] : 'your driver'}</span> some love for the delivery.</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-amber-600"
      >
        Add a tip
      </button>
    </div>
  );
};

export default TipCallToAction;
