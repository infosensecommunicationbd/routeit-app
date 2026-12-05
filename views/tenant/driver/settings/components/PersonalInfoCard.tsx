import React from 'react';
import CountryPhoneInput from '../../../../../components/common/CountryPhoneInput';
import RequiredMark from '../../../../../components/common/RequiredMark';
import VerificationPill from '../../../../../components/common/VerificationPill';
import { useMerchantPhoneCountryIso2 } from '../../../../../utils/useMerchantCountry';
import { INPUT_CLASS, LABEL_CLASS, DIRTY_RING_CLASS } from '../constants';
import type { ProfileState } from '../types';
import EditingBadge from './EditingBadge';
import UnsavedReminder from './UnsavedReminder';
import ErrorBanner from './ErrorBanner';

/*
 * Name / email / phone card. Rendered on the Settings > Profile tab and as the
 * first step of the verification flow, so both surfaces collect the "personal
 * details" onboarding requirement through the very same inputs.
 */

interface Props {
  profile: ProfileState;
  setProfile: React.Dispatch<React.SetStateAction<ProfileState>>;
  /** Per-channel confirmation of the email / phone on file — the same pills
   *  the merchant's driver detail shows. Null while the profile is loading or
   *  on a payload that predates the field (no pill is rendered then). */
  emailVerified?: boolean | null;
  phoneVerified?: boolean | null;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  onSave: () => void | Promise<void>;
  onDiscard: () => void;
}

const PersonalInfoCard: React.FC<Props> = ({
  profile,
  setProfile,
  emailVerified,
  phoneVerified,
  dirty,
  saving,
  error,
  onSave,
  onDiscard,
}) => {
  // Dial code preset (not locked) to the merchant's country: creation surfaces
  // pin it, but pinning here would silently re-code a number already on file
  // under another country the moment the card loads.
  const phoneCountryIso2 = useMerchantPhoneCountryIso2();

  return (
    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${dirty ? DIRTY_RING_CLASS : ''}`}>
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-gray-900">Personal information</h3>
            {dirty && <EditingBadge />}
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">Update your name and contact details</p>
        </div>
      </div>
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className={LABEL_CLASS}>First name<RequiredMark /></label>
            <input
              type="text"
              value={profile.firstName}
              onChange={(e) => setProfile(p => ({ ...p, firstName: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Last name<RequiredMark /></label>
            <input
              type="text"
              value={profile.lastName}
              onChange={(e) => setProfile(p => ({ ...p, lastName: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            {/* Same Verified / Unverified pill the merchant sees beside this
                address on the driver detail, so the driver knows whether the
                channel still needs confirming. */}
            <label className={LABEL_CLASS}>
              Email
              {emailVerified != null && <VerificationPill verified={emailVerified} className="ml-2 align-middle" />}
            </label>
            <input
              type="email"
              value={profile.email}
              onChange={(e) => setProfile(p => ({ ...p, email: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>
              Phone
              {phoneVerified != null && <VerificationPill verified={phoneVerified} className="ml-2 align-middle" />}
            </label>
            <CountryPhoneInput
              value={profile.phone}
              onChange={(v) => setProfile(p => ({ ...p, phone: v }))}
              defaultCountryIso2={phoneCountryIso2}
              compact
            />
          </div>
        </div>
        {error && <ErrorBanner message={error} />}
        {dirty && <UnsavedReminder />}
        {/* Saves THIS card only — every card on the Profile tab saves itself. */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => void onSave()}
            disabled={saving}
            className="px-5 py-1.5 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save personal information'}
          </button>
          {dirty && (
            <button
              onClick={onDiscard}
              disabled={saving}
              className="px-5 py-1.5 text-[12px] font-medium text-gray-700 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Discard
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PersonalInfoCard;
