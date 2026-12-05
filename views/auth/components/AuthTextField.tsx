import React, { forwardRef } from 'react';
import { FieldError, FieldHint, SpaceWarning } from './Alerts';
import RequiredMark from '../../../components/common/RequiredMark';

interface AuthTextFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: React.ReactNode;
  fieldKey: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  spaceWarning?: boolean;
  spaceSubject?: string;
  showError?: boolean;
}

const AuthTextField = forwardRef<HTMLInputElement, AuthTextFieldProps>(
  ({ label, fieldKey, value, onChange, error, hint, spaceWarning, spaceSubject, showError, id, required, ...inputProps }, ref) => {
    const inputId = id ?? `auth-${fieldKey}`;
    const errored = !!(showError && error);
    return (
      <div className="space-y-2" data-field={fieldKey}>
        <label htmlFor={inputId} className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
          {label}{required ? <RequiredMark /> : null}
        </label>
        <input
          {...inputProps}
          required={required}
          id={inputId}
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={errored}
          className={`w-full rounded-xl border bg-white px-4 py-3 font-semibold text-slate-800 outline-none transition placeholder:font-medium hover:border-slate-300 focus:border-[var(--dash-accent,#2548AB)] focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--dash-accent,#2548AB)_14%,transparent)] ${errored ? 'border-red-300 focus:border-red-400 focus:shadow-[0_0_0_4px_rgba(248,113,113,0.15)]' : 'border-slate-200'}`}
        />
        <SpaceWarning visible={!!spaceWarning} subject={spaceSubject} />
        {showError && <FieldError error={error} />}
        <FieldHint hint={hint} />
      </div>
    );
  },
);

AuthTextField.displayName = 'AuthTextField';

export default AuthTextField;
