import React from 'react';

/*
 * Shared header for the step cards: a numbered bubble, title, one-line
 * subtitle and an optional right-hand summary (a count, a status pill).
 * Both steps use it so the rail's numbers and the cards' numbers match.
 */

interface StepCardHeaderProps {
  number: number;
  title: string;
  subtitle: string;
  aside?: React.ReactNode;
  asideTone?: 'done' | 'neutral';
}

const StepCardHeader: React.FC<StepCardHeaderProps> = ({ number, title, subtitle, aside, asideTone = 'neutral' }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2548AB]/10 text-[11px] font-bold text-[#2548AB] dark:bg-blue-500/20 dark:text-blue-200" aria-hidden="true">
        {number}
      </span>
      <div className="min-w-0">
        <h3 className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">
          <span className="sr-only">Step {number}: </span>{title}
        </h3>
        <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">{subtitle}</p>
      </div>
    </div>
    {aside && (
      typeof aside === 'string' ? (
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
          asideTone === 'done'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200'
            : 'border-gray-200 bg-gray-50 text-gray-600 dark:border-slate-600 dark:bg-slate-700/60 dark:text-slate-200'
        }`}>
          {aside}
        </span>
      ) : aside
    )}
  </div>
);

export default StepCardHeader;
