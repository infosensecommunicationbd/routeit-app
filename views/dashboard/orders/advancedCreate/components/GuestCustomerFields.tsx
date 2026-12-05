import React from 'react';
import CountryPhoneInput from '../../../../../components/common/CountryPhoneInput';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { useMerchantLockedPhoneCountry } from '../../../../../utils/useMerchantCountry';
import { inputClass } from '../constants';
import { guestContactIssue } from '../helpers';
import type { GuestIdentity } from '../types';

// Guest / one-time customer capture — shown when the merchant picks the
// "One-time / guest order" card. A first name is required so the guest is
// listed in the customer book, plus a phone or an email (either one — see
// guestContactIssue) so they can be reached. Last name is optional.
// The order still saves the customer, flagged `guest` on the backend (no login,
// no verification). Field values mirror into the first dropoff's recipient.
export const GuestCustomerFields: React.FC<{
  guest: GuestIdentity;
  onChange: (field: keyof GuestIdentity, value: string) => void;
  /** True once the merchant has tried to continue — the step's validation
   *  message (what is missing) then shows inline under the fields. */
  showIssue?: boolean;
}> = ({ guest, onChange, showIssue = false }) => {
  const labelClass = 'mb-1 block text-[11px] font-semibold text-gray-700 dark:text-slate-200';
  const merchantPhoneCountry = useMerchantLockedPhoneCountry();
  const issue = showIssue ? guestContactIssue(guest) : null;
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-3 dark:border-amber-500/40 dark:bg-amber-500/10">
      <p className="mb-2.5 text-[11px] text-gray-500 dark:text-slate-400">
        We keep this customer in your customer list, marked as a guest, so you can find the order later. We match an existing customer instead of creating a duplicate.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="guest-first-name" className={labelClass}>
            First name<RequiredMark />
          </label>
          <input
            id="guest-first-name"
            type="text"
            required
            value={guest.firstName}
            onChange={(e) => onChange('firstName', e.target.value)}
            placeholder="Marcus"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="guest-last-name" className={labelClass}>
            Last name
          </label>
          <input
            id="guest-last-name"
            type="text"
            value={guest.lastName}
            onChange={(e) => onChange('lastName', e.target.value)}
            placeholder="Thorne"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="guest-phone" className={labelClass}>
            Phone
          </label>
          {/* The same control as Add customer: the merchant's dial code sits
              in front, so the number is sent in international format. A bare
              local number used to pass every step and be refused only when
              the order was placed. */}
          <CountryPhoneInput
            {...merchantPhoneCountry}
            value={guest.phone}
            onChange={(value) => onChange('phone', value)}
            compact
          />
        </div>
        <div>
          <label htmlFor="guest-email" className={labelClass}>
            Email
          </label>
          <input
            id="guest-email"
            type="email"
            value={guest.email}
            onChange={(e) => onChange('email', e.target.value)}
            placeholder="marcus@example.com"
            className={inputClass}
          />
        </div>
      </div>
      {/* Neither contact field is individually required, but one of them is. */}
      <p className="mt-2 text-[11px] text-gray-500 dark:text-slate-400">Enter a phone number or an email.</p>
      {issue && <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400" role="alert">{issue}</p>}
    </div>
  );
};

export default GuestCustomerFields;
