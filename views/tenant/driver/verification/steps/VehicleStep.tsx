import React from 'react';
import { ProfilePhotoCard, VehicleTab } from '../../settings/components';
import StepHeading from '../components/StepHeading';
import StepNav from '../components/StepNav';
import { useVerificationSteps } from '../DriverVerificationLayout';
import { useVerificationSettings } from '../hooks/useVerificationSettings';

/*
 * Step 2 — vehicle details, vehicle photos and identity documents. The whole
 * Settings > Vehicle tab is verification material (it includes the merchant's
 * approval banner and rejection notes), so it is reused as-is.
 */
const VehicleStep: React.FC = () => {
  const { steps } = useVerificationSteps();
  const settings = useVerificationSettings('vehicle');

  return (
    <div>
      <StepHeading stepId="vehicle" state={steps.find((s) => s.id === 'vehicle')} />

      {settings.feedback && (
        <div className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-700" role="status">
          {settings.feedback}
        </div>
      )}

      <VehicleTab
        vehicle={settings.vehicle}
        setVehicle={settings.setVehicle}
        vehicleDirty={settings.vehicleDirty}
        vehicleSaving={settings.vehicleSaving}
        vehicleSubmitting={settings.vehicleSubmitting}
        vehicleError={settings.vehicleError}
        vehicleErrors={settings.vehicleErrors}
        vehicleStatus={settings.vehicleStatus}
        vehicleReviewNotes={settings.vehicleReviewNotes}
        vehicleTypeChanged={settings.vehicleTypeChanged}
        handleSaveDraft={settings.handleSaveDraft}
        handleSubmitForApproval={settings.handleSubmitForApproval}
        discardVehicle={settings.discardVehicle}
        needsProfilePhoto={settings.vehicleNeedsProfilePhoto}
        hasProfilePhoto={Boolean(settings.profile.avatar)}
        profilePhotoPrompt={
          <ProfilePhotoCard
            avatar={settings.profile.avatar}
            fallbackName={settings.profile.firstName}
            avatarInputRef={settings.avatarInputRef}
            avatarUploading={settings.avatarUploading}
            avatarError={settings.avatarError}
            handleAvatarFile={settings.handleAvatarFile}
            handleAvatarRemove={settings.handleAvatarRemove}
          />
        }
      />

      <StepNav stepId="vehicle" />
    </div>
  );
};

export default VehicleStep;
