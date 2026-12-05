import React from 'react';
import { useDriverOnboarding } from '../../system/DriverOnboardingContext';
import { HomeLocationCard, PersonalInfoCard, ProfilePhotoCard } from '../../settings/components';
import StepHeading from '../components/StepHeading';
import StepNav from '../components/StepNav';
import { useVerificationSteps } from '../DriverVerificationLayout';
import { useVerificationSettings } from '../hooks/useVerificationSettings';
import { phonePillState, useWorkspaceVerifiesPhones } from '../../hooks/useWorkspaceVerifiesPhones';

/*
 * Step 1 — the three "profile" requirements: a profile photo, name + phone,
 * and a home location. Same cards as Settings > Profile, without the
 * emergency contact and account-information cards that play no part in
 * verification. The photo card comes first because the vehicle step refuses
 * to send for approval until a photo is on file.
 */
const DetailsStep: React.FC = () => {
  const { steps } = useVerificationSteps();
  const { profile } = useDriverOnboarding();
  const settings = useVerificationSettings('profile');

  const emailVerified = profile && profile.email_verified_at !== undefined ? !!profile.email_verified_at : null;
  const workspaceVerifiesPhones = useWorkspaceVerifiesPhones();
  const phoneVerified = phonePillState(
    profile && profile.phone_verified_at !== undefined ? !!profile.phone_verified_at : null,
    workspaceVerifiesPhones,
  );

  return (
    <div>
      <StepHeading stepId="details" state={steps.find((s) => s.id === 'details')} />

      {settings.feedback && (
        <div className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-700" role="status">
          {settings.feedback}
        </div>
      )}

      <div className="space-y-6">
        <ProfilePhotoCard
          avatar={settings.profile.avatar}
          fallbackName={settings.profile.firstName}
          avatarInputRef={settings.avatarInputRef}
          avatarUploading={settings.avatarUploading}
          avatarError={settings.avatarError}
          handleAvatarFile={settings.handleAvatarFile}
          handleAvatarRemove={settings.handleAvatarRemove}
        />
        <PersonalInfoCard
          profile={settings.profile}
          setProfile={settings.setProfile}
          emailVerified={emailVerified}
          phoneVerified={phoneVerified}
          dirty={settings.personalInfoDirty}
          saving={settings.profileSaving}
          error={settings.profileError}
          onSave={settings.handleSaveProfile}
          onDiscard={settings.discardPersonalInfo}
        />
        <HomeLocationCard
          value={settings.homeAddress}
          onChange={settings.setHomeAddress}
          dirty={settings.homeAddressDirty}
          saving={settings.homeAddressSaving}
          error={settings.homeAddressError}
          onSave={settings.handleSaveHomeAddress}
          onDiscard={settings.discardHomeAddress}
        />
      </div>

      <StepNav stepId="details" />
    </div>
  );
};

export default DetailsStep;
