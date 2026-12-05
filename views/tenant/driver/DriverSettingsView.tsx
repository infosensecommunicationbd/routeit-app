import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getAuthSession } from '../../../services/auth';
import { formatMerchantDate } from '../../../utils/date';
import { TwoFactorDisableModal, TwoFactorSetupModal } from './settings/TwoFactorSetupModal';
import { useTranslator } from '../../../services/i18n';
import BankAccountsTab from './settings/BankAccountsTab';
import { VALID_TABS } from './settings/constants';
import type { DriverSettingsTab } from './settings/types';
import { useDriverSettings } from './settings/useDriverSettings';
import {
  AppearanceTab,
  AvailabilityTab,
  DeleteAccountModal,
  IconBank,
  IconBell,
  IconCar,
  IconClock,
  IconGlobe,
  IconShield,
  IconUser,
  LanguageTab,
  NotificationsTab,
  ProfilePhotoCard,
  ProfileTab,
  SecurityTab,
  SettingsTabBar,
  VehicleTab,
} from './settings/components';
import OnboardingChecklist from './settings/components/OnboardingChecklist';
import BranchRequestCard from './settings/components/BranchRequestCard';
import { useDriverOnboarding } from './system/DriverOnboardingContext';
import { settingsTabIssues } from './settings/attention';
import { phonePillState, useWorkspaceVerifiesPhones } from './hooks/useWorkspaceVerifiesPhones';

/** "Sep 9, 2026" on the merchant's calendar — one style for every account date
 *  on the Profile tab (the browser's zone put these a day off). */
const formatLongDate = (iso: string | null | undefined): string | null => formatMerchantDate(iso) || null;

