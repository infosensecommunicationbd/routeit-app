import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  changePassword,
  clearAuthSession,
  confirmTwoFactor,
  deleteAccount,
  disableTwoFactor,
  fetchSessions,
  fetchTwoFactorStatus,
  getAuthSession,
  parseDeleteAccountError,
  revokeAllSessions,
  revokeSession,
  sendPhoneChangeCode,
  setupTwoFactor,
  syncStoredAuthUser,
  updateProfile,
  verifyPhoneChange,
  type AuthUser,
  type DeleteAccountErrors,
  type SessionInfo,
  type TwoFactorSetupResponse,
} from '../../../services/auth';
import {
  deleteOwnCustomerAvatar,
  fetchOwnCustomerRecord,
  fetchOwnNotificationPreferences,
  resolveAvatarUrl,
  setStoredCustomerAvatarUrl,
  updateOwnCustomerProfile,
  updateOwnNotificationPreferences,
  uploadOwnCustomerAvatar,
  type ApiCustomer,
} from '../../../services/customers';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { DEFAULT_PREFERENCES } from './profile/constants';
import type { CustomerPreferences, EditableField, ModalType, TwoFaWizardStep } from './profile/types';
import ProfileHeaderSection from './profile/components/ProfileHeaderSection';
import AccountActionsSection from './profile/components/AccountActionsSection';
import NotificationPreferencesSection from './profile/components/NotificationPreferencesSection';
import TwoFactorSection from './profile/components/TwoFactorSection';
import SessionsSection from './profile/components/SessionsSection';
import ChangePasswordDialog from './profile/dialogs/ChangePasswordDialog';
import DeliveryInstructionsDialog from './profile/dialogs/DeliveryInstructionsDialog';
import DeleteAccountDialog from './profile/dialogs/DeleteAccountDialog';
import { isConfirmationTyped } from '../../../components/common/TypedConfirmationField';
import TwoFactorSetupDialog from './profile/dialogs/TwoFactorSetupDialog';
import DisableTwoFactorDialog from './profile/dialogs/DisableTwoFactorDialog';
import { VerifyCodeModal } from '../../dashboard/profile/dialogs/VerifyCodeModal';

type ProfileTabId = 'profile' | 'security' | 'notification' | 'danger';

interface ProfileTab {
  id: ProfileTabId;
  label: string;
  icon: React.ReactNode;
}

/** Tab bar config — visual chrome mirrors the merchant payments
 *  TabNavigation (rounded-xl pill + active white state). Order is
 *  user-flow priority: identity first, then sign-in security, then
 *  service-behaviour preferences, then the isolated danger zone. */
const PROFILE_TABS: ProfileTab[] = [
  {
    id: 'profile',
    label: 'Profile',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
  {
    id: 'security',
    label: 'Security',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 10-8 0v4h8z" />
      </svg>
    ),
  },
  {
    id: 'notification',
    label: 'Notifications',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V4a2 2 0 10-4 0v1.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
      </svg>
    ),
  },
  {
    id: 'danger',
    label: 'Danger zone',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5 19h14a2 2 0 001.84-2.75L13.74 4a2 2 0 00-3.48 0L3.16 16.25A2 2 0 005 19z" />
      </svg>
    ),
  },
];

/** One-line descriptions shown under each label in the settings sidebar so the
 *  nav explains what lives in each section at a glance. */
const NAV_DESCRIPTIONS: Record<ProfileTabId, string> = {
  profile: 'Your identity and account details',
  security: 'Password, two-factor, and sessions',
  notification: 'How we keep you updated',
  danger: 'Delete your account',
};

