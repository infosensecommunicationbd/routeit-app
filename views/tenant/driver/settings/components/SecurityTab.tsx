import React, { useState } from 'react';
import type { SessionInfo, TwoFactorStatus } from '../../../../../services/auth';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { INPUT_CLASS, LABEL_CLASS, DIRTY_RING_CLASS } from '../constants';
import type { SecurityState } from '../types';
import { formatSessionWhen } from '../helpers';
import EditingBadge from './EditingBadge';
import UnsavedReminder from './UnsavedReminder';
import ErrorBanner from './ErrorBanner';
import ToggleSwitch from '../../../../../components/common/ToggleSwitch';
import { formatMerchantDate } from '../../../../../utils/date';

interface Props {
  security: SecurityState;
  setSecurity: React.Dispatch<React.SetStateAction<SecurityState>>;
  securityDirty: boolean;
  securitySaving: boolean;
  securityError: string | null;
  handleSaveSecurity: () => void | Promise<void>;
  discardSecurity: () => void;
  twoFactorStatus: TwoFactorStatus | null;
  setShow2faSetup: (v: boolean) => void;
  setShow2faDisable: (v: boolean) => void;
  biometricError: string | null;
  handleBiometricToggle: (next: boolean) => void | Promise<void>;
  sessions: SessionInfo[];
  sessionsLoading: boolean;
  sessionsError: string | null;
  revokingSessionId: number | 'all' | null;
  handleRevokeSession: (session: SessionInfo) => void | Promise<void>;
  handleRevokeAllOtherSessions: () => void | Promise<void>;
  onDeleteAccountClick: () => void;
}

