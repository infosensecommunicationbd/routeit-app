import React from 'react';
import PasswordField from '../../../../../components/common/PasswordField';
import TemporaryPasswordPanel from '../../../../../components/common/TemporaryPasswordPanel';
import { formatMerchantDateTime } from '../../../../../utils/date';
import { LABEL_CLS } from './constants';

interface ResetPasswordCardProps {
  newPassword: string;
  newPasswordConfirm: string;
  isSendingResetEmail: boolean;
  resetEmailFeedback: string | null;
  driverHasEmail: boolean;
  onNewPasswordChange: (v: string) => void;
  onNewPasswordConfirmChange: (v: string) => void;
  onSendResetEmail: () => void;
  /** True while the driver is still on a merchant-issued temporary
   *  password (payload's must_change_password). */
  isTempPassword?: boolean;
  /** When the current temporary password stops working (ISO). */
  tempPasswordExpiresAt?: string | null;
  isReissuingTemporaryPassword?: boolean;
  /** Set once after a successful re-issue — rendered in the show-once
   *  panel and never persisted anywhere. */
  reissuedTemporaryPassword?: { password: string; expiresAt: string | null } | null;
  reissueError?: string | null;
  onReissueTemporaryPassword?: () => void;
}

const ResetPasswordCard: React.FC<ResetPasswordCardProps> = ({
  newPassword,
  newPasswordConfirm,
  isSendingResetEmail,
  resetEmailFeedback,
  driverHasEmail,
  onNewPasswordChange,
  onNewPasswordConfirmChange,
  onSendResetEmail,
  isTempPassword = false,
  tempPasswordExpiresAt = null,
  isReissuingTemporaryPassword = false,
  reissuedTemporaryPassword = null,
  reissueError = null,
  onReissueTemporaryPassword,
}) => (
  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
    <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[13px] font-semibold text-gray-900">Reset password</h2>
        <p className="text-[11px] text-gray-500 mt-0.5">Set a new driver-portal password directly, or email a reset link.</p>
      </div>
      <button
        type="button"
        onClick={onSendResetEmail}
        disabled={isSendingResetEmail || !driverHasEmail}
        title={!driverHasEmail ? 'Add an email above before sending a reset link' : undefined}
        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] border border-[#2548AB]/30 bg-white rounded-lg hover:bg-[#2548AB]/5 transition-colors disabled:opacity-50"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
        {isSendingResetEmail ? 'Sending…' : 'Send reset email'}
      </button>
    </div>
    <div className="p-5 space-y-3">
      {resetEmailFeedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-700">
          {resetEmailFeedback}
        </div>
      )}
      <p className="text-[11px] text-gray-500">
        Or set a new password directly. Leave blank to keep the current password.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <PasswordField
          label="New password"
          value={newPassword}
          onChange={onNewPasswordChange}
          placeholder="Min. 8 chars, letter + number"
          helperText="Leave blank to keep current password"
          labelClass={LABEL_CLS}
        />
        <PasswordField
          label="Confirm new password"
          value={newPasswordConfirm}
          onChange={onNewPasswordConfirmChange}
          placeholder="Re-enter the new password"
          error={newPasswordConfirm.length > 0 && newPassword !== newPasswordConfirm ? 'Passwords do not match.' : null}
          labelClass={LABEL_CLS}
        />
      </div>

      {onReissueTemporaryPassword && (
        <div className="border-t border-gray-100 pt-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold text-gray-900">Temporary password</p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                {isTempPassword
                  ? tempPasswordExpiresAt
                    ? `This driver is still using a temporary password — it expires ${formatMerchantDateTime(tempPasswordExpiresAt)}. Re-issue if they lost it or it expired.`
                    : 'This driver is still using a temporary password. Re-issue if they lost it.'
                  : 'For a driver who never activated: issue a fresh temporary password and hand it to them in person. Only works until they set their own password.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onReissueTemporaryPassword}
              disabled={isReissuingTemporaryPassword}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] border border-[#2548AB]/30 bg-white rounded-lg hover:bg-[#2548AB]/5 transition-colors disabled:opacity-50"
            >
              {isReissuingTemporaryPassword ? 'Re-issuing…' : 'Re-issue temporary password'}
            </button>
          </div>
          {reissueError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
              {reissueError}
            </div>
          )}
          {reissuedTemporaryPassword && (
            <TemporaryPasswordPanel
              password={reissuedTemporaryPassword.password}
              expiresAt={reissuedTemporaryPassword.expiresAt}
            />
          )}
        </div>
      )}
    </div>
  </div>
);

export default ResetPasswordCard;
