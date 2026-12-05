import React from 'react';
import AddressInput, { type AddressInputValue } from '../../../../../components/common/AddressInput';
import CountryPhoneInput from '../../../../../components/common/CountryPhoneInput';
import InlineLoader from '../../../../../components/common/InlineLoader';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { useMerchantPhoneCountryIso2 } from '../../../../../utils/useMerchantCountry';

interface AddressEditFormProps {
  error: string;
  isLocating: boolean;
  isSubmitting: boolean;
  /** View mode (not add, not editing) → the form is read-only: each field
   *  uses the read-only attribute (selectable + copyable but not editable)
   *  and the interactive triggers (phone picker, address autocomplete /
   *  pin / country-state-city dropdowns, preference toggles) are locked —
   *  until the user clicks "Edit" in the header. */
  readOnly?: boolean;
  /** Why Save is disabled (the missing required field). Empty when savable;
   *  only shown while the form is editable. */
  saveHint?: string;
  formLabel: string;
  setFormLabel: (v: string) => void;
  formPhone: string;
  setFormPhone: (v: string) => void;
  formEmail: string;
  setFormEmail: (v: string) => void;
  formAddress: AddressInputValue;
  setFormAddress: React.Dispatch<React.SetStateAction<AddressInputValue>>;
}

export const AddressEditForm: React.FC<AddressEditFormProps> = ({
  error,
  isLocating,
  isSubmitting,
  readOnly = false,
  saveHint = '',
  formLabel,
  setFormLabel,
  formPhone,
  setFormPhone,
  formEmail,
  setFormEmail,
  formAddress,
  setFormAddress,
}) => {
  // A customer orders from one merchant, so their number is almost always in
  // that merchant's country — open the picker there rather than on a blank
  // "Code". Matches the Country field below, which is already locked to the
  // store's country.
  const phoneCountryIso2 = useMerchantPhoneCountryIso2();

  return (
    // Edit form. In view mode every field is read-only — selectable and
    // copyable but not editable — so each control gets the read-only
    // treatment individually rather than a blanket disabled/fieldset
    // (which would block text selection and stop the user copying values).
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[12px] font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {(isLocating || isSubmitting) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-950/20">
          <InlineLoader message={isSubmitting ? 'Saving address…' : 'Locating you…'} className="!min-h-0" />
        </div>
      )}

      {/* Label + phone */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            Label<RequiredMark />
          </label>
          <input
            type="text"
            value={formLabel}
            onChange={(e) => setFormLabel(e.target.value)}
            readOnly={readOnly}
            placeholder="Home, Work, Mom's place…"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all focus:border-[var(--dash-accent)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--dash-accent)]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            Phone number <span className="text-[10px] font-normal text-slate-400">(optional)</span>
          </label>
          <CountryPhoneInput
            value={formPhone}
            onChange={setFormPhone}
            defaultCountryIso2={phoneCountryIso2}
            compact
            readOnly={readOnly}
          />
        </div>
      </div>

      {/* Email */}
      <div>
        <label className="mb-1.5 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          Email address <span className="text-[10px] font-normal text-slate-400">(optional)</span>
        </label>
        <input
          type="email"
          value={formEmail}
          onChange={(e) => setFormEmail(e.target.value)}
          readOnly={readOnly}
          placeholder="you@example.com"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all focus:border-[var(--dash-accent)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--dash-accent)]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>

      {/* Address inputs (shared component). `readOnly` keeps the map /
          street / postal values selectable + copyable while locking the
          autocomplete suggestions, pin buttons, and country/state/city
          dropdowns. */}
      <AddressInput
        required
        value={formAddress}
        onChange={setFormAddress}
        pinType="dropoff"
        readOnly={readOnly}
      />

      {!readOnly && saveHint && (
        <p className="text-[12px] font-medium text-red-600 dark:text-red-400" role="status">{saveHint}</p>
      )}

      {/* Preferences toggles (Set as default + Use as billing) live on
          the left summary panel now — keeping all the persistence-
          affecting switches in one place. The form is just the
          identity + address surface. */}
    </div>
  );
};
