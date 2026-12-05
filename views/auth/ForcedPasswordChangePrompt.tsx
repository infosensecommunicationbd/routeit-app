import React, { useEffect, useRef, useState } from 'react';
import { AuthError, completeForcedPasswordChange, type TenantAuthPayload } from '../../services/auth';
import { describeAuthError } from '../../utils/authValidation';

/**
 * Modal that appears after the login response carries
 * `must_change_password: true` — the account signed in with a
 * merchant-issued temporary password, and the API confined that login to
 * a challenge token that can only call the change-password endpoint.
 * Collects the temporary password again plus a new personal password and
 * exchanges the challenge token for the real session payload. Mirrors
 * TwoFactorChallengePrompt's shape and lifecycle.
 */
interface Props {
  open: boolean;
  challengeToken: string;
  /** Sets the X-Tenant-Domain header on the exchange call. */
  tenantDomain: string;
  /** When the exchange succeeds, the parent receives the full session
   *  payload and is responsible for persisting + redirecting. */
  onVerified: (payload: TenantAuthPayload) => void;
  onCancel: () => void;
}

const inputCls =
  'w-full px-4 py-3 text-[14px] bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]';

export const ForcedPasswordChangePrompt: React.FC<Props> = ({
  open,
  challengeToken,
  tenantDomain,
  onVerified,
  onCancel,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError(null);
      setTimeout(() => currentRef.current?.focus(), 50);
    }
  }, [open ]);

  if (!open) return null;

  const handleSubmit = async () => {
    setError(null);
    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Fill in all password fields.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Use at least 8 characters for the new password.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Your new password must be different from the temporary password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      const payload = await completeForcedPasswordChange(
        challengeToken,
        {
          current_password: currentPassword,
          password: newPassword,
          password_confirmation: confirmPassword,
        },
        tenantDomain,
      );
      onVerified(payload);
    } catch (err) {
      setError(err instanceof AuthError ? describeAuthError(err.code, err.message) : err instanceof Error ? err.message : 'Could not set your password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2200] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2548AB]">Account security</p>
          <h3 className="mt-1 text-[15px] font-bold text-gray-900">Set your own password</h3>
          <p className="mt-1 text-[12px] text-gray-600">
            You signed in with a temporary password from your merchant. Choose your own password to finish activating your account.
          </p>
        </div>

        <div className="p-5 space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-gray-700 mb-1" htmlFor="forced-change-current">Temporary password</label>
            <input
              id="forced-change-current"
              ref={currentRef}
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-gray-700 mb-1" htmlFor="forced-change-new">New password</label>
            <input
              id="forced-change-new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-gray-700 mb-1" htmlFor="forced-change-confirm">Confirm new password</label>
            <input
              id="forced-change-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void handleSubmit(); }}
              className={inputCls}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">{error}</div>
          )}
        </div>

        <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-end gap-2 bg-gray-50">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => void handleSubmit()}
            disabled={loading}
            className="px-4 py-2 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1a3278] disabled:opacity-60"
          >
            {loading ? 'Saving…' : 'Set password'}
          </button>
        </div>
      </div>
    </div>
  );
};
