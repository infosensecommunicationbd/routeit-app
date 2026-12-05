import React from 'react';

/**
 * Shared settings primitives so every tab renders the same card chrome,
 * section headers, and form-field layout instead of re-implementing the
 * Tailwind by hand. Brand blue (#2548AB) and sentence-case copy throughout.
 */

export const fieldInputClass =
  'w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 text-[12px] text-gray-900 placeholder-gray-400 transition-colors focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20';

interface SettingsSectionProps {
  title: string;
  description?: string;
  icon?: React.FC<{ className?: string }>;
  /** Optional control rendered on the right of the header (e.g. a Save button or toggle). */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/** White card with a bordered header (title + description + optional action) and a padded body. */
export const SettingsSection: React.FC<SettingsSectionProps> = ({ title, description, icon: Icon, action, children, className }) => (
  <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden ${className ?? ''}`}>
    <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {Icon && <Icon className="w-4 h-4 text-[#2548AB]" />}
          <h3 className="text-[13px] font-semibold text-gray-900">{title}</h3>
        </div>
        {description && <p className="text-[11px] text-gray-500 mt-0.5">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
    <div className="p-6">{children}</div>
  </div>
);

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}

/** Label + control + optional hint, stacked. Use with `fieldInputClass` inputs. */
export const FormField: React.FC<FormFieldProps> = ({ label, htmlFor, hint, className, children }) => (
  <div className={className}>
    <label htmlFor={htmlFor} className="block text-[11px] font-semibold tracking-wide text-gray-700 mb-1.5">{label}</label>
    {children}
    {hint && <p className="text-[11px] text-gray-500 mt-1.5">{hint}</p>}
  </div>
);

/** Primary brand-blue button used for section Save actions. */
export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, children, ...props }) => (
  <button
    {...props}
    className={`px-5 py-2 text-[12px] font-semibold rounded-lg bg-[#2548AB] text-white shadow-sm transition-colors hover:bg-[#1a3278] disabled:cursor-not-allowed disabled:opacity-50 ${className ?? ''}`}
  >
    {children}
  </button>
);
