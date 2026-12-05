import React from 'react';

/**
 * Inline empty-state placeholder for list / table surfaces. Matches the
 * design originally used by AnalyticsView's local EmptyState — chart-bars
 * icon + muted message. Use whenever a fetch resolved successfully but the
 * resulting list is empty, so the user knows the page loaded.
 *
 * For loading skeletons during fetch, see InlineLoader.
 */
const EmptyState: React.FC<{
  message?: string;
  hint?: string;
  icon?: React.ReactNode;
  className?: string;
}> = ({ message = 'Nothing to show yet.', hint, icon, className = '' }) => (
  <div className={`flex h-full min-h-[160px] flex-col items-center justify-center gap-2 text-center text-xs font-medium text-gray-400 dark:text-slate-500 ${className}`}>
    {icon ?? (
      <svg className="h-8 w-8 text-gray-300 dark:text-slate-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    )}
    <span className="text-[13px] text-gray-500 dark:text-slate-400">{message}</span>
    {hint && <span className="max-w-xs text-[11px] text-gray-400 dark:text-slate-500">{hint}</span>}
  </div>
);

export default EmptyState;