const SecurityTab: React.FC<Props> = ({
  security,
  setSecurity,
  securityDirty,
  securitySaving,
  securityError,
  handleSaveSecurity,
  discardSecurity,
  twoFactorStatus,
  setShow2faSetup,
  setShow2faDisable,
  biometricError,
  handleBiometricToggle,
  sessions,
  sessionsLoading,
  sessionsError,
  revokingSessionId,
  handleRevokeSession,
  handleRevokeAllOtherSessions,
  onDeleteAccountClick,
}) => {
  // Session revocation signs a device out immediately, so both the per-row
  // "Sign out" and "Sign out other devices" route through the shared
  // ConfirmDialog before invoking the handlers from useDriverSettings.
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'revoke-session'; session: SessionInfo }
    | { kind: 'revoke-others' }
    | null
  >(null);

  const pendingCopy = (() => {
    if (!pendingAction) return null;
    if (pendingAction.kind === 'revoke-others') {
      return {
        title: 'Sign out other devices?',
        message: 'Every other device signed into your account is signed out immediately and will need to sign in again.',
        confirmLabel: 'Sign out other devices',
      };
    }
    const s = pendingAction.session;
    return {
      title: 'Sign out this device?',
      message: s.is_current
        ? 'This is the device you are using right now — you will be signed out and returned to the sign-in page.'
        : `${s.device_name || s.name || `Session #${s.id}`} is signed out immediately and will need to sign in again.`,
      confirmLabel: 'Sign out',
    };
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    if (action.kind === 'revoke-others') void handleRevokeAllOtherSessions();
    else void handleRevokeSession(action.session);
  };

  return (
  <div className="space-y-6">
    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${securityDirty ? DIRTY_RING_CLASS : ''}`}>
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-gray-900">Change password</h3>
            {securityDirty && <EditingBadge />}
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">Use a strong password you haven't used before</p>
        </div>
      </div>
      <div className="p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Current password</label>
            <input
              type="password"
              value={security.currentPassword}
              onChange={(e) => setSecurity(s => ({ ...s, currentPassword: e.target.value }))}
              className={INPUT_CLASS}
              placeholder="••••••••"
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>New password</label>
            <input
              type="password"
              value={security.newPassword}
              onChange={(e) => setSecurity(s => ({ ...s, newPassword: e.target.value }))}
              className={INPUT_CLASS}
              placeholder="••••••••"
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Confirm new password</label>
            <input
              type="password"
              value={security.confirmPassword}
              onChange={(e) => setSecurity(s => ({ ...s, confirmPassword: e.target.value }))}
              className={INPUT_CLASS}
              placeholder="••••••••"
            />
          </div>
        </div>
      </div>
    </div>

    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="text-[13px] font-semibold text-gray-900">Two-factor authentication</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">Add an extra layer of security to your account</p>
      </div>
      <div className="p-6 divide-y divide-gray-100">
        {/* 2FA - backed by a real TOTP setup/disable flow.
            Toggling opens the appropriate modal; the backend
            enforces a code at next login when enabled. */}
        <div className="flex items-start justify-between gap-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-[13px] font-semibold text-gray-900">Two-factor authentication</p>
              {security.twoFactor && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">Active</span>
              )}
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Require a 6-digit code from your authenticator app when signing in.
              {twoFactorStatus && security.twoFactor && (
                <> · <span className="font-medium">{twoFactorStatus.recovery_codes_remaining}</span> recovery codes remaining</>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => security.twoFactor ? setShow2faDisable(true) : setShow2faSetup(true)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold border transition-colors ${
              security.twoFactor
                ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                : 'border-[#2548AB]/30 text-[#2548AB] hover:bg-[#2548AB]/5'
            }`}
          >
            {security.twoFactor ? 'Disable' : 'Set up 2FA'}
          </button>
        </div>

        {/* Biometric - one toggle, persisted optimistically through
            /driver/preferences. The mobile app reads this flag on
            launch to decide whether to prompt for FaceID/TouchID. */}
        <div className="flex items-start justify-between gap-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-gray-900">Biometric sign-in</p>
            <p className="text-[11px] text-gray-500 mt-0.5">Use fingerprint or face ID to sign in on your mobile device.</p>
            {biometricError && (
              <p className="text-[11px] text-red-600 mt-1">{biometricError}</p>
            )}
          </div>
          <ToggleSwitch checked={security.biometric} onChange={(v) => void handleBiometricToggle(v)} />
        </div>
      </div>
    </div>

    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-[13px] font-semibold text-gray-900">Active sessions</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">Devices currently signed into your account</p>
        </div>
        {sessions.filter((s) => !s.is_current).length > 0 && (
          <button
            onClick={() => setPendingAction({ kind: 'revoke-others' })}
            disabled={revokingSessionId !== null || sessionsLoading}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            {revokingSessionId === 'all' ? 'Signing out…' : 'Sign out other devices'}
          </button>
        )}
      </div>
      <div className="p-6">
        {sessionsError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700 mb-3">
            {sessionsError}
          </div>
        )}
        {sessionsLoading && sessions.length === 0 ? (
          <p className="text-[12px] text-gray-500 italic">Loading...</p>
        ) : sessions.length === 0 ? (
          <p className="text-[12px] text-gray-500 italic">No active sessions found.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-gray-900 truncate">{s.device_name || s.name || `Session #${s.id}`}</p>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {formatSessionWhen(s)}
                    {s.ip_address && (
                      <>
                        <span className="text-gray-300 mx-1.5">·</span>
                        <span>IP {s.ip_address}</span>
                      </>
                    )}
                    {s.created_at && (
                      <>
                        <span className="text-gray-300 mx-1.5">·</span>
                        <span>Signed in {formatMerchantDate(s.created_at)}</span>
                      </>
                    )}
                  </p>
                </div>
                {s.is_current ? (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                    This device
                  </span>
                ) : (
                  <button
                    onClick={() => setPendingAction({ kind: 'revoke-session', session: s })}
                    disabled={revokingSessionId !== null}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-[12px] font-semibold text-red-700 hover:bg-red-50 transition-colors disabled:opacity-50"
                  >
                    {revokingSessionId === s.id ? 'Signing out…' : 'Sign out'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>

    {/* Danger zone - permanent account deletion. Mirrors the merchant
        ProfileView and the customer ProfileView. */}
    <div className="bg-white rounded-xl border border-red-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-red-100 bg-red-50/40">
        <h3 className="text-[13px] font-semibold text-red-700">Danger zone</h3>
        <p className="text-[11px] text-red-500/80 mt-0.5">Permanent actions for your driver account.</p>
      </div>
      <div className="p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-gray-900">Delete this account</p>
          <p className="text-[11px] text-gray-500 mt-0.5">Removes your access immediately. This cannot be undone.</p>
        </div>
        <button
          onClick={onDeleteAccountClick}
          className="shrink-0 rounded-lg bg-red-600 px-4 py-2 text-[12px] font-semibold text-white hover:bg-red-700 transition-colors shadow-sm"
        >
          Delete account
        </button>
      </div>
    </div>

    <div className="space-y-2 pt-2">
      {securityError && <ErrorBanner message={securityError} />}
      {securityDirty && <UnsavedReminder />}
      <div className="flex items-center gap-3">
        <button
          onClick={() => void handleSaveSecurity()}
          disabled={securitySaving}
          className="px-6 py-2 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60"
        >
          {securitySaving ? 'Saving…' : 'Save'}
        </button>
        {securityDirty && (
          <button
            onClick={discardSecurity}
            disabled={securitySaving}
            className="px-6 py-2 text-[12px] font-medium text-gray-700 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Discard
          </button>
        )}
      </div>
    </div>

    <ConfirmDialog
      open={pendingAction !== null}
      title={pendingCopy?.title ?? ''}
      message={pendingCopy?.message}
      confirmLabel={pendingCopy?.confirmLabel}
      variant="danger"
      onConfirm={runPendingAction}
      onCancel={() => setPendingAction(null)}
    />
  </div>
  );
};

export default SecurityTab;
