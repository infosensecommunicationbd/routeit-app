import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  changePassword,
  clearAuthSession,
  deleteAccount,
  fetchSessions,
  fetchTwoFactorStatus,
  getAuthSession,
  parseDeleteAccountError,
  revokeAllSessions,
  revokeSession,
  syncStoredAuthUser,
  updateProfile,
  type AuthUser,
  type DeleteAccountErrors,
  type SessionInfo,
  type TwoFactorStatus,
} from '../../../../services/auth';
import { isConfirmationTyped } from '../../../../components/common/TypedConfirmationField';
import {
  DriverApiError,
  deleteDriverProfileAvatar,
  fetchDriverProfile,
  resolveDriverProfileAvatarUrl,
  updateDriverAvailabilitySettings,
  updateDriverEmergencyContact,
  updateDriverHomeAddress,
  updateDriverNotificationPreferences,
  updateDriverPreferences,
  updateDriverVehicle,
  uploadDriverProfileAvatar,
  type DriverAvailabilitySettings,
  type DriverNotificationPreferences,
  type DriverVehicleUpdate,
} from '../../../../services/driverApp';
import { documentsRequiredMessage, getVehicleRequirements, photosRequiredMessage } from '../../../../services/vehicleRequirements';
import { emptyAddressInputValue, type AddressInputValue } from '../../../../components/common/AddressInput';
import { resizeImageFile } from '../../../../utils/resizeImage';
import { splitName } from './helpers';
import { isHomeAddressDirty, nextHomeAddressBaseline } from './addressDirty';
import { clearUnsavedVehicle, parkUnsavedVehicle, takeUnsavedVehicle } from './vehicleDraftMemory';
import type {
  AvailabilityState,
  DriverSettingsTab,
  NotificationsState,
  ProfileState,
  SecurityState,
  VehicleState,
} from './types';

interface Args {
  activeTab: DriverSettingsTab;
  sessionToken: string;
  sessionUserName: string | undefined | null;
  sessionUserEmail: string | undefined | null;
  sessionUserPhone: string | undefined | null;
  onSessionUserUpdate: (user: AuthUser) => void;
  /** True when driven by the verification flow, which mounts one hook per
   *  step: the vehicle step then keeps an unsaved form when the driver steps
   *  away and back (see vehicleDraftMemory). */
  inVerificationFlow?: boolean;
}

/**
 * Hosts every piece of state, effects, and handlers for the driver settings
 * view so the top-level component can focus on JSX composition. Pure
 * extraction - behaviour is identical to the inline original.
 */
