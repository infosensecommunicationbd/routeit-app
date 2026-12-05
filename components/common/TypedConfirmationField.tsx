import React from 'react';
import RequiredMark from './RequiredMark';

/** The word a user must type to confirm an irreversible action. Sent to the
 *  API verbatim as `confirmation` — the server checks it too. */
export const DELETE_CONFIRMATION_WORD = 'DELETE';

/** Case-sensitive exact match — "delete" or " DELETE " do not count. */
export function isConfirmationTyped(value: string, expected: string = DELETE_CONFIRMATION_WORD): boolean {
  return value === expected;
}

interface TypedConfirmationFieldProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  /** Word the user has to type. Defaults to DELETE. */
  expected?: string;
  /** Inline error rendered under the field (e.g. the server's
   *  `errors.confirmation[0]`). */
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Override the label/input class to match the surrounding dialog's
   *  chrome. The field appends its own monospace + state classes. */
  labelClass?: string;
  inputClass?: string;
}

const DEFAULT_LABEL_CLASS = 'block text-[11px] font-medium text-gray-700 mb-1 uppercase tracking-wide';
const DEFAULT_INPUT_CLASS =
  'w-full px-3 py-2 bg-white border rounded-xl text-[12px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 transition-all';

/**
 * Shared "type DELETE to confirm" input used by every delete-account dialog
 * (customer, driver, merchant). Owns only the field shell — the caller
 * decides when the destructive button unlocks via `isConfirmationTyped`.
 */
const TypedConfirmationField: React.FC<TypedConfirmationFieldProps> = ({
  id,
  value,
  onChange,
  expected = DELETE_CONFIRMATION_WORD,
  error,
  disabled,
  autoFocus,
  labelClass,
  inputClass,
}) => {
  const errored = Boolean(error);
  const stateCls = errored
    ? ' border-red-300 focus:ring-red-200 focus:border-red-400'
    : ' border-gray-200 focus:ring-red-200 focus:border-red-300';

  return (
    <div>
      <label htmlFor={id} className={labelClass ?? DEFAULT_LABEL_CLASS}>
        Type {expected} to confirm<RequiredMark />
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={expected}
        required
        disabled={disabled}
        autoFocus={autoFocus}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-invalid={errored || undefined}
        className={`${inputClass ?? DEFAULT_INPUT_CLASS} font-mono uppercase tracking-[0.2em]${stateCls}`}
      />
      {error && <p className="mt-1 text-[10px] text-red-500">{error}</p>}
    </div>
  );
};

export default TypedConfirmationField;
