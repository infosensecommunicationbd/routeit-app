import React from 'react';

const STEPS = ['Account created', 'Email verified', 'Choose a plan'] as const;

/**
 * Where a brand-new merchant is in getting set up.
 *
 * Only shown on their first visit to the pricing step: the first two steps
 * are genuinely behind them (they cannot sign in unverified), so the strip is
 * a true sequence rather than decoration.
 */
export const SignupProgress: React.FC = () => (
  <ol className="flex flex-wrap items-center gap-x-3 gap-y-2" aria-label="Setup progress">
    {STEPS.map((label, index) => {
      const done = index < STEPS.length - 1;
      return (
        <li key={label} className="flex items-center gap-2">
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
              done
                ? 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900'
                : 'bg-[#2548AB] text-white'
            }`}
            aria-hidden="true"
          >
            {done ? '✓' : index + 1}
          </span>
          <span
            className={`text-[12px] font-semibold ${done ? 'text-gray-500 dark:text-slate-400' : 'text-gray-900 dark:text-white'}`}
            aria-current={done ? undefined : 'step'}
          >
            {label}
          </span>
          {index < STEPS.length - 1 && <span className="hidden h-px w-8 bg-gray-200 sm:block dark:bg-slate-700" aria-hidden="true" />}
        </li>
      );
    })}
  </ol>
);
