import React from 'react';

/**
 * Premium card shell used across every driver-dashboard widget.
 * `rounded-2xl border border-gray-100 bg-white shadow-sm` - all three are
 * auto-themed in dark mode by the global `.dashboard-shell.dark-mode`
 * overrides in styles/app.css, so no `dark:` classes are needed here.
 */
export const Card: React.FC<{
  className?: string;
  children: React.ReactNode;
}> = ({ className = '', children }) => (
  <section
    className={`rounded-2xl border border-gray-100 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md ${className}`}
  >
    {children}
  </section>
);

/** Standard card header row - title (+ optional subtitle) on the left,
 *  optional action on the right. */
export const CardHeader: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, className = 'mb-4' }) => (
  <div className={`flex items-start justify-between gap-3 ${className}`}>
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {subtitle && <p className="mt-0.5 text-[11px] text-gray-500">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export default Card;