const CustomerProfileView: React.FC = () => {
  const navigate = useNavigate();
  const session = useMemo(() => getAuthSession(), []);
  const tenant = session?.tenant;
  const token = session?.token || '';
  const [activeTab, setActiveTab] = useState<ProfileTabId>('profile');

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(session?.user ?? null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<EditableField>(null);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [nameDraft, setNameDraft] = useState(session?.user?.name || '');
  const [emailDraft, setEmailDraft] = useState(session?.user?.email || '');
  const [phoneDraft, setPhoneDraft] = useState(session?.user?.phone || '');
  /* Snapshot of the field value taken the moment edit mode opens — Discard
   * restores the in-progress draft back to this baseline so the user doesn't
   * silently lose pristine data after typing into the input. */
  const [editSnapshot, setEditSnapshot] = useState<string>('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [preferences, setPreferences] = useState<CustomerPreferences>(DEFAULT_PREFERENCES);
  const [preferenceMessage, setPreferenceMessage] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<DeleteAccountErrors | null>(null);

  const [prefsLoading, setPrefsLoading] = useState(false);
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsError, setPrefsError] = useState('');

  /* Customer record (the merchant-side `customers` row, scoped to this
   * tenant). Holds the storefront-visible fields the user row alone
   * doesn't carry: type, status, totals, joined date, delivery_instructions. */
  const [customerRecord, setCustomerRecord] = useState<ApiCustomer | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState('');

  /* Delivery instructions edit modal state */
  const [instructionsDraft, setInstructionsDraft] = useState('');
  const [instructionsSaving, setInstructionsSaving] = useState(false);
  const [instructionsError, setInstructionsError] = useState('');

  /* ── Two-factor authentication state ───────────────────────────────
   * Both the merchant and customer flows now wire the real backend
   * (`/auth/2fa/*` is tenant-scoped and already accepts customer
   * Sanctum tokens). Status hydrates on mount; the wizard
   * holds onto the setup payload (secret + otpauth URI + recovery
   * codes) for the duration of enrollment so a back-and-forth between
   * steps doesn't rotate the secret on every render. */
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaError, setTwoFaError] = useState('');
  const [twoFaMessage, setTwoFaMessage] = useState('');
  const [twoFaRecoveryRemaining, setTwoFaRecoveryRemaining] = useState<number | null>(null);
  const [twoFaWizardStep, setTwoFaWizardStep] = useState<TwoFaWizardStep>(1);
  const [twoFaSetup, setTwoFaSetup] = useState<TwoFactorSetupResponse | null>(null);
  const [twoFaCodeDigits, setTwoFaCodeDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [twoFaWizardLoading, setTwoFaWizardLoading] = useState(false);
  const [twoFaWizardError, setTwoFaWizardError] = useState('');
  const [twoFaSecretCopied, setTwoFaSecretCopied] = useState(false);
  const [twoFaRecoveryCopied, setTwoFaRecoveryCopied] = useState(false);
  const [disableTwoFaPassword, setDisableTwoFaPassword] = useState('');
  const [disableTwoFaLoading, setDisableTwoFaLoading] = useState(false);
  const [disableTwoFaError, setDisableTwoFaError] = useState('');
  const twoFaCodeRefs = useRef<Array<HTMLInputElement | null>>([]);

  /* Lifecycle guards. `scheduleClear` records every message-clear timer so
   * we can cancel them on unmount, and `isMountedRef` lets late async
   * resolutions (e.g. the status refetch in closeTwoFaWizard) bail instead
   * of calling setState on an unmounted component when the user navigates
   * away mid-flow. */
  const isMountedRef = useRef(true);
  const timersRef = useRef<number[]>([]);
  const scheduleClear = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);
  useEffect(() => () => {
    isMountedRef.current = false;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  /* ── Active sessions state ─────────────────────────────────────────
   * Backed by the tenant `/auth/sessions` route, which already accepts
   * customer Sanctum tokens. An empty list just means no other devices
   * are signed in — surfaced as the standard "no active sessions" copy
   * below. Network/auth failures fall into `sessionsError` and render
   * inline. */
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState('');
  const [sessionsRevoking, setSessionsRevoking] = useState<number | 'all' | null>(null);

  /* ── Confirmation gate ─────────────────────────────────────────────
   * Consequential one-click actions (revoking sessions, removing the
   * profile photo, re-enrolling 2FA) park here and only run once the
   * customer confirms in the shared ConfirmDialog — a stray click can't
   * sign devices out or rotate the 2FA secret. */
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'revoke-session'; id: number }
    | { kind: 'revoke-all-sessions' }
    | { kind: 'remove-avatar' }
    | { kind: 'reenroll-2fa' }
    | null
  >(null);

  /** Load the customer record on mount so we can render the totals strip
   *  and pre-populate the delivery-instructions textarea. */
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchOwnCustomerRecord()
      .then(({ customer }) => {
        if (cancelled || !customer) return;
        setCustomerRecord(customer);
        const resolved = resolveAvatarUrl(customer.avatar_url) || null;
        setAvatar(resolved);
        // Seed the shared cache so the header / order-detail map render
        // the current avatar on first paint without waiting for an
        // upload event.
        setStoredCustomerAvatarUrl(resolved);
      })
      .catch(() => {
        // Non-fatal — the storefront still renders the user-side fields.
        // Customer record may not exist yet for very new accounts.
      });
    return () => { cancelled = true; };
  }, [token]);

  /** Pull notification preferences from the customer-self API on mount.
   *  Falls back to the in-memory defaults if the call fails so the modal
   *  still renders something sensible. */
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setPrefsLoading(true);
    fetchOwnNotificationPreferences()
      .then(({ notification_preferences }) => {
        if (cancelled) return;
        setPreferences({ ...DEFAULT_PREFERENCES, ...notification_preferences });
      })
      .catch(() => {
        if (cancelled) return;
        // Leave the defaults — surface no error here, the user only sees
        // the prefs modal on demand.
      })
      .finally(() => { if (!cancelled) setPrefsLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  /** Pull current 2FA status on mount. The endpoint is read-only and
   *  cheap; we surface any failure silently so the rest of the page
   *  still renders if the tenant-side route is missing on this API
   *  build. The card defaults to "disabled" in that case. */
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchTwoFactorStatus(token, 'tenant')
      .then((status) => {
        if (cancelled) return;
        setTwoFaEnabled(Boolean(status.two_factor_enabled));
        setTwoFaRecoveryRemaining(status.recovery_codes_remaining ?? null);
      })
      .catch(() => {
        // Non-fatal — leave the toggle as "disabled" and let the user
        // attempt to enable; the error from setupTwoFactor will surface
        // the same backend gap with more context.
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  /** Memoized loader so the Sessions card and the "revoke all" handler
   *  can both refresh from the same source without re-declaring the
   *  effect logic. Errors surface inline via `sessionsError` — the
   *  empty-list case is handled by the rendering branch below. */
  const loadSessions = useCallback(async () => {
    if (!token) return;
    setSessionsLoading(true);
    setSessionsError('');
    try {
      const list = await fetchSessions(token, 'tenant');
      setSessions(list);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load sessions.';
      setSessionsError(message);
    } finally {
      setSessionsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const applyUserUpdate = (nextUser: AuthUser) => {
    setCurrentUser(nextUser);
    setNameDraft(nextUser.name || '');
    setEmailDraft(nextUser.email || '');
    setPhoneDraft(nextUser.phone || '');
    syncStoredAuthUser(nextUser);
  };

  /* ----- Phone verification (issue #1 — parity with the merchant profile) -----
   * A phone change is verified via a code sent to the NEW number over the
   * tenant's configured channel (WhatsApp / Telegram) before it's applied —
   * matching the merchant ContactInfoSection. When the tenant has NO channel
   * configured the backend returns OTP_NOT_CONFIGURED; we then fall back to a
   * direct (unverified) save so a customer is never blocked from updating their
   * phone, mirroring signup's graceful degradation. */
  const [phoneVerifyOpen, setPhoneVerifyOpen] = useState(false);
  const [pendingPhone, setPendingPhone] = useState('');
  /** Matches the backend's "verification isn't available" family of messages so
   *  the change degrades to a direct save instead of surfacing an error. */
  const OTP_UNAVAILABLE_RE = /isn'?t available|not available|not configured/i;

  const startPhoneChange = async (newPhone: string) => {
    if (!token) { setProfileError('Not authenticated. Please log in again.'); return; }
    setProfileLoading(true);
    setProfileError('');
    setProfileMessage('');
    try {
      // Try to send a verification code to the new number. Success means the
      // tenant has a channel → gate the change behind the code.
      await sendPhoneChangeCode(token, newPhone, 'tenant');
      setPendingPhone(newPhone);
      setPhoneVerifyOpen(true);
      setEditingField(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not start phone verification.';
      if (OTP_UNAVAILABLE_RE.test(message)) {
        // No verification channel configured — apply the change directly, then
        // exit inline-edit mode so the phone field doesn't stay open with a
        // false "unsaved changes" banner (matching the name / email save paths).
        await saveProfile({ phone: newPhone }, 'Phone number updated.');
        setEditingField(null);
      } else {
        // Real failure (invalid number / already in use / unchanged) — surface it.
        setProfileError(message);
      }
    } finally {
      setProfileLoading(false);
    }
  };

  /** Persist notification preferences through the customer-self API instead
   *  of localStorage. Optimistic on the toggle in the modal — only commits
   *  the result on Save. */
  const persistPreferences = async (nextPrefs: CustomerPreferences) => {
    if (!token) return;
    setPrefsSaving(true);
    setPrefsError('');
    try {
      const { notification_preferences } = await updateOwnNotificationPreferences(nextPrefs);
      setPreferences({ ...DEFAULT_PREFERENCES, ...notification_preferences });
      setPreferenceMessage('Notification preferences saved.');
      scheduleClear(() => setPreferenceMessage(''), 2500);
    } catch (error) {
      setPrefsError(error instanceof Error ? error.message : 'Failed to save preferences.');
      throw error;
    } finally {
      setPrefsSaving(false);
    }
  };

  /** Avatar upload — now persists through `/customer/avatar` instead of
   *  localStorage. Optimistically swaps in a preview URL while the upload
   *  is in flight, then settles on the resolved server URL. */
  const handleAvatarChange = async (url: string | null, file?: File | null) => {
    if (!token) return;
    setAvatarError('');
    if (file) {
      // Show the local preview immediately for UI snappiness; the server
      // URL replaces it once the upload returns.
      setAvatar(url);
      setAvatarUploading(true);
      try {
        const { customer } = await uploadOwnCustomerAvatar(file);
        setCustomerRecord(customer);
        const resolved = resolveAvatarUrl(customer.avatar_url) || null;
        setAvatar(resolved);
        // Persist the resolved URL into the shared cache and broadcast —
        // the header avatar and the map dropoff pin both subscribe.
        setStoredCustomerAvatarUrl(resolved);
      } catch (err) {
        setAvatarError(err instanceof Error ? err.message : 'Failed to upload avatar.');
        // Roll back the preview on failure so we don't lie to the user.
        setAvatar(resolveAvatarUrl(customerRecord?.avatar_url ?? null) || null);
      } finally {
        setAvatarUploading(false);
      }
      return;
    }
    if (url === null) {
      // Removal is destructive — park it behind the shared ConfirmDialog.
      // Uploads (the file branch above) stay immediate; only the null/removal
      // branch is gated. performAvatarRemove runs once the customer confirms.
      setPendingAction({ kind: 'remove-avatar' });
    }
  };

  /** Actually delete the avatar — invoked from the ConfirmDialog only. */
  const performAvatarRemove = async () => {
    if (!token) return;
    setAvatarError('');
    setAvatarUploading(true);
    try {
      const { customer } = await deleteOwnCustomerAvatar();
      setCustomerRecord(customer);
      setAvatar(null);
      setStoredCustomerAvatarUrl(null);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Failed to remove avatar.');
    } finally {
      setAvatarUploading(false);
    }
  };

  /** Save the delivery instructions modal. */
  const handleSaveInstructions = async () => {
    if (!token) return;
    setInstructionsSaving(true);
    setInstructionsError('');
    try {
      const { customer } = await updateOwnCustomerProfile({
        delivery_instructions: instructionsDraft.trim() || null,
      });
      if (customer) setCustomerRecord(customer);
      setActiveModal(null);
    } catch (err) {
      setInstructionsError(err instanceof Error ? err.message : 'Failed to save delivery instructions.');
    } finally {
      setInstructionsSaving(false);
    }
  };

  const closeModal = () => {
    setActiveModal(null);
    setPasswordError('');
    setPasswordMessage('');
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setDeleteError(null);
    setDeletePassword('');
    setDeleteConfirmation('');
    setDisableTwoFaPassword('');
    setDisableTwoFaError('');
  };

  const saveProfile = async (payload: { name?: string; email?: string; phone?: string }, successMessage: string) => {
    if (!token || !currentUser) return;
    setProfileLoading(true);
    setProfileError('');
    setProfileMessage('');
    try {
      const response = await updateProfile(token, payload, 'tenant');
      applyUserUpdate(response.user);
      setProfileMessage(successMessage);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Failed to update your profile.');
    } finally {
      setProfileLoading(false);
    }
  };

  const startInlineEdit = (field: Exclude<EditableField, null>) => {
    /* Capture the pristine value so Discard can restore it. We seed both the
     * working draft and the snapshot from the same source — the draft will
     * mutate as the user types; the snapshot stays frozen. */
    const baseline =
      field === 'name' ? (currentUser?.name || '')
      : field === 'email' ? (currentUser?.email || '')
      : (currentUser?.phone || '');
    if (field === 'name') setNameDraft(baseline);
    if (field === 'email') setEmailDraft(baseline);
    if (field === 'phone') setPhoneDraft(baseline);
    setEditSnapshot(baseline);
    setEditingField(field);
    setProfileMessage('');
    setProfileError('');
  };

  /* Discard rolls the in-progress draft back to the snapshot taken when
   * edit mode opened and exits edit mode without persisting anything. */
  const discardInlineEdit = (field: Exclude<EditableField, null>) => {
    if (field === 'name') setNameDraft(editSnapshot);
    else if (field === 'email') setEmailDraft(editSnapshot);
    else setPhoneDraft(editSnapshot);
    setEditingField(null);
    setProfileError('');
  };

  const saveInlineField = async (field: Exclude<EditableField, null>) => {
    if (field === 'name') { await saveProfile({ name: nameDraft.trim() }, 'Full name updated.'); setEditingField(null); }
    else if (field === 'email') { await saveProfile({ email: emailDraft.trim() }, 'Email address updated.'); setEditingField(null); }
    // Phone goes through the verify-or-fallback flow. It closes edit mode itself
    // (on success it opens the code modal; on a real error it keeps the field
    // open so the customer can correct the number).
    else await startPhoneChange(phoneDraft.trim());
  };

  const handleChangePassword = async () => {
    if (!token) return;
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setPasswordError('Fill in all password fields.');
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordError('Use at least 8 characters for the new password.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setPasswordLoading(true);
    setPasswordError('');
    try {
      await changePassword(token, passwordForm.currentPassword, passwordForm.newPassword, passwordForm.confirmPassword, 'tenant');
      setPasswordMessage('Password changed successfully.');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      scheduleClear(() => closeModal(), 1000);
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : 'Failed to change password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!token) return;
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
      await deleteAccount(token, deletePassword, deleteConfirmation, 'tenant');
      clearAuthSession();
      navigate('/customer/login', { replace: true });
    } catch (error) {
      setDeleteError(parseDeleteAccountError(error));
      setDeleteLoading(false);
    }
  };

  /** Open the 2FA setup wizard. We call `setupTwoFactor` immediately so
   *  the secret + recovery codes are ready by the time the user reaches
   *  step 2 (Scan / Manual entry). If the backend rejects (e.g. tenant
   *  route not exposed), we surface the error inline on the card. */
  const openTwoFaWizard = () => {
    if (!token || twoFaLoading) return;
    // When 2FA is already enabled, this path re-enrolls the authenticator:
    // setupTwoFactor rotates the secret, so the user's existing authenticator
    // entry stops working until they re-scan the new QR code. Warn explicitly
    // via the shared ConfirmDialog before proceeding so the action isn't
    // mistaken for a codes-only refresh.
    if (twoFaEnabled) {
      setPendingAction({ kind: 'reenroll-2fa' });
      return;
    }
    void startTwoFaSetup();
  };

  /** Kick off the setup call and open the wizard — reached directly when 2FA
   *  is off, or via the re-enroll ConfirmDialog when it's already on. */
  const startTwoFaSetup = async () => {
    if (!token || twoFaLoading) return;
    setTwoFaError('');
    setTwoFaMessage('');
    setTwoFaWizardError('');
    setTwoFaLoading(true);
    try {
      const setup = await setupTwoFactor(token, 'tenant');
      setTwoFaSetup(setup);
      setTwoFaCodeDigits(['', '', '', '', '', '']);
      setTwoFaWizardStep(1);
      setTwoFaSecretCopied(false);
      setTwoFaRecoveryCopied(false);
      setActiveModal('twoFactor');
    } catch (err) {
      // Surface the server error inline so the user understands why
      // nothing opened rather than leaving the CTA looking broken.
      setTwoFaError(err instanceof Error ? err.message : 'Failed to start two-factor setup.');
    } finally {
      setTwoFaLoading(false);
    }
  };

  /** Submit the 6-digit code to confirm enrollment and flip the user
   *  to the success step. */
  const confirmTwoFaCode = async () => {
    if (!token) return;
    const joined = twoFaCodeDigits.join('');
    if (joined.length < 6) {
      setTwoFaWizardError('Enter the full 6-digit code.');
      return;
    }
    setTwoFaWizardLoading(true);
    setTwoFaWizardError('');
    try {
      const result = await confirmTwoFactor(token, joined, 'tenant');
      setTwoFaEnabled(Boolean(result.two_factor_enabled));
      setTwoFaWizardStep(4);
    } catch (err) {
      setTwoFaWizardError(err instanceof Error ? err.message : 'Verification failed. Try again.');
    } finally {
      setTwoFaWizardLoading(false);
    }
  };

  /** Close the wizard and refresh the status so the card reflects the
   *  final state (in case the user bailed out partway). */
  const closeTwoFaWizard = () => {
    setActiveModal(null);
    setTwoFaSetup(null);
    setTwoFaWizardStep(1);
    setTwoFaCodeDigits(['', '', '', '', '', '']);
    setTwoFaWizardError('');
    if (token) {
      void fetchTwoFactorStatus(token, 'tenant')
        .then((status) => {
          if (!isMountedRef.current) return;
          setTwoFaEnabled(Boolean(status.two_factor_enabled));
          setTwoFaRecoveryRemaining(status.recovery_codes_remaining ?? null);
        })
        .catch(() => {
          // already-handled silently elsewhere
        });
    }
  };

  /** Confirm disabling 2FA with the user's current password. */
  const handleDisableTwoFa = async () => {
    if (!token) return;
    if (!disableTwoFaPassword) {
      setDisableTwoFaError('Enter your current password to disable 2FA.');
      return;
    }
    setDisableTwoFaLoading(true);
    setDisableTwoFaError('');
    try {
      const result = await disableTwoFactor(token, disableTwoFaPassword, 'tenant');
      setTwoFaEnabled(Boolean(result.two_factor_enabled));
      setTwoFaRecoveryRemaining(null);
      setTwoFaMessage('Two-factor authentication disabled.');
      scheduleClear(() => setTwoFaMessage(''), 2500);
      setActiveModal(null);
      setDisableTwoFaPassword('');
    } catch (err) {
      setDisableTwoFaError(err instanceof Error ? err.message : 'Failed to disable two-factor authentication.');
    } finally {
      setDisableTwoFaLoading(false);
    }
  };

  /** Update one digit in the verification-code grid and auto-advance
   *  focus. Matches the merchant-side input pattern. */
  const handleTwoFaCodeChange = (index: number, raw: string) => {
    let value = raw;
    if (value.length > 1) value = value.slice(-1);
    if (value && !/^\d$/.test(value)) return;
    setTwoFaCodeDigits((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
    setTwoFaWizardError('');
    if (value && index < 5) {
      twoFaCodeRefs.current[index + 1]?.focus();
    }
  };

  const handleTwoFaCodeKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !twoFaCodeDigits[index] && index > 0) {
      twoFaCodeRefs.current[index - 1]?.focus();
    }
  };

  /** Distribute a pasted code across all six inputs so users can paste the
   *  full 6-digit code from an authenticator app / password manager into any
   *  box instead of having only the last digit land. */
  const handleTwoFaCodePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const digits = (event.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!digits) return;
    event.preventDefault();
    setTwoFaCodeDigits((prev) => {
      const next = [...prev];
      for (let i = 0; i < 6; i += 1) next[i] = digits[i] ?? '';
      return next;
    });
    setTwoFaWizardError('');
    const focusIndex = Math.min(digits.length, 6) - 1;
    twoFaCodeRefs.current[focusIndex]?.focus();
  };

  /** Revoke a single session and prune it from local state without a
   *  full refetch — keeps the list snappy. */
  const handleRevokeSession = async (id: number) => {
    if (!token) return;
    setSessionsRevoking(id);
    setSessionsError('');
    try {
      await revokeSession(token, id, 'tenant');
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : 'Failed to revoke session.');
    } finally {
      setSessionsRevoking(null);
    }
  };

  /** "Sign out all other devices" — backend wipes every token except
   *  the current one; we refetch to pick up the canonical state. */
  const handleRevokeAllSessions = async () => {
    if (!token) return;
    setSessionsRevoking('all');
    setSessionsError('');
    try {
      await revokeAllSessions(token, 'tenant');
      await loadSessions();
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : 'Failed to revoke sessions.');
    } finally {
      setSessionsRevoking(null);
    }
  };

  /* ── Confirmation copy + dispatch ──────────────────────────────────
   * Derived from whichever action is pending. Sign-out and photo removal
   * use the danger variant; re-enrolling 2FA is a forward action, so it
   * uses primary. */
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    switch (pendingAction.kind) {
      case 'revoke-session':
        return {
          title: 'Revoke this session?',
          message: 'The device is signed out immediately and will need to sign in again.',
          confirmLabel: 'Revoke session',
          variant: 'danger' as const,
        };
      case 'revoke-all-sessions':
        return {
          title: 'Sign out all other devices?',
          message: 'Every session except this one is signed out immediately. Other devices will need to sign in again.',
          confirmLabel: 'Sign out other devices',
          variant: 'danger' as const,
        };
      case 'remove-avatar':
        return {
          title: 'Remove profile photo?',
          message: 'Your photo is removed from your account and everywhere it appears in the app.',
          confirmLabel: 'Remove photo',
          variant: 'danger' as const,
        };
      case 'reenroll-2fa':
        return {
          title: 'Re-enroll two-factor authentication?',
          message: "This creates a new secret, so your current authenticator entry stops working. You'll need to re-scan the QR code in your authenticator app.",
          confirmLabel: 'Re-enroll',
          variant: 'primary' as const,
        };
    }
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'revoke-session':
        void handleRevokeSession(action.id);
        break;
      case 'revoke-all-sessions':
        void handleRevokeAllSessions();
        break;
      case 'remove-avatar':
        void performAvatarRemove();
        break;
      case 'reenroll-2fa':
        void startTwoFaSetup();
        break;
    }
  };

  const enabledPreferenceCount = Object.values(preferences).filter(Boolean).length;
  const otherSessionsCount = sessions.filter((s) => !s.is_current).length;

  if (!currentUser) {
    return (
      <section className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Session not found</h2>
        <p className="mt-2 text-sm text-slate-500">Please sign in again to manage your account.</p>
      </section>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* Settings sidebar — a compact identity summary plus a vertical
            section nav (Profile / Security / Notifications / Danger zone),
            replacing the inline pill bar. It scales as sections grow, reads
            clearly with per-item descriptions, sticks while the content
            scrolls on large screens, and stacks above the content on mobile. */}
        <aside className="space-y-3 lg:col-span-4 xl:col-span-3 lg:sticky lg:top-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              {avatar ? (
                <img src={avatar} alt="Your profile photo" className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-gray-100 dark:ring-slate-800" />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-[#2548AB] to-[#4b7cf3] text-lg font-bold text-white">
                  {(currentUser?.name || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">{currentUser?.name || 'Your account'}</p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{currentUser?.email || ''}</p>
              </div>
            </div>
          </div>

          <nav className="rounded-2xl border border-gray-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900" aria-label="Account settings sections">
            {PROFILE_TABS.map((tab) => {
              const active = activeTab === tab.id;
              const isDanger = tab.id === 'danger';
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/30 ${
                    active
                      ? 'bg-[#2548AB]/10 text-[#2548AB] dark:bg-[#2548AB]/20'
                      : isDanger
                        ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10'
                        : 'text-slate-600 hover:bg-gray-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className={`shrink-0 ${active ? 'text-[#2548AB]' : isDanger ? 'text-red-500' : 'text-gray-400'}`}>{tab.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-[12px] font-semibold leading-tight">{tab.label}</span>
                    <span className={`mt-0.5 block text-[11px] leading-tight ${active ? 'text-[#2548AB]/70' : 'text-slate-400 dark:text-slate-500'}`}>
                      {NAV_DESCRIPTIONS[tab.id]}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active section */}
        <div className="space-y-3 lg:col-span-8 xl:col-span-9">

        {/* Profile tab — identity card + a read-only Account
            snapshot. The Quick stats row + Quick actions card the
            earlier iteration added were removed at the customer's
            request — the Account snapshot stays since it surfaces
            metadata the customer can't see anywhere else. */}
        {activeTab === 'profile' && (
          <>
            <ProfileHeaderSection
              currentUser={currentUser}
              tenant={tenant}
              avatar={avatar}
              customerRecord={customerRecord}
              enabledPreferenceCount={enabledPreferenceCount}
              profileMessage={profileMessage}
              profileError={profileError}
              avatarError={avatarError}
              avatarUploading={avatarUploading}
              editingField={editingField}
              nameDraft={nameDraft}
              emailDraft={emailDraft}
              phoneDraft={phoneDraft}
              editSnapshot={editSnapshot}
              onAvatarChange={handleAvatarChange}
              onNameDraftChange={setNameDraft}
              onEmailDraftChange={setEmailDraft}
              onPhoneDraftChange={setPhoneDraft}
              onStartInlineEdit={startInlineEdit}
              onDiscardInlineEdit={discardInlineEdit}
              onSaveInlineField={(field) => void saveInlineField(field)}
            />

            <section className="rounded-2xl border border-white/70 bg-white p-5 shadow-[0_20px_60px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-black tracking-tight text-slate-900 dark:text-slate-100">Account snapshot</h3>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">Read-only metadata for your customer record.</p>
              {/* Customer type + Workspace were removed because they
                  already appear in the ProfileHeaderSection above
                  (vip pill + "Workspace: …" badge). Rendered as metric
                  tiles (label-over-value) so the values sit beside their
                  labels instead of floating across a sparse two-column row. */}
              <dl className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-gray-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <dt className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" /></svg>
                    <span className="text-[10px] font-bold uppercase tracking-wider">Customer ID</span>
                  </dt>
                  <dd className="mt-1.5 font-mono text-[15px] font-black text-slate-900 dark:text-slate-100">#{customerRecord?.id ?? '-'}</dd>
                </div>
                <div className="rounded-xl border border-gray-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <dt className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    <span className="text-[10px] font-bold uppercase tracking-wider">Account status</span>
                  </dt>
                  <dd className="mt-1.5">
                    {customerRecord ? (
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                        customerRecord.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                      }`}>
                        {customerRecord.status}
                      </span>
                    ) : <span className="text-[13px] font-bold text-slate-400">-</span>}
                  </dd>
                </div>
                <div className="rounded-xl border border-gray-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <dt className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                    <span className="text-[10px] font-bold uppercase tracking-wider">Registered by</span>
                  </dt>
                  <dd className="mt-1.5 text-[15px] font-bold capitalize text-slate-900 dark:text-slate-100">{customerRecord?.registered_by?.replace(/_/g, ' ') || '-'}</dd>
                </div>
                <div className="rounded-xl border border-gray-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <dt className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.783-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
                    <span className="text-[10px] font-bold uppercase tracking-wider">Your rating</span>
                  </dt>
                  {/* Same reputation aggregate the merchant sees on their
                      customer page (drivers + merchant rate a customer after
                      deliveries) — the record already carries it, it was just
                      never rendered here. */}
                  <dd className="mt-1.5 text-[15px] font-black text-slate-900 dark:text-slate-100">
                    {customerRecord ? (
                      customerRecord.rating_count > 0 ? (
                        <>
                          {customerRecord.rating.toFixed(1)}
                          <span className="ml-1 text-[11px] font-bold text-slate-400 dark:text-slate-500">({customerRecord.rating_count} {customerRecord.rating_count === 1 ? 'rating' : 'ratings'})</span>
                        </>
                      ) : <span className="text-[13px] font-bold text-slate-400">No ratings yet</span>
                    ) : <span className="text-[13px] font-bold text-slate-400">-</span>}
                  </dd>
                </div>
                <div className="rounded-xl border border-gray-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <dt className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" /></svg>
                    <span className="text-[10px] font-bold uppercase tracking-wider">Marketing opt-in</span>
                  </dt>
                  <dd className="mt-1.5">
                    {customerRecord ? (
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        customerRecord.marketing_opt_in
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}>
                        {customerRecord.marketing_opt_in ? 'Yes' : 'No'}
                      </span>
                    ) : <span className="text-[13px] font-bold text-slate-400">-</span>}
                  </dd>
                </div>
              </dl>
            </section>
          </>
        )}

        {/* Security tab — change password card + two-factor card +
            active sessions. Everything that affects sign-in lives
            here so the user doesn't have to hunt across the page. */}
        {activeTab === 'security' && (
          <>
            <AccountActionsSection
              cards={['password']}
              customerRecord={customerRecord}
              enabledPreferenceCount={enabledPreferenceCount}
              preferenceMessage={preferenceMessage}
              onOpenPassword={() => setActiveModal('password')}
              onOpenNotifications={() => {}}
              onOpenInstructions={() => {
                setInstructionsDraft(customerRecord?.delivery_instructions ?? '');
                setInstructionsError('');
                setActiveModal('instructions');
              }}
              onOpenDelete={() => setActiveModal('delete')}
            />
            <TwoFactorSection
              twoFaEnabled={twoFaEnabled}
              twoFaLoading={twoFaLoading}
              twoFaError={twoFaError}
              twoFaMessage={twoFaMessage}
              twoFaRecoveryRemaining={twoFaRecoveryRemaining}
              onOpenWizard={() => void openTwoFaWizard()}
              onRequestDisable={() => {
                setDisableTwoFaPassword('');
                setDisableTwoFaError('');
                setActiveModal('disableTwoFactor');
              }}
            />
            <SessionsSection
              sessions={sessions}
              sessionsLoading={sessionsLoading}
              sessionsError={sessionsError}
              sessionsRevoking={sessionsRevoking}
              otherSessionsCount={otherSessionsCount}
              onRevokeSession={(id) => setPendingAction({ kind: 'revoke-session', id })}
              onRevokeAllSessions={() => setPendingAction({ kind: 'revoke-all-sessions' })}
            />
          </>
        )}

        {/* Notification tab — the channel toggles render inline here
            instead of behind a modal. Toggles mutate local state
            optimistically; Save persists through the customer-self API
            (see persistPreferences). */}
        {activeTab === 'notification' && (
          <NotificationPreferencesSection
            preferences={preferences}
            setPreferences={setPreferences}
            enabledPreferenceCount={enabledPreferenceCount}
            prefsLoading={prefsLoading}
            prefsSaving={prefsSaving}
            prefsError={prefsError}
            preferenceMessage={preferenceMessage}
            onSave={() => persistPreferences(preferences)}
          />
        )}

        {/* Danger zone tab — isolated so the destructive Delete
            account card isn't sitting next to harmless toggles. */}
        {activeTab === 'danger' && (
          <AccountActionsSection
            cards={['delete']}
            customerRecord={customerRecord}
            enabledPreferenceCount={enabledPreferenceCount}
            preferenceMessage={preferenceMessage}
            onOpenPassword={() => setActiveModal('password')}
            onOpenNotifications={() => {}}
            onOpenInstructions={() => {
              setInstructionsDraft(customerRecord?.delivery_instructions ?? '');
              setInstructionsError('');
              setActiveModal('instructions');
            }}
            onOpenDelete={() => setActiveModal('delete')}
          />
        )}
        </div>
      </div>

      {activeModal === 'password' && (
        <ChangePasswordDialog
          passwordForm={passwordForm}
          setPasswordForm={setPasswordForm}
          passwordError={passwordError}
          passwordMessage={passwordMessage}
          passwordLoading={passwordLoading}
          onClose={closeModal}
          onSubmit={() => void handleChangePassword()}
        />
      )}

      {activeModal === 'instructions' && (
        <DeliveryInstructionsDialog
          instructionsDraft={instructionsDraft}
          setInstructionsDraft={setInstructionsDraft}
          instructionsError={instructionsError}
          instructionsSaving={instructionsSaving}
          onClose={closeModal}
          onSave={() => void handleSaveInstructions()}
        />
      )}

      {activeModal === 'delete' && (
        <DeleteAccountDialog
          deletePassword={deletePassword}
          setDeletePassword={setDeletePassword}
          deleteConfirmation={deleteConfirmation}
          setDeleteConfirmation={setDeleteConfirmation}
          deleteError={deleteError}
          deleteLoading={deleteLoading}
          onClose={closeModal}
          onConfirm={() => void handleDeleteAccount()}
        />
      )}

      {activeModal === 'twoFactor' && twoFaSetup && (
        <TwoFactorSetupDialog
          twoFaSetup={twoFaSetup}
          twoFaWizardStep={twoFaWizardStep}
          setTwoFaWizardStep={setTwoFaWizardStep}
          twoFaCodeDigits={twoFaCodeDigits}
          setTwoFaCodeDigits={setTwoFaCodeDigits}
          setTwoFaWizardError={setTwoFaWizardError}
          twoFaWizardError={twoFaWizardError}
          twoFaWizardLoading={twoFaWizardLoading}
          twoFaSecretCopied={twoFaSecretCopied}
          setTwoFaSecretCopied={setTwoFaSecretCopied}
          twoFaRecoveryCopied={twoFaRecoveryCopied}
          setTwoFaRecoveryCopied={setTwoFaRecoveryCopied}
          twoFaCodeRefs={twoFaCodeRefs}
          onClose={closeTwoFaWizard}
          onConfirm={() => void confirmTwoFaCode()}
          onCodeDigitChange={handleTwoFaCodeChange}
          onCodeKeyDown={handleTwoFaCodeKeyDown}
          onCodePaste={handleTwoFaCodePaste}
        />
      )}

      {activeModal === 'disableTwoFactor' && (
        <DisableTwoFactorDialog
          disableTwoFaPassword={disableTwoFaPassword}
          setDisableTwoFaPassword={setDisableTwoFaPassword}
          disableTwoFaError={disableTwoFaError}
          disableTwoFaLoading={disableTwoFaLoading}
          onClose={closeModal}
          onConfirm={() => void handleDisableTwoFa()}
        />
      )}

      {/* Phone-change verification (issue #1). Rendered at the view root — NOT
          inside the profile header card — so the fixed overlay isn't trapped by
          that card's backdrop-blur containing block. */}
      <VerifyCodeModal
        show={phoneVerifyOpen}
        title="Verify your new phone"
        description={<>Enter the 6-digit code we sent to <span className="font-semibold text-gray-600">{pendingPhone}</span>.</>}
        onVerify={async (code) => {
          if (!token) throw new Error('Not authenticated. Please log in again.');
          const { user } = await verifyPhoneChange(token, pendingPhone, code, 'tenant');
          applyUserUpdate(user);
          setProfileMessage('Phone number verified and updated.');
        }}
        onResend={async () => { if (token) await sendPhoneChangeCode(token, pendingPhone, 'tenant'); }}
        onSuccess={() => setPhoneVerifyOpen(false)}
        onClose={() => setPhoneVerifyOpen(false)}
        resendCooldown={30}
      />

      {/* Shared confirmation for session revokes, photo removal, and the
          2FA re-enroll warning (replaces the old window.confirm). */}
      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        confirmLabel={pendingCopy?.confirmLabel}
        variant={pendingCopy?.variant}
        onConfirm={runPendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </>
  );
};

export default CustomerProfileView;
