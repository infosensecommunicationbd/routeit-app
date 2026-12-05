import React from 'react';
import { Link } from 'react-router-dom';
import CountryPhoneInput from '../../../../../components/common/CountryPhoneInput';
import type { AddressInputValue } from '../../../../../components/common/AddressInput';
import { INPUT_CLASS, LABEL_CLASS, DIRTY_RING_CLASS } from '../constants';
import { useMerchantPhoneCountryIso2 } from '../../../../../utils/useMerchantCountry';
import type { ProfileState } from '../types';
import EditingBadge from './EditingBadge';
import UnsavedReminder from './UnsavedReminder';
import ErrorBanner from './ErrorBanner';
import PersonalInfoCard from './PersonalInfoCard';
import HomeLocationCard from './HomeLocationCard';
import ProfilePhotoCard from './ProfilePhotoCard';

interface Props {
  profile: ProfileState;
  setProfile: React.Dispatch<React.SetStateAction<ProfileState>>;
  avatarInputRef: React.RefObject<HTMLInputElement>;
  avatarUploading: boolean;
  avatarError: string | null;
  handleAvatarFile: (file: File | null) => void | Promise<void>;
  handleAvatarRemove: () => void | Promise<void>;
  workspaceLabel: string;
  userIdLabel: string;
  /** When the driver joined this workspace — the same date the merchant's
   *  driver detail shows as "Joined". Null on legacy payloads. */
  memberSinceLabel?: string | null;
  /** Per-channel confirmation of the email / phone on file — the same pills
   *  the merchant's driver detail shows. Null while the profile is loading or
   *  on a payload that predates the field (no pill is rendered then). */
  emailVerified?: boolean | null;
  phoneVerified?: boolean | null;
  /** Merchant account verification — the decision behind the portal gate.
   *  Null while loading. `verifiedSinceLabel` is the formatted decision date. */
  accountVerified?: boolean | null;
  verifiedSinceLabel?: string | null;
  personalInfoDirty: boolean;
  emergencyContactDirty: boolean;
  profileSaving: boolean;
  profileError: string | null;
  emergencySaving: boolean;
  emergencyError: string | null;
  handleSaveProfile: () => void | Promise<void>;
  handleSaveEmergencyContact: () => void | Promise<void>;
  discardPersonalInfo: () => void;
  discardEmergencyContact: () => void;
  homeAddress: AddressInputValue;
  setHomeAddress: React.Dispatch<React.SetStateAction<AddressInputValue>>;
  homeAddressDirty: boolean;
  homeAddressSaving: boolean;
  homeAddressError: string | null;
  handleSaveHomeAddress: () => void | Promise<void>;
  discardHomeAddress: () => void;
  /** Branch-preference card, injected by the settings view so this tab doesn't
   *  have to know about `/driver/me`. Renders nothing for single-branch
   *  tenants. */
  branchCard?: React.ReactNode;
}

