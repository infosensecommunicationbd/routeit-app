import React from 'react';

/**
 * Compact loading indicator for in-page list/section fetches. Smaller and
 * less visually heavy than SplashLoader (which is the full-screen variant
 * used for the app shell). Pair with EmptyState — show this while fetching,
 * show EmptyState when the fetch resolves with no rows.
 */
const InlineLoader: React.FC<{ message?: string; className?: string }> = ({
  message = 'Loading…',
  className = '',
}) => (
  <div
    className={`flex h-full min-h-[160px] flex-col items-center justify-center gap-2 text-xs text-gray-400 dark:text-slate-500 ${className}`}
    role="status"
    aria-live="polite"
  >
    <svg className="h-6 w-6 animate-spin text-[#2548AB]" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
      <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
    </svg>
    <span className="text-[12px] font-medium text-gray-500 dark:text-slate-400">{message}</span>
  </div>
);

export default InlineLoader;
