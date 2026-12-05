import React, { useState } from 'react';
import { EyeIcon, EyeOffIcon } from './icons';
import { FieldError, SpaceWarning } from './Alerts';
import RequiredMark from '../../../components/common/RequiredMark';

interface AuthPasswordInputProps {
  id: string;
  label: React.ReactNode;
  fieldKey: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  autoComplete?: 'current-password' | 'new-password';
  required?: boolean;
  errored?: boolean;
  error?: string;
  showError?: boolean;
  spaceWarning?: boolean;
  spaceSubject?: string;
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
  maxLength?: number;
  minLength?: number;
}

const AuthPasswordInput: React.FC<AuthPasswordInputProps> = ({
  id,
  label,
  fieldKey,
  value,
  onChange,
  onBlur,
  placeholder = 'Enter your password',
  autoComplete = 'current-password',
  required,
  errored,
  error,
  showError,
  spaceWarning,
  spaceSubject = 'password',
  visible: visibleProp,
  onVisibleChange,
  maxLength = 128,
  minLength,
}) => {
  const [localVisible, setLocalVisible] = useState(false);
  const visible = visibleProp ?? localVisible;
  const setVisible = (v: boolean) => {
    if (onVisibleChange) onVisibleChange(v);
    else setLocalVisible(v);
  };

  return (
    <div className="space-y-2" data-field={fieldKey}>
      <label htmlFor={id} className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
        {label}{required ? <RequiredMark /> : null}
      </label>
      <div className="relative">
        <input
          id={id}
          required={required}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          aria-invalid={errored}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          minLength={minLength}
          maxLength={maxLength}
          className={`w-full rounded-xl border bg-white px-4 py-3 pr-12 font-semibold text-slate-800 outline-none transition placeholder:font-medium hover:border-slate-300 focus:border-[var(--dash-accent,#2548AB)] focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--dash-accent,#2548AB)_14%,transparent)] ${errored ? 'border-red-300 focus:border-red-400 focus:shadow-[0_0_0_4px_rgba(248,113,113,0.15)]' : 'border-slate-200'}`}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          className="absolute right-3 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center text-slate-400 transition hover:text-[var(--dash-accent,#2548AB)]"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      <SpaceWarning visible={!!spaceWarning} subject={spaceSubject} />
      {showError && <FieldError error={error} />}
    </div>
  );
};

export default AuthPasswordInput;
