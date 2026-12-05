import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getAuthSession, changePassword, updateProfile, fetchSessions, fetchTwoFactorStatus, syncStoredAuthUser, uploadOwnAvatar, deleteOwnAvatar, AuthSession, AuthUser, SessionInfo, TwoFactorStatus } from '../../../services/auth';
import { detectDomain } from '../../../services/tenant';
import { useDarkMode } from '../../../utils/dashboardDarkMode';
import { ProfileCard } from './components/ProfileCard';
import { PreferencesSection } from './components/PreferencesSection';
import { PersonalInfoSection } from './components/PersonalInfoSection';
import { ContactInfoSection } from './components/ContactInfoSection';
import { SecuritySection } from './components/SecuritySection';
import { SessionsSection } from './components/SessionsSection';
import { DangerZone } from './components/DangerZone';
import { DeleteAccountModal } from './dialogs/DeleteAccountModal';
import { TwoFactorSetupModal } from './dialogs/TwoFactorSetupModal';
import { Disable2faModal } from './dialogs/Disable2faModal';
import { ImageCropModal, dataUrlToFile } from '../../../components/common/ImageCropModal';
import ConfirmDialog from '../../../components/common/ConfirmDialog';

const ProfileView: React.FC = () => {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const [session, setSession] = useState<AuthSession | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile image
  const [profileImage, setProfileImage] = useState<string | null>(null);
  // Source dataURL for the crop modal — set when the user picks a file,
  // cleared on cancel/apply so the modal re-opens fresh next time.
  const [cropSource, setCropSource] = useState<string | null>(null);

  // Personal information. Email/phone are read straight off the session by
  // ContactInfoSection (they only change through its verified flows); `phone`
  // is still mirrored here because Preferences gates SMS opt-in on it.
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  // Security
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFaMethod, setTwoFaMethod] = useState<'authenticator' | 'sms' | 'email'>('authenticator');
  // Full server status (confirmed-at, recovery codes remaining) — the profile
  // is the canonical 2FA surface, so it shows the same detail the old
  // Settings → Security tab did.
  const [twoFaStatus, setTwoFaStatus] = useState<TwoFactorStatus | null>(null);

  const loadTwoFaStatus = () => {
    const authSession = getAuthSession();
    if (!authSession) return;
    const context = detectDomain().isTenantDomain ? 'tenant' : 'platform';
    fetchTwoFactorStatus(authSession.token, context)
      .then((s) => { setTwoFaStatus(s); setTwoFactorEnabled(s.two_factor_enabled); })
      .catch(() => { /* non-fatal — leave the toggle as-is */ });
  };

  // 2FA modals
  const [show2faModal, setShow2faModal] = useState(false);
  const [showDisable2fa, setShowDisable2fa] = useState(false);

  // Preferences
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsNotifications, setSmsNotifications] = useState(false);
  // Mirror the merchant module's scoped dark-mode preference while on this page
  // (applied + kept in sync via the shared hook; this page has no toggle UI).
  const darkModeUserId = useMemo(() => getAuthSession()?.user?.id ?? null, []);
  useDarkMode({ module: 'merchant', userId: darkModeUserId });

  // Sessions
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState('');

  // Account deletion
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Feedback
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Pending mutation awaiting the user's confirmation. Avatar removal and the
  // notification toggles route through the shared ConfirmDialog before firing
  // so a stray click never changes account state.
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'removePhoto' }
    | { kind: 'notification'; channel: 'email' | 'sms'; next: boolean }
    | null
  >(null);

  const loadSessions = async () => {
    const authSession = getAuthSession();
    if (!authSession) {
      // No authenticated session — render the genuine empty state ("No active
      // sessions found.") rather than fabricated demo sessions. The dashboard
      // is auth-gated, so this is a defensive fallback.
      setSessions([]);
      return;
    }
    setSessionsLoading(true);
    setSessionsError('');
    try {
      const domain = detectDomain();
      const context = domain.isTenantDomain ? 'tenant' : 'platform';
      // Show the account's real sessions — never substitute fabricated demo
      // sessions for an authenticated user. An empty list renders the genuine
      // "No active sessions found." state in SessionsSection.
      const data = await fetchSessions(authSession.token, context);
      setSessions(data);
    } catch (err) {
      // Surface the failure instead of masking it with fake security info.
      setSessions([]);
      setSessionsError(err instanceof Error ? err.message : 'Failed to load sessions.');
    } finally {
      setSessionsLoading(false);
    }
  };

  useEffect(() => {
    const authSession = getAuthSession();
    if (authSession) {
      setSession(authSession);
      setFullName(authSession.user.name || '');
      setPhone(authSession.user.phone || '');
      setProfileImage(authSession.user.photo || null);
      // Seed the notification toggles from the account's saved preferences so
      // they reflect persisted state across reloads (default email on, sms off
      // when the account has no preferences yet).
      const prefs = authSession.user.notification_preferences;
      setEmailNotifications(prefs?.email ?? true);
      setSmsNotifications(prefs?.sms ?? false);
    }
    // No `else` branch: without an authenticated session the profile fields
    // stay empty rather than showing a fabricated demo user.
    loadSessions();
    // Seed the 2FA state from the server so it reflects real enrolled state
    // (the toggle used to start from local state only, so it never matched the
    // account's actual 2FA status across reloads).
    loadTwoFaStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProfile = async () => {
    setProfileError('');
    const authSession = getAuthSession();
    if (!authSession) {
      setProfileError('Not authenticated. Please log in again.');
      return;
    }
    setProfileLoading(true);
    try {
      const domain = detectDomain();
      const context = domain.isTenantDomain ? 'tenant' : 'platform';
      // Name only. Email/phone are NOT sent here — they change exclusively
      // through the verified flows in ContactInfoSection, so a plain profile
      // save can never resend (and re-trigger verification on) a contact field.
      const result = await updateProfile(authSession.token, { name: fullName }, context);
      // Preserve the locally-managed photo across the server round-trip (the
      // backend user response doesn't carry it yet) and broadcast the update
      // so the dashboard header avatar + name refresh immediately.
      const mergedUser = { ...result.user, photo: profileImage ?? result.user.photo ?? null };
      syncStoredAuthUser(mergedUser);
      setSession({ ...authSession, user: mergedUser });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3000);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setProfileLoading(false);
    }
  };

  // Persist a notification toggle change. Updates local state optimistically so
  // the switch responds instantly, then writes both channels through
  // updateProfile; on failure we revert the changed channel and surface an error.
  const handleNotificationChange = async (channel: 'email' | 'sms', next: boolean) => {
    const prevEmail = emailNotifications;
    const prevSms = smsNotifications;
    const nextEmail = channel === 'email' ? next : emailNotifications;
    const nextSms = channel === 'sms' ? next : smsNotifications;
    if (channel === 'email') setEmailNotifications(next);
    else setSmsNotifications(next);
    const authSession = getAuthSession();
    if (!authSession) {
      setEmailNotifications(prevEmail);
      setSmsNotifications(prevSms);
      setProfileError('Not authenticated. Please log in again.');
      return;
    }
    setProfileError('');
    try {
      const domain = detectDomain();
      const context = domain.isTenantDomain ? 'tenant' : 'platform';
      const result = await updateProfile(
        authSession.token,
        { notification_preferences: { email: nextEmail, sms: nextSms } },
        context,
      );
      // Preserve the locally-managed photo across the round-trip and broadcast
      // so the stored user keeps the saved preferences across reloads.
      const mergedUser = { ...result.user, photo: profileImage ?? result.user.photo ?? null };
      syncStoredAuthUser(mergedUser);
      setSession({ ...authSession, user: mergedUser });
    } catch (err) {
      setEmailNotifications(prevEmail);
      setSmsNotifications(prevSms);
      setProfileError(err instanceof Error ? err.message : 'Failed to update preferences.');
    }
  };

  // Called by ContactInfoSection after a verified email/phone change lands.
  // Syncs the new value into the session (header, profile card) + the local
  // email/phone mirrors (Preferences reads `phone` to gate SMS opt-in).
  const handleContactUpdated = (user: AuthUser) => {
    const authSession = getAuthSession();
    const mergedUser = { ...user, photo: profileImage ?? user.photo ?? null };
    syncStoredAuthUser(mergedUser);
    setSession((prev) => {
      const base = prev ?? authSession;
      return base ? { ...base, user: mergedUser } : prev;
    });
    setPhone(mergedUser.phone || '');
  };

  const handleUpdatePassword = async () => {
    setPasswordError('');
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Please fill in all password fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      return;
    }
    const authSession = getAuthSession();
    if (!authSession) {
      setPasswordError('Not authenticated. Please log in again.');
      return;
    }
    setPasswordLoading(true);
    try {
      const domain = detectDomain();
      const context = domain.isTenantDomain ? 'tenant' : 'platform';
      await changePassword(authSession.token, currentPassword, newPassword, confirmPassword, context);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordUpdated(true);
      setTimeout(() => setPasswordUpdated(false), 3000);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      // Hand the picked image to the crop modal — the merchant frames it
      // before we persist anything. The actual avatar update happens in
      // handleCropConfirm once they hit Apply.
      setCropSource(reader.result as string);
    };
    reader.readAsDataURL(file);
    // Reset the input so picking the same file twice still triggers onChange.
    e.target.value = '';
  };

  const handleCropConfirm = async (croppedDataUrl: string) => {
    setCropSource(null);
    const authSession = getAuthSession();
    if (!authSession) {
      setProfileError('Not authenticated. Please log in again.');
      return;
    }
    const previous = profileImage;
    // Optimistic preview so the merchant sees the new photo immediately, then
    // persist it server-side — that's what makes it survive logout/login. On
    // failure we revert so the UI never claims a photo was saved when it wasn't.
    setProfileImage(croppedDataUrl);
    setAvatarUploading(true);
    setProfileError('');
    try {
      const file = dataUrlToFile(croppedDataUrl, 'avatar.jpg');
      const domain = detectDomain();
      const context = domain.isTenantDomain ? 'tenant' : 'platform';
      const { user } = await uploadOwnAvatar(authSession.token, file, context);
      // Swap the local preview for the server URL and broadcast so the dashboard
      // header avatar updates everywhere.
      setProfileImage(user.photo ?? null);
      syncStoredAuthUser(user);
      setSession({ ...authSession, user });
    } catch (err) {
      setProfileImage(previous);
      setProfileError(err instanceof Error ? err.message : 'Failed to save photo. Please try again.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleCropCancel = () => setCropSource(null);

  const handleRemoveImage = async () => {
    const authSession = getAuthSession();
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!authSession) {
      setProfileImage(null);
      return;
    }
    const previous = profileImage;
    setProfileImage(null);
    setAvatarUploading(true);
    setProfileError('');
    try {
      const domain = detectDomain();
      const context = domain.isTenantDomain ? 'tenant' : 'platform';
      const { user } = await deleteOwnAvatar(authSession.token, context);
      syncStoredAuthUser(user);
      setSession({ ...authSession, user });
    } catch (err) {
      // Revert so a failed removal doesn't look like it worked.
      setProfileImage(previous);
      setProfileError(err instanceof Error ? err.message : 'Failed to remove photo. Please try again.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handle2faToggle = (val: boolean) => {
    if (val) {
      setShow2faModal(true);
    } else {
      setShowDisable2fa(true);
    }
  };

  // Copy for the shared ConfirmDialog, derived from whichever action is
  // pending. Turning a channel on uses the primary variant; removing the
  // photo or turning a channel off uses the danger variant.
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    switch (pendingAction.kind) {
      case 'removePhoto':
        return {
          title: 'Remove profile photo?',
          message: 'Your photo disappears from your profile and the dashboard header immediately.',
          confirmLabel: 'Remove photo',
          variant: 'danger' as const,
        };
      case 'notification': {
        const channelLabel = pendingAction.channel === 'email' ? 'email' : 'SMS';
        return pendingAction.next
          ? {
              title: `Turn on ${channelLabel} notifications?`,
              message: `You will start receiving order and account updates by ${channelLabel}.`,
              confirmLabel: 'Turn on',
              variant: 'primary' as const,
            }
          : {
              title: `Turn off ${channelLabel} notifications?`,
              message: `You will stop receiving order and account updates by ${channelLabel}.`,
              confirmLabel: 'Turn off',
              variant: 'danger' as const,
            };
      }
    }
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'removePhoto':
        void handleRemoveImage();
        break;
      case 'notification':
        void handleNotificationChange(action.channel, action.next);
        break;
    }
  };

  // In-page section navigation for the sticky rail. Each entry maps to a
  // `<section id>` in the main column; the rail highlights whichever section is
  // currently in view (scroll-spy) and jumps to it on click.
  const sections = useMemo<Array<{ id: string; group: string; label: string; icon: string; to?: string }>>(
    () => [
      { id: 'personal', group: 'Account', label: 'Personal info', icon: 'M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.25a7.5 7.5 0 0115 0' },
      { id: 'contact', group: 'Account', label: 'Contact details', icon: 'M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75' },
      { id: 'security', group: 'Account', label: 'Security', icon: 'M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z' },
      { id: 'preferences', group: 'Account', label: 'Preferences', icon: 'M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0' },
      { id: 'sessions', group: 'Activity', label: 'Active sessions', icon: 'M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25' },
      // Activity log lives on its own page now (kept off the profile stack so it
      // doesn't overload it); this rail item navigates instead of scroll-spying.
      { id: 'activity', group: 'Activity', label: 'Activity log', to: '/dashboard/profile/activity', icon: 'M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z' },
      { id: 'danger', group: 'Caution', label: 'Delete account', icon: 'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z' },
    ],
    [],
  );
  const [activeSection, setActiveSection] = useState('personal');

  // Scroll-spy: highlight the section nearest the top of the viewport. The
  // rootMargin biases detection toward the upper third so a section is marked
  // active as it scrolls up into reading position rather than only when centred.
  useEffect(() => {
    const els = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);
    if (els.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: [0, 0.25, 0.5, 1] },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    setActiveSection(id);
  };

  // A link that names a section (`/dashboard/profile#security`, from the setup
  // guide's two-factor step) opens on it. Runs once per navigation, after the
  // sections have been laid out.
  useEffect(() => {
    const id = routeLocation.hash.replace(/^#/, '');
    if (!id) return;
    const timer = window.setTimeout(() => scrollToSection(id), 200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeLocation.key, routeLocation.hash]);

  return (
    <div className="space-y-5 p-5">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-bold text-gray-900">Profile settings</h1>
          <p className="text-[12px] text-gray-500 mt-0.5">Manage your account settings and preferences</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Account active
        </span>
      </div>

      {/* Sticky identity rail + single settings stack. `items-start` lets the
          rail stick instead of stretching to the column's full height. */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left rail */}
        <aside className="space-y-4 lg:col-span-4 xl:col-span-3 lg:sticky lg:top-4">
          <ProfileCard
            session={session}
            profileImage={profileImage}
            fileInputRef={fileInputRef}
            onImageChange={handleImageChange}
            onRemoveImage={() => setPendingAction({ kind: 'removePhoto' })}
            uploading={avatarUploading}
          />
          <nav className="hidden rounded-2xl border border-gray-200 bg-white p-2 shadow-sm lg:block" aria-label="Profile sections">
            {sections.map((s, i) => {
              const active = activeSection === s.id;
              // Render a subtle group header the first time a new group appears.
              // The scrollspy + scrollToSection still key off s.id, so grouping
              // is purely visual and doesn't change navigation behaviour.
              const showGroupHeader = i === 0 || sections[i - 1].group !== s.group;
              return (
                <React.Fragment key={s.id}>
                  {showGroupHeader && (
                    <p className={`px-3 text-[10px] font-semibold uppercase tracking-wider text-gray-400 ${i === 0 ? 'pt-1 pb-1.5' : 'pt-3 pb-1.5'}`}>
                      {s.group}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => (s.to ? navigate(s.to) : scrollToSection(s.id))}
                    aria-current={active ? 'true' : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/30 ${
                      // `hover:bg-gray-100` (not gray-50): in dark mode the shell
                      // remaps bg-gray-50 to the same slate as the card, so a
                      // gray-50 hover was invisible. gray-100 → slate-700, which
                      // reads as a real hover on both themes. The active item
                      // gets an inset accent ring so the selection stays legible
                      // against the low-contrast dark card tint.
                      active ? 'bg-[#2548AB]/10 text-[#2548AB] ring-1 ring-inset ring-[#2548AB]/30' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    } ${s.id === 'danger' && !active ? 'text-red-600 hover:bg-red-50 hover:text-red-700' : ''}`}
                  >
                    <svg className={`h-4 w-4 shrink-0 ${active ? 'text-[#2548AB]' : s.id === 'danger' ? 'text-red-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d={s.icon} />
                    </svg>
                    <span className="flex-1">{s.label}</span>
                    {/* External-page items show a chevron so the rail reads as a
                        link rather than an in-page jump. */}
                    {s.to && (
                      <svg className="h-3.5 w-3.5 shrink-0 text-gray-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                      </svg>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>
        </aside>

        {/* Main settings stack. `scroll-mt-*` keeps the section heading clear of
            the sticky dashboard top bar when jumped to from the rail. */}
        <div className="space-y-5 lg:col-span-8 xl:col-span-9">
          <section id="personal" className="scroll-mt-20">
            <PersonalInfoSection
              fullName={fullName} setFullName={setFullName}
              profileLoading={profileLoading}
              profileSaved={profileSaved}
              profileError={profileError}
              onSave={handleSaveProfile}
            />
          </section>

          <section id="contact" className="scroll-mt-20">
            <ContactInfoSection
              email={session?.user?.email ?? ''}
              phone={session?.user?.phone ?? ''}
              emailVerified={Boolean(session?.user?.email_verified_at)}
              phoneVerified={Boolean(session?.user?.phone_verified_at)}
              token={session?.token ?? null}
              context={detectDomain().isTenantDomain ? 'tenant' : 'platform'}
              onContactUpdated={handleContactUpdated}
            />
          </section>

          <section id="security" className="scroll-mt-20">
            <SecuritySection
              currentPassword={currentPassword} setCurrentPassword={setCurrentPassword}
              newPassword={newPassword} setNewPassword={setNewPassword}
              confirmPassword={confirmPassword} setConfirmPassword={setConfirmPassword}
              passwordLoading={passwordLoading}
              passwordUpdated={passwordUpdated}
              passwordError={passwordError}
              twoFactorEnabled={twoFactorEnabled}
              twoFaMethod={twoFaMethod}
              twoFaStatus={twoFaStatus}
              onUpdatePassword={handleUpdatePassword}
              onToggle2fa={handle2faToggle}
            />
          </section>

          <section id="preferences" className="scroll-mt-20">
            <PreferencesSection
              emailNotifications={emailNotifications}
              smsNotifications={smsNotifications}
              phone={phone}
              onEmailChange={(v) => setPendingAction({ kind: 'notification', channel: 'email', next: v })}
              onSmsChange={(v) => setPendingAction({ kind: 'notification', channel: 'sms', next: v })}
            />
          </section>

          <section id="sessions" className="scroll-mt-20">
            <SessionsSection
              sessions={sessions}
              sessionsLoading={sessionsLoading}
              sessionsError={sessionsError}
              setSessions={setSessions}
              setSessionsError={setSessionsError}
              loadSessions={loadSessions}
            />
          </section>

          <section id="danger" className="scroll-mt-20">
            <DangerZone onDeleteClick={() => { setShowDeleteModal(true); setDeletePassword(''); setDeleteConfirmation(''); setDeleteError(''); }} />
          </section>
        </div>
      </div>


      <DeleteAccountModal
        show={showDeleteModal}
        deletePassword={deletePassword}
        setDeletePassword={setDeletePassword}
        deleteConfirmation={deleteConfirmation}
        setDeleteConfirmation={setDeleteConfirmation}
        deleteLoading={deleteLoading}
        setDeleteLoading={setDeleteLoading}
        deleteError={deleteError}
        setDeleteError={setDeleteError}
        onClose={() => setShowDeleteModal(false)}
      />

      <TwoFactorSetupModal
        show={show2faModal}
        token={session?.token ?? null}
        context={detectDomain().isTenantDomain ? 'tenant' : 'platform'}
        onClose={() => setShow2faModal(false)}
        onComplete={() => { setTwoFactorEnabled(true); setTwoFaMethod('authenticator'); setShow2faModal(false); loadTwoFaStatus(); }}
      />

      <Disable2faModal
        show={showDisable2fa}
        token={session?.token ?? null}
        context={detectDomain().isTenantDomain ? 'tenant' : 'platform'}
        onClose={() => setShowDisable2fa(false)}
        onDisable={() => { setTwoFactorEnabled(false); setShowDisable2fa(false); loadTwoFaStatus(); }}
      />

      <ImageCropModal
        show={cropSource !== null}
        imageSrc={cropSource}
        onCancel={handleCropCancel}
        onConfirm={handleCropConfirm}
      />

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        confirmLabel={pendingCopy?.confirmLabel}
        variant={pendingCopy?.variant}
        onConfirm={runPendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};

export default ProfileView;
