import React from 'react';
import { inputClass, inputErrorClass, labelClass, helpTextClass, errorTextClass } from '../constants';

interface StripeKeyFieldProps {
  id: string;
  label: string;
  /** What is stored now, masked (`sk_test_••••4242`), or null when unset. */
  current: string | null;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  help: string;
  error?: string;
  disabled?: boolean;
  /** Secret fields render as a password input until revealed. */
  secret?: boolean;
}

/**
 * One key input, with what is already stored shown above it.
 *
 * Always starts blank. The stored value cannot be loaded into the field
 * because the API does not return it — so the mask above is the only way an
 * admin can tell whether anything is saved, and blank has to mean "leave it
 * alone" rather than "clear it".
 *
 * Reveal is offered because these are pasted, and a half-pasted key is the
 * most common reason a save fails. It defaults to hidden so a key does not sit
 * in plain text on a shared screen.
 */
const StripeKeyField: React.FC<StripeKeyFieldProps> = ({
  id,
  label,
  current,
  value,
  onChange,
  placeholder,
  help,
  error,
  disabled,
  secret,
}) => {
  const [revealed, setRevealed] = React.useState(false);

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={`${labelClass} mb-0`}>
          {label}
        </label>
        {current ? (
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{current}</span>
        ) : (
          <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">Not set</span>
        )}
      </div>

      <div className="relative">
        <input
          id={id}
          type={secret && !revealed ? 'password' : 'text'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-help`}
          className={`${error ? inputErrorClass : inputClass} ${secret ? 'pr-16' : ''}`}
        />
        {secret && value !== '' && (
          <button
            type="button"
            onClick={() => setRevealed((shown) => !shown)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            {revealed ? 'Hide' : 'Show'}
          </button>
        )}
      </div>

      <p id={`${id}-help`} className={helpTextClass}>
        {help}
      </p>
      {error && <p className={errorTextClass}>{error}</p>}
    </div>
  );
};

export default StripeKeyField;
