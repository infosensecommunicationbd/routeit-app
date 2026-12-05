import React, { useState } from 'react';
import RequiredMark from './RequiredMark';

/**
 * Compact password input with a show/hide toggle, sized to match the
 * dashboard form aesthetic used by AddDriverModal / AddCustomerModal /
 * the driver & customer edit pages. Defaults to type="password" so the
 * value is masked on initial render — never starts visible.
 *
 * Validation is owned by the caller; this component only renders the input
 * shell (label, toggle, optional inline error). Pair with helpers from
 * `utils/authValidation.ts` (`evaluatePasswordStrength`,
 * `validatePasswordMatch`) to wire it up consistently with the rest of the
 * auth surface.
 */
interface PasswordFieldProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  /** Inline validation error rendered under the field. */
  error?: string | null;
  /** Helper text rendered under the field when no error is showing. */
  helperText?: string;
  /** Marks the label with a red asterisk. Visual only. */
  required?: boolean;
  autoComplete?: 'new-password' | 'current-password' | 'off';
  disabled?: boolean;
  /** Override the input/label class to match the surrounding form's
   *  styling. Defaults to the AddDriverModal / AddCustomerModal pattern. */
  inputClass?: string;
  labelClass?: string;
}

const DEFAULT_INPUT_CLASS =
  'w-full pr-10 px-3 py-2 bg-white border rounded-xl text-[12px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 transition-all';
const DEFAULT_LABEL_CLASS =
  'block text-[11px] font-medium text-gray-700 mb-1 uppercase tracking-wide';

const PasswordField: React.FC<PasswordFieldProps> = ({
  id,
  label,
  value,
  onChange,
  onBlur,
  placeholder,
  error,
  helperText,
  required,
  autoComplete = 'new-password',
  disabled,
  inputClass,
  labelClass,
}) => {
  const [visible, setVisible] = useState(false);
  const errored = Boolean(error);

  const baseInputCls = inputClass ?? DEFAULT_INPUT_CLASS;
  const stateCls = errored
    ? ' border-red-300 focus:ring-red-200 focus:border-red-400'
    : ' border-gray-200 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40';

  return (
    <div>
      <label htmlFor={id} className={labelClass ?? DEFAULT_LABEL_CLASS}>
        {label}{required && <RequiredMark />}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          className={`${baseInputCls} pr-10${stateCls}`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-400 hover:text-gray-700 transition-colors"
          aria-label={visible ? 'Hide password' : 'Show password'}
          tabIndex={-1}
        >
          {visible ? (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.542-7a9.97 9.97 0 011.563-3.029M6.228 6.228A9.972 9.972 0 0112 5c4.478 0 8.268 2.943 9.542 7a9.973 9.973 0 01-4.132 5.411M3 3l18 18" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          )}
        </button>
      </div>
      {error ? (
        <p className="mt-1 text-[10px] text-red-500">{error}</p>
      ) : helperText ? (
        <p className="mt-1 text-[10px] text-gray-500">{helperText}</p>
      ) : null}
    </div>
  );
};

export default PasswordField;