const ProfileTab: React.FC<Props> = ({
  profile,
  setProfile,
  avatarInputRef,
  avatarUploading,
  avatarError,
  handleAvatarFile,
  handleAvatarRemove,
  workspaceLabel,
  userIdLabel,
  memberSinceLabel,
  emailVerified,
  phoneVerified,
  accountVerified,
  verifiedSinceLabel,
  personalInfoDirty,
  emergencyContactDirty,
  profileSaving,
  profileError,
  emergencySaving,
  emergencyError,
  handleSaveProfile,
  handleSaveEmergencyContact,
  discardPersonalInfo,
  discardEmergencyContact,
  homeAddress,
  setHomeAddress,
  homeAddressDirty,
  homeAddressSaving,
  homeAddressError,
  handleSaveHomeAddress,
  discardHomeAddress,
  branchCard,
}) => {
  // Dial code for both phone fields: a driver works for one merchant, so their
  // number almost always sits in the merchant's country — preselect it and the
  // driver never touches the picker.
  const phoneCountryIso2 = useMerchantPhoneCountryIso2();

  return (
  <div className="space-y-6">
    <ProfilePhotoCard
      avatar={profile.avatar}
      fallbackName={profile.firstName}
      avatarInputRef={avatarInputRef}
      avatarUploading={avatarUploading}
      avatarError={avatarError}
      handleAvatarFile={handleAvatarFile}
      handleAvatarRemove={handleAvatarRemove}
    />

    <PersonalInfoCard
      profile={profile}
      setProfile={setProfile}
      emailVerified={emailVerified}
      phoneVerified={phoneVerified}
      dirty={personalInfoDirty}
      saving={profileSaving}
      error={profileError}
      onSave={handleSaveProfile}
      onDiscard={discardPersonalInfo}
    />

    {/* Account information (read-only) */}
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="text-[13px] font-semibold text-gray-900">Account information</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">Workspace and account identifiers</p>
      </div>
      <div className="p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className={LABEL_CLASS}>Workspace</label>
            <div className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] font-semibold text-gray-900 truncate">
              {workspaceLabel}
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>User ID</label>
            <div className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] font-semibold text-gray-900 font-mono">
              {userIdLabel}
            </div>
          </div>
          {memberSinceLabel && (
            <div>
              <label className={LABEL_CLASS}>Member since</label>
              <div className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] font-semibold text-gray-900 truncate">
                {memberSinceLabel}
              </div>
            </div>
          )}
          {/* The merchant's account-level decision — the same "Verified on
              <date>" the driver detail page shows staff. Only the result is
              shown here; who decided stays merchant-side. */}
          {accountVerified != null && (
            <div>
              <label className={LABEL_CLASS}>Account verification</label>
              <div
                className={`w-full px-3.5 py-2 rounded-lg text-[12px] font-semibold truncate border ${
                  accountVerified
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {accountVerified
                  ? `Verified${verifiedSinceLabel ? ` on ${verifiedSinceLabel}` : ' by your merchant'}`
                  : 'Not verified yet'}
              </div>
              {!accountVerified && (
                <p className="mt-1 text-[11px] text-gray-500">
                  Your merchant verifies your account after reviewing your checklist at the top of this page.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>

    {/* Emergency contact - own Save because it persists through a separate
        endpoint than the personal-information Save above. Every card on this
        tab saves itself; there is deliberately no page-level save. */}
    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${emergencyContactDirty ? DIRTY_RING_CLASS : ''}`}>
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-gray-900">Emergency contact</h3>
            {emergencyContactDirty && <EditingBadge />}
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">Person to notify in case of an incident</p>
        </div>
      </div>
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className={LABEL_CLASS}>Contact name</label>
            <input
              type="text"
              value={profile.emergencyContact}
              onChange={(e) => setProfile(p => ({ ...p, emergencyContact: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Contact phone</label>
            <CountryPhoneInput
              value={profile.emergencyPhone}
              onChange={(v) => setProfile(p => ({ ...p, emergencyPhone: v }))}
              defaultCountryIso2={phoneCountryIso2}
              compact
            />
          </div>
        </div>
        {emergencyError && <ErrorBanner message={emergencyError} />}
        {emergencyContactDirty && <UnsavedReminder />}
        <div className="flex items-center gap-2">
          <button
            onClick={() => void handleSaveEmergencyContact()}
            disabled={emergencySaving}
            className="px-5 py-1.5 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60"
          >
            {emergencySaving ? 'Saving…' : 'Save emergency contact'}
          </button>
          {emergencyContactDirty && (
            <button
              onClick={discardEmergencyContact}
              disabled={emergencySaving}
              className="px-5 py-1.5 text-[12px] font-medium text-gray-700 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Discard
            </button>
          )}
        </div>
      </div>
    </div>

    <HomeLocationCard
      value={homeAddress}
      onChange={setHomeAddress}
      dirty={homeAddressDirty}
      saving={homeAddressSaving}
      error={homeAddressError}
      onSave={handleSaveHomeAddress}
      onDiscard={discardHomeAddress}
    />

    {/* Preferred branch — where the driver asks to work from */}
    {branchCard}

    {/* Earnings export */}
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="text-[13px] font-semibold text-gray-900">Earnings export</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">Download a copy of your earnings history</p>
      </div>
      <div className="p-6">
        <Link
          to="/driver/dashboard/earnings"
          className="flex items-center gap-4 rounded-lg border border-gray-200 bg-white px-4 py-3 hover:border-gray-300 hover:bg-gray-50 transition-colors"
        >
          <div className="w-10 h-10 rounded-lg bg-[#2548AB]/10 flex items-center justify-center shrink-0">
            <svg className="h-5 w-5 text-[#2548AB]" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-gray-900">Download your earning history</p>
            <p className="text-[11px] text-gray-500 mt-0.5">Open the earnings page to export as CSV</p>
          </div>
          <svg className="h-4 w-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      </div>
    </div>
  </div>
  );
};

export default ProfileTab;