const DriverSettingsView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { t, locale, setLocale } = useTranslator();
  const initialTab = ((): DriverSettingsTab => {
    const tab = new URLSearchParams(location.search).get('tab') as DriverSettingsTab | null;
    return tab && VALID_TABS.includes(tab) ? tab : 'profile';
  })();
  const [activeTab, setActiveTab] = useState<DriverSettingsTab>(initialTab);

  // Shared with the route gate and the verification flow — one `/driver/me`.
  const { onboarding, profile, refresh: refreshOnboarding } = useDriverOnboarding();

  const session = useMemo(() => getAuthSession(), []);
  const sessionToken = session?.token || '';
  const [sessionUser, setSessionUser] = useState(session?.user);
  const sessionTenant = session?.tenant;
  const workspaceLabel = sessionTenant?.domain || sessionTenant?.name || '-';
  const userIdLabel = sessionUser?.id ? `#${sessionUser.id}` : '-';
  // Same dates the merchant detail shows as "Joined" and "Verified on" — from
  // /driver/me, so both sides read one clock.
  const memberSinceLabel = formatLongDate(profile?.joined_at);
  const verifiedSinceLabel = formatLongDate(profile?.verified_at);
  // Per-channel + account verification, mirrored from the merchant's driver
  // detail. Null until the profile has loaded (or on a payload that predates
  // the field) so the tab never renders "Unverified" as a guess.
  const emailVerified = profile && profile.email_verified_at !== undefined ? !!profile.email_verified_at : null;
  // No "Unverified" phone pill where the workspace has no way to verify one.
  const workspaceVerifiesPhones = useWorkspaceVerifiesPhones();
  const phoneVerified = phonePillState(
    profile && profile.phone_verified_at !== undefined ? !!profile.phone_verified_at : null,
    workspaceVerifiesPhones,
  );
  const accountVerified = profile && (profile.is_verified !== undefined || profile.verified_at !== undefined)
    ? !!(profile.is_verified ?? profile.verified_at)
    : null;

  // True when the URL says ?tab=documents — we show an in-place notice
  // instead of silently redirecting to the vehicle tab.
  const showDocumentsNotice = new URLSearchParams(location.search).get('tab') === 'documents';

  useEffect(() => {
    const raw = new URLSearchParams(location.search).get('tab');
    // ?tab=documents is a legacy URL — don't redirect, just show the notice.
    // Only switch activeTab for tabs that are actually valid.
    const tab = raw as DriverSettingsTab | null;
    if (tab && VALID_TABS.includes(tab) && tab !== activeTab) {
      setActiveTab(tab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  const changeTab = (tab: DriverSettingsTab) => {
    setActiveTab(tab);
    navigate(`/driver/dashboard/settings?tab=${tab}`, { replace: true });
  };

  const settings = useDriverSettings({
    activeTab,
    sessionToken,
    sessionUserName: sessionUser?.name,
    sessionUserEmail: sessionUser?.email,
    sessionUserPhone: sessionUser?.phone,
    onSessionUserUpdate: setSessionUser,
  });

  // Re-evaluate the gate after every successful save. `feedback` is the hook's
  // "something saved" signal; re-reading `/driver/me` here is what lets the
  // last requirement tick over and unlock the portal without a page reload.
  const settingsFeedback = settings.feedback;
  useEffect(() => {
    if (settingsFeedback) void refreshOnboarding();
  }, [settingsFeedback, refreshOnboarding]);

  // Red dot on any tab with something for the driver to fix — the same rule
  // the sidebar's Settings dot reads (settings/attention.ts), so the parent
  // and the tab underneath it always agree.
  const tabIssues = settingsTabIssues(onboarding, settings.vehicleStatus);
  const issueDot = (tab: DriverSettingsTab): React.ReactNode => {
    const issue = tabIssues[tab];
    return issue
      ? <span role="img" aria-label={issue} title={issue} className="ml-1.5 inline-block w-2 h-2 rounded-full bg-rose-500 flex-shrink-0" />
      : null;
  };

  const vehicleStatusDot = (() => {
    const issue = issueDot('vehicle');
    if (issue) return issue;
    const s = settings.vehicleStatus;
    if (s === 'verified') return <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />;
    if (s === 'pending')  return <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse flex-shrink-0" />;
    return null;
  })();

  const tabs: Array<{ id: DriverSettingsTab; label: string; icon: React.FC<{ className?: string }>; badge?: React.ReactNode; description?: string }> = [
    { id: 'profile',        label: t('driver.nav.profile'),      icon: IconUser, badge: issueDot('profile'), description: 'Your details and emergency contact' },
    { id: 'vehicle',        label: 'Vehicle & docs',             icon: IconCar, badge: vehicleStatusDot, description: 'Vehicle info and documents' },
    { id: 'bank-accounts',  label: t('driver.settings.bank'),    icon: IconBank, badge: issueDot('bank-accounts'), description: 'Where you get paid' },
    { id: 'availability',   label: 'Availability',               icon: IconClock, description: 'When you accept deliveries' },
    { id: 'language',       label: t('driver.settings.language'), icon: IconGlobe, description: 'App language' },
    { id: 'appearance',     label: 'Appearance & data',          icon: IconShield, description: 'Theme and data usage' },
    { id: 'notifications',  label: t('driver.settings.notifications'), icon: IconBell, description: 'Alerts and updates' },
    { id: 'security',       label: 'Security',                   icon: IconShield, description: 'Password, 2FA, and sessions' },
  ];

  return (
    <div className="dashboard-page">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* Settings sidebar — a compact identity summary plus a vertical
            section nav, replacing the horizontally-scrolling 8-tab pill bar.
            Sticks on large screens, stacks above the content on mobile. */}
        <aside className="space-y-3 lg:col-span-4 xl:col-span-3 lg:sticky lg:top-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              {settings.profile.avatar ? (
                <img src={settings.profile.avatar} alt="Your profile photo" className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-gray-100" />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-[#2548AB] to-[#4b7cf3] text-lg font-bold text-white">
                  {(sessionUser?.name || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-gray-900">{sessionUser?.name || 'Your account'}</p>
                <p className="truncate text-[11px] text-gray-500">{sessionUser?.email || ''}</p>
              </div>
            </div>
          </div>
          <SettingsTabBar tabs={tabs} activeTab={activeTab} onChange={changeTab} />
        </aside>

        <div className="min-w-0 lg:col-span-8 xl:col-span-9">
        {/* Onboarding checklist — the only actionable screen for a gated
            driver, so it sits above everything else on every tab. */}
        {onboarding && !onboarding.complete && (
          <div className="mb-5">
            <OnboardingChecklist onboarding={onboarding} onGoToTab={changeTab} />
          </div>
        )}

        {settings.feedback && (
          <div className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-700">
            {settings.feedback}
          </div>
        )}

        {/* ====== Documents notice (legacy ?tab=documents URL) ====== */}
        {showDocumentsNotice && (
          <div className="mb-6 flex flex-col gap-3 rounded-xl border border-blue-100 bg-blue-50 px-5 py-4">
            <div className="flex items-start gap-3">
              <svg className="mt-0.5 h-5 w-5 shrink-0 text-blue-500" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-[13px] font-semibold text-blue-800">Document uploads are managed in the Vehicle tab.</p>
                <p className="mt-0.5 text-[12px] text-blue-700">You can upload your license, insurance, and vehicle registration there.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => changeTab('vehicle')}
              className="self-start inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Go to Vehicle tab
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </button>
          </div>
        )}

        {/* ====== Profile ====== */}
        {activeTab === 'profile' && (
          <ProfileTab
            profile={settings.profile}
            setProfile={settings.setProfile}
            avatarInputRef={settings.avatarInputRef}
            avatarUploading={settings.avatarUploading}
            avatarError={settings.avatarError}
            handleAvatarFile={settings.handleAvatarFile}
            handleAvatarRemove={settings.handleAvatarRemove}
            workspaceLabel={workspaceLabel}
            userIdLabel={userIdLabel}
            memberSinceLabel={memberSinceLabel}
            emailVerified={emailVerified}
            phoneVerified={phoneVerified}
            accountVerified={accountVerified}
            verifiedSinceLabel={verifiedSinceLabel}
            personalInfoDirty={settings.personalInfoDirty}
            emergencyContactDirty={settings.emergencyContactDirty}
            profileSaving={settings.profileSaving}
            profileError={settings.profileError}
            emergencySaving={settings.emergencySaving}
            emergencyError={settings.emergencyError}
            handleSaveProfile={settings.handleSaveProfile}
            handleSaveEmergencyContact={settings.handleSaveEmergencyContact}
            discardPersonalInfo={settings.discardPersonalInfo}
            discardEmergencyContact={settings.discardEmergencyContact}
            homeAddress={settings.homeAddress}
            setHomeAddress={settings.setHomeAddress}
            homeAddressDirty={settings.homeAddressDirty}
            homeAddressSaving={settings.homeAddressSaving}
            homeAddressError={settings.homeAddressError}
            handleSaveHomeAddress={settings.handleSaveHomeAddress}
            discardHomeAddress={settings.discardHomeAddress}
            branchCard={<BranchRequestCard profile={profile} onSaved={refreshOnboarding} />}
          />
        )}

        {/* ====== Vehicle & docs ====== */}
        {activeTab === 'vehicle' && (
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
        )}

        {/* ====== Bank accounts ====== */}
        {activeTab === 'bank-accounts' && <BankAccountsTab />}

        {/* ====== Availability ====== */}
        {activeTab === 'availability' && (
          <AvailabilityTab
            availability={settings.availability}
            setAvailability={settings.setAvailability}
            assignedZones={profile?.zones}
            availabilityDirty={settings.availabilityDirty}
            availabilitySaving={settings.availabilitySaving}
            availabilityError={settings.availabilityError}
            handleSaveAvailability={settings.handleSaveAvailability}
            discardAvailability={settings.discardAvailability}
          />
        )}

        {/* ====== Appearance & data ====== */}
        {activeTab === 'appearance' && <AppearanceTab />}

        {/* ====== Language ====== */}
        {activeTab === 'language' && (
          <LanguageTab
            locale={locale}
            setLocale={setLocale}
            t={t}
            onSaved={settings.handleSave}
          />
        )}

        {/* ====== Notifications ====== */}
        {activeTab === 'notifications' && (
          <NotificationsTab
            notifications={settings.notifications}
            setNotifications={settings.setNotifications}
            notificationsDirty={settings.notificationsDirty}
            notificationsSaving={settings.notificationsSaving}
            notificationsError={settings.notificationsError}
            handleSaveNotifications={settings.handleSaveNotifications}
            discardNotifications={settings.discardNotifications}
          />
        )}

        {/* ====== Security ====== */}
        {activeTab === 'security' && (
          <SecurityTab
            security={settings.security}
            setSecurity={settings.setSecurity}
            securityDirty={settings.securityDirty}
            securitySaving={settings.securitySaving}
            securityError={settings.securityError}
            handleSaveSecurity={settings.handleSaveSecurity}
            discardSecurity={settings.discardSecurity}
            twoFactorStatus={settings.twoFactorStatus}
            setShow2faSetup={settings.setShow2faSetup}
            setShow2faDisable={settings.setShow2faDisable}
            biometricError={settings.biometricError}
            handleBiometricToggle={settings.handleBiometricToggle}
            sessions={settings.sessions}
            sessionsLoading={settings.sessionsLoading}
            sessionsError={settings.sessionsError}
            revokingSessionId={settings.revokingSessionId}
            handleRevokeSession={settings.handleRevokeSession}
            handleRevokeAllOtherSessions={settings.handleRevokeAllOtherSessions}
            onDeleteAccountClick={() => settings.setShowDeleteModal(true)}
          />
        )}
        </div>
      </div>

      {/* Delete account confirm */}
      <DeleteAccountModal
        open={settings.showDeleteModal}
        password={settings.deletePassword}
        setPassword={settings.setDeletePassword}
        passwordVisible={settings.deletePasswordVisible}
        setPasswordVisible={settings.setDeletePasswordVisible}
        confirmation={settings.deleteConfirmation}
        setConfirmation={settings.setDeleteConfirmation}
        loading={settings.deleteLoading}
        error={settings.deleteError}
        onClose={settings.closeDeleteModal}
        onConfirm={settings.handleDeleteAccount}
      />

      {/* 2FA setup + disable modals - wired to /auth/2fa/{setup,confirm,disable}. */}
      <TwoFactorSetupModal
        open={settings.show2faSetup}
        token={sessionToken}
        context="tenant"
        onClose={() => settings.setShow2faSetup(false)}
        onEnabled={() => { void settings.loadTwoFactorStatus(); }}
      />
      <TwoFactorDisableModal
        open={settings.show2faDisable}
        token={sessionToken}
        context="tenant"
        onClose={() => settings.setShow2faDisable(false)}
        onDisabled={() => { void settings.loadTwoFactorStatus(); }}
      />
    </div>
  );
};

export default DriverSettingsView;