export const useDriverSettings = ({
  activeTab,
  sessionToken,
  sessionUserName,
  sessionUserEmail,
  sessionUserPhone,
  onSessionUserUpdate,
  inVerificationFlow = false,
}: Args) => {
  const navigate = useNavigate();
  const [feedback, setFeedback] = useState<string | null>(null);

  /* Profile - initialized from the signed-in driver's session so the form
   *  always reflects what the backend has, not a hardcoded mock. */
  const initialNameParts = splitName(sessionUserName);
  const [profile, setProfile] = useState<ProfileState>({
    firstName: initialNameParts.firstName,
    lastName: initialNameParts.lastName,
    email: sessionUserEmail || '',
    phone: sessionUserPhone || '',
    avatar: '' as string | null | '',
    emergencyContact: '',
    emergencyPhone: '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  /* Avatar upload state - file ref, in-flight flag, error string. */
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  /* Vehicle - every field here maps to a column on the `drivers` table and
   *  is persisted through `/driver/vehicle`. */
  const [vehicle, setVehicle] = useState<VehicleState>({
    type: 'car',
    make: '',
    model: '',
    year: '',
    color: '',
    plate: '',
    fuelType: '',
    insurancePolicy: '',
    insuranceExpiry: '',
  });
  const [vehicleSaving, setVehicleSaving] = useState(false);
  const [vehicleSubmitting, setVehicleSubmitting] = useState(false);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [vehicleErrors, setVehicleErrors] = useState<Record<string, string>>({});
  const [vehicleStatus, setVehicleStatus] = useState<'pending' | 'verified' | 'rejected' | null>(null);
  const [vehicleReviewNotes, setVehicleReviewNotes] = useState<string | null>(null);
  /** "Send for approval" stopped for a missing profile photo. The vehicle tab
   *  shows the photo card in place and carries on once a photo is on file. */
  const [vehicleNeedsProfilePhoto, setVehicleNeedsProfilePhoto] = useState(false);

  /* Emergency contact saving state */
  const [emergencySaving, setEmergencySaving] = useState(false);
  const [emergencyError, setEmergencyError] = useState<string | null>(null);

  /* Home address - saved fallback GPS location for dispatch maps */
  const [homeAddress, setHomeAddressState] = useState<AddressInputValue>(emptyAddressInputValue());
  const [homeAddressSaving, setHomeAddressSaving] = useState(false);
  const [homeAddressError, setHomeAddressError] = useState<string | null>(null);

  /* Notifications saving state */
  const [notificationsSaving, setNotificationsSaving] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);

  /* Availability saving state */
  const [availabilitySaving, setAvailabilitySaving] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);

  /* Availability */
  const [availability, setAvailability] = useState<AvailabilityState>({
    autoAccept: false,
    voiceNavigation: true,
    shareOfflineLocation: false,
    maxDistance: 15,
    workingHoursStart: '08:00',
    workingHoursEnd: '18:00',
    preferredZones: '',
  });

  /* Notifications */
  const [notifications, setNotifications] = useState<NotificationsState>({
    newJob: true,
    earnings: true,
    customerMessages: true,
    promotions: false,
    systemUpdates: true,
    channelPush: true,
    channelEmail: true,
    channelSms: false,
  });

  /* Security */
  const [security, setSecurity] = useState<SecurityState>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    twoFactor: false,
    biometric: true,
  });
  const [securitySaving, setSecuritySaving] = useState(false);
  const [securityError, setSecurityError] = useState<string | null>(null);

  /* Active sessions - backed by /auth/sessions. */
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [revokingSessionId, setRevokingSessionId] = useState<number | 'all' | null>(null);

  /* 2FA status - backed by /auth/2fa/status. */
  const [twoFactorStatus, setTwoFactorStatus] = useState<TwoFactorStatus | null>(null);
  const [show2faSetup, setShow2faSetup] = useState(false);
  const [show2faDisable, setShow2faDisable] = useState(false);

  /* Biometric - backed by /driver/preferences. */
  const [, setBiometricSaving] = useState(false);
  const [biometricError, setBiometricError] = useState<string | null>(null);

  /* Delete account */
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletePasswordVisible, setDeletePasswordVisible] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<DeleteAccountErrors | null>(null);

  /* ------------------------------------------------------------------ */
  /* Unsaved-changes ("amber edit-mode") tracking                        */
  /* ------------------------------------------------------------------ */
  /* Each editable form takes a snapshot of its current values when the
   * tab becomes active. While the snapshot differs from the live state
   * the form container is wrapped in an amber ring, an "EDITING" badge
   * is shown next to the heading, and a Discard button (restores from
   * the snapshot) sits next to Save. Pattern matches OrderDetailModal. */
  const personalInfoSnapshot = useRef<{ firstName: string; lastName: string; email: string; phone: string } | null>(null);
  const emergencyContactSnapshot = useRef<{ emergencyContact: string; emergencyPhone: string } | null>(null);
  const homeAddressSnapshot = useRef<AddressInputValue | null>(null);
  // False from each load / save / discard until the person first presses a key
  // or a pointer button. Until then every change to the address is the picker
  // settling on its own (resolving ids, normalising names), so it moves the
  // baseline with it instead of reading as an edit.
  const homeAddressUserTouched = useRef(false);
  useEffect(() => {
    const mark = () => { homeAddressUserTouched.current = true; };
    window.addEventListener('pointerdown', mark, true);
    window.addEventListener('keydown', mark, true);
    return () => {
      window.removeEventListener('pointerdown', mark, true);
      window.removeEventListener('keydown', mark, true);
    };
  }, []);
  const setHomeAddress = useCallback<Dispatch<SetStateAction<AddressInputValue>>>((action) => {
    setHomeAddressState((prev) => {
      const next = typeof action === 'function' ? action(prev) : action;
      homeAddressSnapshot.current = nextHomeAddressBaseline(
        homeAddressSnapshot.current,
        next,
        homeAddressUserTouched.current,
      );
      return next;
    });
  }, []);
  const vehicleSnapshot = useRef<VehicleState | null>(null);
  const availabilitySnapshot = useRef<AvailabilityState | null>(null);
  const notificationsSnapshot = useRef<NotificationsState | null>(null);
  const securitySnapshot = useRef<{ currentPassword: string; newPassword: string; confirmPassword: string } | null>(null);

  // Bumped every time a snapshot above is re-taken (tab switch, hydration, or a
  // successful save). The dirty useMemos below read the snapshot *refs*, which
  // aren't reactive - so without this counter in their dep arrays, saving a
  // value the server echoes back unchanged leaves the form state (and thus the
  // memo deps) identical, the memo never recomputes, and the stale
  // "You have unsaved changes" banner stays on screen after saving. Bumping
  // forces a recompute against the freshly-taken snapshot.
  const [snapshotVersion, setSnapshotVersion] = useState(0);
  const bumpSnapshot = useCallback(() => setSnapshotVersion((v) => v + 1), []);

  /* Re-snapshot when the active tab changes (or when the underlying
   * server state is freshly loaded). Each snapshot deep-clones the
   * relevant slice so subsequent mutations to state don't pollute it. */
  useEffect(() => {
    if (activeTab === 'profile') {
      personalInfoSnapshot.current = { firstName: profile.firstName, lastName: profile.lastName, email: profile.email, phone: profile.phone };
      emergencyContactSnapshot.current = { emergencyContact: profile.emergencyContact, emergencyPhone: profile.emergencyPhone };
      homeAddressSnapshot.current = { ...homeAddress };
    }
    if (activeTab === 'vehicle') {
      vehicleSnapshot.current = { ...vehicle };
    }
    if (activeTab === 'availability') {
      availabilitySnapshot.current = { ...availability };
    }
    if (activeTab === 'notifications') {
      notificationsSnapshot.current = { ...notifications };
    }
    if (activeTab === 'security') {
      securitySnapshot.current = { currentPassword: security.currentPassword, newPassword: security.newPassword, confirmPassword: security.confirmPassword };
    }
    bumpSnapshot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  /* Dirty flags - each compares the current form slice against its
   * snapshot. Refs return null until a tab has been activated, in which
   * case the form is treated as pristine. */
  const personalInfoDirty = useMemo(() => {
    const snap = personalInfoSnapshot.current;
    if (!snap) return false;
    return snap.firstName !== profile.firstName || snap.lastName !== profile.lastName || snap.email !== profile.email || snap.phone !== profile.phone;
  }, [profile.firstName, profile.lastName, profile.email, profile.phone, snapshotVersion]);

  const emergencyContactDirty = useMemo(() => {
    const snap = emergencyContactSnapshot.current;
    if (!snap) return false;
    return snap.emergencyContact !== profile.emergencyContact || snap.emergencyPhone !== profile.emergencyPhone;
  }, [profile.emergencyContact, profile.emergencyPhone, snapshotVersion]);

  // Compared by meaning (see addressDirty.ts) — the address picker rewrites ids,
  // casing and coordinate precision as it settles, which made a fresh load read
  // as "edited".
  const homeAddressDirty = useMemo(
    () => isHomeAddressDirty(homeAddressSnapshot.current, homeAddress),
    [homeAddress, snapshotVersion],
  );

  const vehicleDirty = useMemo(() => {
    const snap = vehicleSnapshot.current;
    if (!snap) return false;
    return snap.type !== vehicle.type || snap.make !== vehicle.make || snap.model !== vehicle.model || snap.year !== vehicle.year || snap.color !== vehicle.color || snap.plate !== vehicle.plate || snap.fuelType !== vehicle.fuelType || snap.insurancePolicy !== vehicle.insurancePolicy || snap.insuranceExpiry !== vehicle.insuranceExpiry;
  }, [vehicle, snapshotVersion]);

  /** Type switched but not yet saved. The vehicle photos on file were taken of
   *  the vehicle that's still on the record, so the tab warns before the driver
   *  submits a bicycle's photos as a van's. */
  const vehicleTypeChanged = useMemo(() => {
    const snap = vehicleSnapshot.current;
    return Boolean(snap && snap.type !== vehicle.type);
  }, [vehicle.type, snapshotVersion]);

  /* The verification flow's vehicle step parks an unsaved form when the driver
   * steps away (Continue, Back, the rail) and takes it back on return — see
   * vehicleDraftMemory. Refs so the unmount cleanup reads the latest values. */
  const parksVehicle = inVerificationFlow && activeTab === 'vehicle';
  const latestVehicle = useRef(vehicle);
  latestVehicle.current = vehicle;
  const latestVehicleDirty = useRef(vehicleDirty);
  latestVehicleDirty.current = vehicleDirty;
  useEffect(() => () => {
    const userId = getAuthSession()?.user?.id;
    if (parksVehicle && latestVehicleDirty.current && userId != null) {
      parkUnsavedVehicle(String(userId), latestVehicle.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Also park as the driver types, so a page reload (which never runs the
  // unmount cleanup above) brings the form back from sessionStorage.
  useEffect(() => {
    const userId = getAuthSession()?.user?.id;
    if (parksVehicle && vehicleDirty && userId != null) parkUnsavedVehicle(String(userId), vehicle);
  }, [parksVehicle, vehicleDirty, vehicle]);

  const availabilityDirty = useMemo(() => {
    const snap = availabilitySnapshot.current;
    if (!snap) return false;
    return snap.autoAccept !== availability.autoAccept || snap.voiceNavigation !== availability.voiceNavigation || snap.shareOfflineLocation !== availability.shareOfflineLocation || snap.maxDistance !== availability.maxDistance || snap.workingHoursStart !== availability.workingHoursStart || snap.workingHoursEnd !== availability.workingHoursEnd || snap.preferredZones !== availability.preferredZones;
  }, [availability, snapshotVersion]);

  const notificationsDirty = useMemo(() => {
    const snap = notificationsSnapshot.current;
    if (!snap) return false;
    return snap.newJob !== notifications.newJob || snap.earnings !== notifications.earnings || snap.customerMessages !== notifications.customerMessages || snap.promotions !== notifications.promotions || snap.systemUpdates !== notifications.systemUpdates || snap.channelPush !== notifications.channelPush || snap.channelEmail !== notifications.channelEmail || snap.channelSms !== notifications.channelSms;
  }, [notifications, snapshotVersion]);

  const securityDirty = useMemo(() => {
    const snap = securitySnapshot.current;
    if (!snap) return false;
    return snap.currentPassword !== security.currentPassword || snap.newPassword !== security.newPassword || snap.confirmPassword !== security.confirmPassword;
  }, [security.currentPassword, security.newPassword, security.confirmPassword, snapshotVersion]);

  /* Discard handlers - restore from the snapshot taken on tab open. */
  const discardPersonalInfo = () => {
    const snap = personalInfoSnapshot.current;
    if (!snap) return;
    setProfile((p) => ({ ...p, ...snap }));
    setProfileError(null);
  };
  const discardEmergencyContact = () => {
    const snap = emergencyContactSnapshot.current;
    if (!snap) return;
    setProfile((p) => ({ ...p, ...snap }));
    setEmergencyError(null);
  };
  const discardHomeAddress = () => {
    const snap = homeAddressSnapshot.current;
    if (!snap) return;
    homeAddressUserTouched.current = false;
    setHomeAddress({ ...snap });
    setHomeAddressError(null);
  };
  const discardVehicle = () => {
    const snap = vehicleSnapshot.current;
    if (!snap) return;
    clearUnsavedVehicle();
    setVehicle({ ...snap });
    setVehicleError(null);
  };
  const discardAvailability = () => {
    const snap = availabilitySnapshot.current;
    if (!snap) return;
    setAvailability({ ...snap });
    setAvailabilityError(null);
  };
  const discardNotifications = () => {
    const snap = notificationsSnapshot.current;
    if (!snap) return;
    setNotifications({ ...snap });
    setNotificationsError(null);
  };
  const discardSecurity = () => {
    const snap = securitySnapshot.current;
    if (!snap) return;
    setSecurity((s) => ({ ...s, ...snap }));
    setSecurityError(null);
  };

  /** Generic, transient feedback. Sections that are not yet wired to a real
   *  endpoint still surface "saved" feedback so the existing UI behaves the
   *  same - only Profile + Security actually persist over the API. */
  const handleSave = (section: string, options?: { raw?: boolean }) => {
    // `raw` messages are already complete sentences (e.g. "Progress saved",
    // "Submitted for approval …") and must NOT get the " saved successfully"
    // suffix; noun labels ("Profile", "Language") do.
    setFeedback(options?.raw ? section : `${section} saved successfully`);
    setTimeout(() => setFeedback(null), 2500);
    // The calling save handler just re-took its snapshot - force the dirty
    // memos to recompute so the "unsaved changes" UI clears even when the
    // server echoed the value back unchanged (no form-state change to trigger
    // the memo on its own).
    bumpSnapshot();
  };

  /** Persist profile fields (name + email + phone) for the signed-in driver.
   *  Uses the shared tenant-scoped `/auth/profile` endpoint that powers the
   *  customer self-service profile form. */
  const handleSaveProfile = async () => {
    if (!sessionToken) {
      setProfileError('You are not signed in.');
      return;
    }
    if (!profile.firstName.trim() || !profile.lastName.trim()) {
      setProfileError('First name and last name are required.');
      return;
    }
    setProfileSaving(true);
    setProfileError(null);
    try {
      const composedName = `${profile.firstName.trim()} ${profile.lastName.trim()}`.trim();
      const { user } = await updateProfile(
        sessionToken,
        {
          name: composedName,
          email: profile.email.trim() || undefined,
          phone: profile.phone.trim() || undefined,
        },
        'tenant',
      );
      onSessionUserUpdate(user);
      syncStoredAuthUser(user);
      const parts = splitName(user.name);
      const nextEmail = user.email || '';
      const nextPhone = user.phone || '';
      setProfile((p) => ({ ...p, firstName: parts.firstName, lastName: parts.lastName, email: nextEmail, phone: nextPhone }));
      // Re-snapshot so the form returns to pristine state post-save.
      personalInfoSnapshot.current = { firstName: parts.firstName, lastName: parts.lastName, email: nextEmail, phone: nextPhone };
      handleSave('Profile');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  /** Persist a password change through the tenant `/auth/password` endpoint. */
  const handleSaveSecurity = async () => {
    if (!sessionToken) {
      setSecurityError('You are not signed in.');
      return;
    }
    const { currentPassword, newPassword, confirmPassword } = security;
    if (!currentPassword && !newPassword && !confirmPassword) {
      // No password change requested - treat the Save as a no-op for the
      // 2FA / biometric toggles below the form so the user still gets feedback.
      handleSave('Security');
      return;
    }
    if (!currentPassword || !newPassword || !confirmPassword) {
      setSecurityError('Fill in all password fields.');
      return;
    }
    if (newPassword.length < 8) {
      setSecurityError('Use at least 8 characters for the new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityError('New password and confirmation do not match.');
      return;
    }
    setSecuritySaving(true);
    setSecurityError(null);
    try {
      await changePassword(sessionToken, currentPassword, newPassword, confirmPassword, 'tenant');
      // The API cleared must_change_password server-side; mirror that
      // into the stored session so the layout's temporary-password guard
      // releases and the rest of the portal unlocks without a re-login.
      const stored = getAuthSession();
      if (stored?.user?.must_change_password) {
        syncStoredAuthUser({ ...stored.user, must_change_password: false });
      }
      setSecurity((s) => ({ ...s, currentPassword: '', newPassword: '', confirmPassword: '' }));
      // Re-snapshot post-save so the cleared password form is pristine.
      securitySnapshot.current = { currentPassword: '', newPassword: '', confirmPassword: '' };
      handleSave('Security');
    } catch (err) {
      setSecurityError(err instanceof Error ? err.message : 'Failed to change password.');
    } finally {
      setSecuritySaving(false);
    }
  };

  /** Permanently delete the signed-in driver account. Mirrors the customer
   *  flow - password confirmation + redirect to driver login on success. */
  const handleDeleteAccount = async () => {
    if (!sessionToken) {
      setDeleteError({ message: 'You are not signed in.' });
      return;
    }
    if (!deletePassword) {
      setDeleteError({ message: 'Enter your password to delete the account.' });
      return;
    }
    if (!isConfirmationTyped(deleteConfirmation)) {
      setDeleteError({ confirmation: 'Type DELETE to confirm.', message: '' });
      return;
    }
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await deleteAccount(sessionToken, deletePassword, deleteConfirmation, 'tenant');
      clearAuthSession();
      navigate('/driver/login', { replace: true });
    } catch (err) {
      setDeleteError(parseDeleteAccountError(err));
      setDeleteLoading(false);
    }
  };

  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setDeletePassword('');
    setDeletePasswordVisible(false);
    setDeleteConfirmation('');
    setDeleteError(null);
  };

  /** Load active token sessions from `/auth/sessions`. Lazy - only fires
   *  when the merchant opens the Security tab so we don't waste a request
   *  on every Settings render. */
  const loadSessions = useCallback(async () => {
    if (!sessionToken) return;
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const list = await fetchSessions(sessionToken, 'tenant');
      setSessions(list);
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : 'Failed to load sessions.');
    } finally {
      setSessionsLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    if (activeTab === 'security') {
      void loadSessions();
    }
  }, [activeTab, loadSessions]);

  /** Pull current 2FA status when the Security tab opens, and again
   *  whenever the setup/disable modal closes so the toggle reflects
   *  the latest server state. */
  const loadTwoFactorStatus = useCallback(async () => {
    if (!sessionToken) return;
    try {
      const data = await fetchTwoFactorStatus(sessionToken, 'tenant');
      setTwoFactorStatus(data);
      setSecurity((s) => ({ ...s, twoFactor: data.two_factor_enabled }));
    } catch {
      // Non-fatal - toggle stays at last-known state.
    }
  }, [sessionToken]);

  useEffect(() => {
    if (activeTab === 'security') {
      void loadTwoFactorStatus();
    }
  }, [activeTab, loadTwoFactorStatus]);

  /** Persist the biometric toggle through `/driver/preferences`. The web
   *  Settings page can't actually use biometrics - this controls whether
   *  the mobile app prompts for FaceID/TouchID at login. */
  const handleBiometricToggle = async (next: boolean) => {
    // Optimistic toggle so the UI feels instant; revert on failure.
    const prev = security.biometric;
    setSecurity((s) => ({ ...s, biometric: next }));
    setBiometricSaving(true);
    setBiometricError(null);
    try {
      await updateDriverPreferences({ biometric_enabled: next });
    } catch (err) {
      setSecurity((s) => ({ ...s, biometric: prev }));
      setBiometricError(err instanceof Error ? err.message : 'Failed to save biometric preference.');
    } finally {
      setBiometricSaving(false);
    }
  };

  /** Revoke one personal access token. If the merchant revokes their own
   *  current session, clear local auth and redirect to login. */
  const handleRevokeSession = async (session: SessionInfo) => {
    if (!sessionToken) return;
    setRevokingSessionId(session.id);
    setSessionsError(null);
    try {
      await revokeSession(sessionToken, session.id, 'tenant');
      if (session.is_current) {
        clearAuthSession();
        navigate('/driver/login', { replace: true });
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : 'Failed to revoke session.');
    } finally {
      setRevokingSessionId(null);
    }
  };

  /** Sign out every other device than this one. Backend `revokeAllSessions`
   *  hits `DELETE /auth/sessions`, which the controller is expected to
   *  scope to "all but the current token" - matching merchant behavior. */
  const handleRevokeAllOtherSessions = async () => {
    if (!sessionToken) return;
    setRevokingSessionId('all');
    setSessionsError(null);
    try {
      await revokeAllSessions(sessionToken, 'tenant');
      // Refresh from server so we display whatever the backend kept (the
      // current token typically survives a "revoke all" call).
      await loadSessions();
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : 'Failed to revoke other sessions.');
    } finally {
      setRevokingSessionId(null);
    }
  };

  /** Load the driver row (vehicle, avatar, emergency contact, notification
   *  prefs, availability settings) on mount so every form field reflects
   *  what's actually saved server-side rather than the empty defaults. */
  useEffect(() => {
    if (!sessionToken) return;
    let cancelled = false;
    fetchDriverProfile()
      .then((d) => {
        if (cancelled) return;

        // Vehicle (extended)
        const nextVehicle = {
          type: d.vehicle_type || 'car',
          make: d.vehicle_make || '',
          model: d.vehicle_model || '',
          year: d.vehicle_year || '',
          color: d.vehicle_color || '',
          plate: d.vehicle_plate || '',
          fuelType: d.vehicle_fuel_type || '',
          insurancePolicy: d.vehicle_insurance_policy || '',
          insuranceExpiry: d.vehicle_insurance_expiry || '',
        };
        // A form the driver left unsaved on this step comes back on top of the
        // saved values. The snapshot stays what the server has, so the form is
        // pristine after hydration — or shows as edited when one came back.
        const userId = getAuthSession()?.user?.id;
        const parked = parksVehicle && userId != null ? takeUnsavedVehicle(String(userId)) : null;
        // Never onto a vehicle under review — it is locked until the merchant decides.
        const unsaved = d.vehicle_status === 'pending' ? null : parked;
        setVehicle(unsaved ?? nextVehicle);
        vehicleSnapshot.current = { ...nextVehicle };
        setVehicleStatus((d.vehicle_status as 'pending' | 'verified' | 'rejected' | null) ?? null);
        setVehicleReviewNotes(d.vehicle_review_notes ?? null);

        // Profile (name + avatar + emergency contact)
        const nextEmergencyContact = d.emergency_contact_name || '';
        const nextEmergencyPhone = d.emergency_contact_phone || '';
        // The name comes from the driver profile payload, not only the
        // auth session: the payload applies the merchant roster's rule
        // (per-tenant driver-row name wins over the global account name),
        // while the session only ever carries the account name — so a
        // name the merchant set in their panel never reached this form
        // (items 36/37). Fall back to splitting the composed name for
        // payloads that pre-date the split fields.
        const payloadName = d.first_name || d.last_name
          ? { firstName: d.first_name || '', lastName: d.last_name || '' }
          : d.name
            ? splitName(d.name)
            : null;
        setProfile((p) => ({
          ...p,
          ...(payloadName ?? {}),
          avatar: resolveDriverProfileAvatarUrl(d.avatar_url) || '',
          emergencyContact: nextEmergencyContact,
          emergencyPhone: nextEmergencyPhone,
        }));
        // Refresh snapshots so the forms are pristine after hydration.
        emergencyContactSnapshot.current = { emergencyContact: nextEmergencyContact, emergencyPhone: nextEmergencyPhone };
        if (payloadName && personalInfoSnapshot.current) {
          personalInfoSnapshot.current = { ...personalInfoSnapshot.current, ...payloadName };
          bumpSnapshot();
        }

        // Home address (GPS fallback for dispatch maps)
        const nextHomeAddress: AddressInputValue = {
          ...emptyAddressInputValue(),
          street: d.home_address || '',
          latitude: d.home_latitude ?? null,
          longitude: d.home_longitude ?? null,
          city: d.home_city || '',
          state: d.home_state || '',
          country: d.home_country || '',
          postalCode: d.home_postal_code || '',
          country_id: d.home_country_id ?? null,
          state_id: d.home_state_id ?? null,
          city_id: d.home_city_id ?? null,
        };
        homeAddressUserTouched.current = false;
        setHomeAddress(nextHomeAddress);
        homeAddressSnapshot.current = { ...nextHomeAddress };

        // Biometric preference comes from the driver row, not /auth.
        setSecurity((s) => ({ ...s, biometric: !!d.biometric_enabled }));

        // Seed the Appearance "Low data mode" toggle from the server value so
        // it reflects the saved preference (it reads this localStorage key);
        // without this the toggle showed OFF on a fresh device even when the
        // server had it ON.
        try { localStorage.setItem('routeit_driver_low_data', d.low_data_mode ? '1' : '0'); } catch { /* ignore */ }

        // Notifications (snake_case ↔ camelCase mapping)
        if (d.notification_preferences) {
          const np = d.notification_preferences;
          const nextNotifications = {
            newJob: !!np.new_job,
            earnings: !!np.earnings,
            customerMessages: !!np.customer_messages,
            promotions: !!np.promotions,
            systemUpdates: !!np.system_updates,
            channelPush: !!np.channel_push,
            channelEmail: !!np.channel_email,
            channelSms: !!np.channel_sms,
          };
          setNotifications(nextNotifications);
          notificationsSnapshot.current = { ...nextNotifications };
        }

        // Availability (snake_case ↔ camelCase mapping)
        if (d.availability_settings) {
          const av = d.availability_settings;
          const nextAvailability = {
            autoAccept: !!av.auto_accept,
            voiceNavigation: !!av.voice_navigation,
            shareOfflineLocation: !!av.share_offline_location,
            maxDistance: typeof av.max_distance_km === 'number' ? av.max_distance_km : 15,
            workingHoursStart: av.working_hours_start || '08:00',
            workingHoursEnd: av.working_hours_end || '18:00',
            preferredZones: av.preferred_zones || '',
          };
          setAvailability(nextAvailability);
          availabilitySnapshot.current = { ...nextAvailability };
        }
        // Snapshots were just refreshed from the server - recompute dirty flags
        // so nothing shows as unsaved right after hydration.
        bumpSnapshot();
      })
      .catch(() => {
        // Silent - driver might not have a row yet for this tenant; the form
        // remains editable and saves will create it.
      });
    return () => { cancelled = true; };
  }, [sessionToken]);

  const buildVehiclePayload = (submit: boolean): DriverVehicleUpdate => {
    const req = getVehicleRequirements(vehicle.type);
    // A field the vehicle type doesn't have is sent as explicit null rather
    // than omitted: omitting leaves the previous value on the row, so a driver
    // switching car → bicycle would keep a licence plate and insurance policy
    // that dispatch and customers still see. Everything else keeps the
    // omit-when-empty behaviour so a blank field never wipes stored data.
    return {
      vehicle_type: vehicle.type as DriverVehicleUpdate['vehicle_type'],
      vehicle_model: vehicle.model.trim() || undefined,
      vehicle_plate: req.plate === 'hidden' ? null : (vehicle.plate.trim() || undefined),
      vehicle_make: vehicle.make.trim() || undefined,
      vehicle_year: vehicle.year.trim() || undefined,
      vehicle_color: vehicle.color.trim() || undefined,
      vehicle_fuel_type: req.fuelType === 'hidden' ? null : (vehicle.fuelType || undefined),
      vehicle_insurance_policy: req.insurance === 'hidden' ? null : (vehicle.insurancePolicy.trim() || undefined),
      vehicle_insurance_expiry: req.insurance === 'hidden' ? null : (vehicle.insuranceExpiry || null),
      submit,
    };
  };

  const syncVehicleFromDriver = (driver: import('../../../../services/driverApp').DriverProfile) => {
    const next = {
      type: driver.vehicle_type || 'car',
      make: driver.vehicle_make || '',
      model: driver.vehicle_model || '',
      year: driver.vehicle_year || '',
      color: driver.vehicle_color || '',
      plate: driver.vehicle_plate || '',
      fuelType: driver.vehicle_fuel_type || '',
      insurancePolicy: driver.vehicle_insurance_policy || '',
      insuranceExpiry: driver.vehicle_insurance_expiry || '',
    };
    clearUnsavedVehicle();
    setVehicle(next);
    vehicleSnapshot.current = { ...next };
    setVehicleStatus((driver.vehicle_status as 'pending' | 'verified' | 'rejected' | null) ?? null);
    setVehicleReviewNotes(driver.vehicle_review_notes ?? null);
  };

  /** Save vehicle data to the server without submitting for approval.
   *  vehicle_status is left unchanged - the driver can review their saved
   *  data and decide to send for approval separately. Not offered for an
   *  approved vehicle: the API refuses a plain save that changes one, since
   *  an approved vehicle may only change through review. */
  const handleSaveDraft = async () => {
    if (!sessionToken) { setVehicleError('You are not signed in.'); return; }
    setVehicleSaving(true);
    setVehicleError(null);
    setVehicleErrors({});
    try {
      const { driver } = await updateDriverVehicle(buildVehiclePayload(false));
      syncVehicleFromDriver(driver);
      handleSave('Progress saved', { raw: true });
    } catch (err) {
      setVehicleError(err instanceof Error ? err.message : 'Failed to save vehicle.');
    } finally {
      setVehicleSaving(false);
    }
  };

  /** Validate required fields, then save + submit for merchant approval.
   *  Sets vehicle_status → pending and triggers a merchant notification.
   *  Returns true when the submission actually reached the server so the
   *  caller can show a confirmation right next to the button (the shared
   *  `feedback` banner sits at the top of the page, far above the submit
   *  button on this long form, so it goes unseen on its own). */
  const handleSubmitForApproval = async (
    photosUploaded: number,
    /** Last stop before the vehicle locks for review: resolves true when the
     *  driver confirms they're done. Asked only once everything checks out. */
    confirm?: () => Promise<boolean>,
    /** Required identity documents not yet on file (or rejected), by label —
     *  the merchant reviews the application whole, so they go in first. */
    missingDocuments: string[] = [],
  ): Promise<boolean> => {
    if (!sessionToken) { setVehicleError('You are not signed in.'); return false; }
    // The merchant reviews a person, not just a vehicle: the server refuses a
    // submission without a profile photo, so stop here before any request.
    // The tab then shows the photo card in place and carries on by itself once
    // a photo is on file — the driver never has to leave this step for it.
    const photoMissingMessage = 'Add a photo of your face before sending for approval, so the merchant can recognise you.';
    if (!profile.avatar) {
      setVehicleErrors({});
      // Save what was typed first. The photo check used to come before any
      // save, and a driver who went off to add the photo lost the whole form.
      if (vehicleDirty && vehicleStatus !== 'verified') {
        setVehicleSubmitting(true);
        try {
          const { driver } = await updateDriverVehicle(buildVehiclePayload(false));
          syncVehicleFromDriver(driver);
        } catch (err) {
          setVehicleError(err instanceof Error ? err.message : 'Failed to save vehicle.');
          return false;
        } finally {
          setVehicleSubmitting(false);
        }
        setVehicleError(`${photoMissingMessage} Your vehicle details are saved.`);
      } else {
        setVehicleError(photoMissingMessage);
      }
      setVehicleNeedsProfilePhoto(true);
      return false;
    }
    setVehicleNeedsProfilePhoto(false);
    // A fresh attempt: the photo notice from the last one no longer applies.
    setVehicleError(null);
    // Only ask for what this vehicle actually has — a bicycle has no licence
    // plate, so requiring one made approval unreachable for bicycle couriers.
    const req = getVehicleRequirements(vehicle.type);
    const errors: Record<string, string> = {};
    if (!vehicle.type) errors.type = 'Vehicle type is required.';
    if (req.plate === 'required' && !vehicle.plate.trim()) errors.plate = 'License plate is required.';
    if (req.make === 'required' && !vehicle.make.trim()) errors.make = 'Brand is required.';
    if (req.model === 'required' && !vehicle.model.trim()) errors.model = 'Model is required.';
    if (photosUploaded < req.minPhotos) errors.photos = photosRequiredMessage(req.minPhotos);
    if (missingDocuments.length > 0) {
      errors.documents = documentsRequiredMessage(missingDocuments);
    }
    if (Object.keys(errors).length > 0) {
      setVehicleErrors(errors);
      return false;
    }
    if (confirm && !(await confirm())) return false;
    setVehicleErrors({});
    setVehicleSubmitting(true);
    setVehicleError(null);
    try {
      const { driver } = await updateDriverVehicle(buildVehiclePayload(true));
      syncVehicleFromDriver(driver);
      handleSave('Submitted for approval - the merchant will review your details.', { raw: true });
      return true;
    } catch (err) {
      const code = err instanceof DriverApiError ? err.code : undefined;
      if (code === 'profile_photo_required') setVehicleNeedsProfilePhoto(true);
      setVehicleError(
        code === 'profile_photo_required'
          ? photoMissingMessage
          : err instanceof Error ? err.message : 'Failed to submit for approval.',
      );
      return false;
    } finally {
      setVehicleSubmitting(false);
    }
  };

  /** Persist emergency contact through `/driver/emergency-contact`. The
   *  Profile tab Save covers name/email/phone (via `/auth/profile`); this
   *  one covers the emergency contact pair which lives on the driver row. */
  const handleSaveEmergencyContact = async () => {
    if (!sessionToken) {
      setEmergencyError('You are not signed in.');
      return;
    }
    setEmergencySaving(true);
    setEmergencyError(null);
    try {
      const { driver } = await updateDriverEmergencyContact({
        emergency_contact_name: profile.emergencyContact.trim() || null,
        emergency_contact_phone: profile.emergencyPhone.trim() || null,
      });
      const nextEmergencyContact = driver.emergency_contact_name || '';
      const nextEmergencyPhone = driver.emergency_contact_phone || '';
      setProfile((p) => ({
        ...p,
        emergencyContact: nextEmergencyContact,
        emergencyPhone: nextEmergencyPhone,
      }));
      // Re-snapshot post-save so the form returns to pristine state.
      emergencyContactSnapshot.current = { emergencyContact: nextEmergencyContact, emergencyPhone: nextEmergencyPhone };
      handleSave('Emergency contact');
    } catch (err) {
      setEmergencyError(err instanceof Error ? err.message : 'Failed to save emergency contact.');
    } finally {
      setEmergencySaving(false);
    }
  };

  /** Persist the driver's home / saved address through `/driver/home-address`. */
  const handleSaveHomeAddress = async () => {
    setHomeAddressSaving(true);
    setHomeAddressError(null);
    try {
      const result = await updateDriverHomeAddress({
        home_address: homeAddress.street.trim() || null,
        home_latitude: homeAddress.latitude,
        home_longitude: homeAddress.longitude,
        home_city: homeAddress.city.trim() || null,
        home_state: homeAddress.state.trim() || null,
        home_country: homeAddress.country.trim() || null,
        home_postal_code: homeAddress.postalCode.trim() || null,
        home_country_id: homeAddress.country_id,
        home_state_id: homeAddress.state_id,
        home_city_id: homeAddress.city_id,
      });
      const next: AddressInputValue = {
        ...homeAddress,
        street: result.home_address || '',
        latitude: result.home_latitude,
        longitude: result.home_longitude,
        city: result.home_city || '',
        state: result.home_state || '',
        country: result.home_country || '',
        postalCode: result.home_postal_code || '',
        country_id: result.home_country_id ?? null,
        state_id: result.home_state_id ?? null,
        city_id: result.home_city_id ?? null,
      };
      homeAddressUserTouched.current = false;
      setHomeAddress(next);
      homeAddressSnapshot.current = { ...next };
      handleSave('Home address');
    } catch (err) {
      setHomeAddressError(err instanceof Error ? err.message : 'Failed to save home address.');
    } finally {
      setHomeAddressSaving(false);
    }
  };

  /** Persist notification preferences through `/driver/notifications`. */
  const handleSaveNotifications = async () => {
    if (!sessionToken) {
      setNotificationsError('You are not signed in.');
      return;
    }
    setNotificationsSaving(true);
    setNotificationsError(null);
    try {
      const payload: Partial<DriverNotificationPreferences> = {
        new_job: notifications.newJob,
        earnings: notifications.earnings,
        customer_messages: notifications.customerMessages,
        promotions: notifications.promotions,
        system_updates: notifications.systemUpdates,
        channel_push: notifications.channelPush,
        channel_email: notifications.channelEmail,
        channel_sms: notifications.channelSms,
      };
      const { notification_preferences } = await updateDriverNotificationPreferences(payload);
      const nextNotifications = {
        newJob: !!notification_preferences.new_job,
        earnings: !!notification_preferences.earnings,
        customerMessages: !!notification_preferences.customer_messages,
        promotions: !!notification_preferences.promotions,
        systemUpdates: !!notification_preferences.system_updates,
        channelPush: !!notification_preferences.channel_push,
        channelEmail: !!notification_preferences.channel_email,
        channelSms: !!notification_preferences.channel_sms,
      };
      setNotifications(nextNotifications);
      // Re-snapshot post-save so the form returns to pristine state.
      notificationsSnapshot.current = { ...nextNotifications };
      handleSave('Notifications');
    } catch (err) {
      setNotificationsError(err instanceof Error ? err.message : 'Failed to save notifications.');
    } finally {
      setNotificationsSaving(false);
    }
  };

  /** Persist availability + dispatch settings through `/driver/availability`. */
  const handleSaveAvailability = async () => {
    if (!sessionToken) {
      setAvailabilityError('You are not signed in.');
      return;
    }
    setAvailabilitySaving(true);
    setAvailabilityError(null);
    try {
      const payload: Partial<DriverAvailabilitySettings> = {
        auto_accept: availability.autoAccept,
        voice_navigation: availability.voiceNavigation,
        share_offline_location: availability.shareOfflineLocation,
        max_distance_km: availability.maxDistance,
        working_hours_start: availability.workingHoursStart,
        working_hours_end: availability.workingHoursEnd,
        preferred_zones: availability.preferredZones,
      };
      const { availability_settings } = await updateDriverAvailabilitySettings(payload);
      const nextAvailability = {
        autoAccept: !!availability_settings.auto_accept,
        voiceNavigation: !!availability_settings.voice_navigation,
        shareOfflineLocation: !!availability_settings.share_offline_location,
        maxDistance: typeof availability_settings.max_distance_km === 'number' ? availability_settings.max_distance_km : 15,
        workingHoursStart: availability_settings.working_hours_start || '08:00',
        workingHoursEnd: availability_settings.working_hours_end || '18:00',
        preferredZones: availability_settings.preferred_zones || '',
      };
      setAvailability(nextAvailability);
      // Re-snapshot post-save so the form returns to pristine state.
      availabilitySnapshot.current = { ...nextAvailability };
      handleSave('Availability');
    } catch (err) {
      setAvailabilityError(err instanceof Error ? err.message : 'Failed to save availability.');
    } finally {
      setAvailabilitySaving(false);
    }
  };

  /** Pick a file via the hidden input and POST it to `/driver/avatar`. */
  const handleAvatarFile = async (file: File | null) => {
    if (!file || !sessionToken) return;
    if (!file.type.startsWith('image/')) {
      setAvatarError('Choose an image file.');
      return;
    }
    setAvatarUploading(true);
    setAvatarError(null);
    try {
      // Shrink before upload. A full-res phone photo (3–8 MB) gets rejected by
      // the proxy's body-size limit before reaching the API, which the browser
      // reports as a useless "Failed to fetch". Resizing keeps it well under
      // the limit (and matches the recommended 512×512 avatar size).
      const optimized = await resizeImageFile(file, { maxDim: 1024, quality: 0.85 });
      const { driver } = await uploadDriverProfileAvatar(optimized);
      const resolvedUrl = resolveDriverProfileAvatarUrl(driver.avatar_url) || '';
      setProfile((p) => ({ ...p, avatar: resolvedUrl }));
      const userId = getAuthSession()?.user?.id ?? 'guest';
      const storageKey = `routeit_driver_avatar_${userId}`;
      if (resolvedUrl) localStorage.setItem(storageKey, resolvedUrl);
      else localStorage.removeItem(storageKey);
      window.dispatchEvent(new CustomEvent('routeit-driver-avatar-updated'));
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      // "Failed to fetch" is the browser's opaque network/size error - give the
      // driver something actionable instead.
      setAvatarError(
        /failed to fetch|network/i.test(raw)
          ? 'Could not upload the photo. Check your connection and try a smaller image.'
          : raw || 'Failed to upload photo.',
      );
    } finally {
      setAvatarUploading(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  /** Remove the saved avatar via DELETE `/driver/avatar`. */
  const handleAvatarRemove = async () => {
    if (!sessionToken || !profile.avatar) return;
    setAvatarUploading(true);
    setAvatarError(null);
    try {
      await deleteDriverProfileAvatar();
      setProfile((p) => ({ ...p, avatar: '' }));
      const userId = getAuthSession()?.user?.id ?? 'guest';
      localStorage.removeItem(`routeit_driver_avatar_${userId}`);
      window.dispatchEvent(new CustomEvent('routeit-driver-avatar-updated'));
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Failed to remove photo.');
    } finally {
      setAvatarUploading(false);
    }
  };

  return {
    // shared
    feedback,
    handleSave,
    // profile
    profile,
    setProfile,
    profileSaving,
    profileError,
    handleSaveProfile,
    discardPersonalInfo,
    personalInfoDirty,
    // avatar
    avatarInputRef,
    avatarUploading,
    avatarError,
    handleAvatarFile,
    handleAvatarRemove,
    // emergency contact
    emergencySaving,
    emergencyError,
    emergencyContactDirty,
    handleSaveEmergencyContact,
    discardEmergencyContact,
    // home address
    homeAddress,
    setHomeAddress,
    homeAddressDirty,
    homeAddressSaving,
    homeAddressError,
    handleSaveHomeAddress,
    discardHomeAddress,
    // vehicle
    vehicle,
    setVehicle,
    vehicleSaving,
    vehicleSubmitting,
    vehicleError,
    vehicleErrors,
    vehicleDirty,
    vehicleTypeChanged,
    vehicleStatus,
    vehicleReviewNotes,
    vehicleNeedsProfilePhoto,
    handleSaveDraft,
    handleSubmitForApproval,
    discardVehicle,
    // availability
    availability,
    setAvailability,
    availabilitySaving,
    availabilityError,
    availabilityDirty,
    handleSaveAvailability,
    discardAvailability,
    // notifications
    notifications,
    setNotifications,
    notificationsSaving,
    notificationsError,
    notificationsDirty,
    handleSaveNotifications,
    discardNotifications,
    // security
    security,
    setSecurity,
    securitySaving,
    securityError,
    securityDirty,
    handleSaveSecurity,
    discardSecurity,
    // sessions
    sessions,
    sessionsLoading,
    sessionsError,
    revokingSessionId,
    handleRevokeSession,
    handleRevokeAllOtherSessions,
    // 2fa
    twoFactorStatus,
    show2faSetup,
    setShow2faSetup,
    show2faDisable,
    setShow2faDisable,
    loadTwoFactorStatus,
    // biometric
    biometricError,
    handleBiometricToggle,
    // delete account
    showDeleteModal,
    setShowDeleteModal,
    deletePassword,
    setDeletePassword,
    deletePasswordVisible,
    setDeletePasswordVisible,
    deleteConfirmation,
    setDeleteConfirmation,
    deleteLoading,
    deleteError,
    handleDeleteAccount,
    closeDeleteModal,
  };
};
