import React, { useId } from 'react';

/*
 * A contact detail (email / phone) the merchant can see but not change.
 *
 * A customer's or driver's email and phone are their sign-in identifiers and
 * where password resets, rewards and referral credit go, so only the account
 * holder edits them — the API refuses a merchant change (OwnedContactGuard).
 * Rendered as a read-only input so it still selects, copies and reads out
 * like the editable fields around it.
 */

interface OwnedContactFieldProps {
  label: string;
  value: string | null | undefined;
  /** Who owns the value, for the hint: "customer" / "driver". */
  owner: string;
  /** Classes of the surrounding form's labels / inputs, so the field matches. */
  labelClassName: string;
  inputClassName: string;
  /** Rendered beside the label — e.g. a verification pill. */
  trailing?: React.ReactNode;
}

const OwnedContactField: React.FC<OwnedContactFieldProps> = ({
  label, value, owner, labelClassName, inputClassName, trailing,
}) => {
  const id = useId();
  const hintId = `${id}-hint`;
  const text = value?.trim() ?? '';

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className={labelClassName}>{label}</label>
        {trailing}
      </div>
      <div className="relative">
        <input
          id={id}
          readOnly
          value={text}
          placeholder="Not added"
          aria-describedby={hintId}
          // Drop the form's own background so the read-only tint actually
          // applies (two bg-* utilities on one element resolve by stylesheet
          // order, not class order).
          className={`${inputClassName.replace(/(^|\s)bg-white(?=\s|$)/g, ' ')} cursor-default bg-gray-50 pr-8 text-gray-600 dark:bg-slate-800/60 dark:text-slate-300`}
        />
        <svg
          className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
        </svg>
      </div>
      <p id={hintId} className="mt-1 text-[10px] text-gray-400">
        Only the {owner} can change this, from their own account.
      </p>
    </div>
  );
};

export default OwnedContactField;
