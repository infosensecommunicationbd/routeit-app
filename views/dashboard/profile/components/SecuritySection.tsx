import React, { useMemo } from 'react';
import { inputCls, labelCls, btnPrimary, sectionIcon, sectionTitle, subTitle, feedbackOk, feedbackErr, checkIcon, helpText, ToggleSwitch } from '../constants';
import PasswordField from '../../../../components/common/PasswordField';
import { PasswordStrengthBar } from '../../../../views/auth/components/PasswordStrength';
import { evaluatePasswordStrength } from '../../../../utils/authValidation';
import type { TwoFactorStatus } from '../../../../services/auth';
import { formatMerchantDate } from '../../../../utils/date';

const methodLabels: Record<string, string> = {
  authenticator: 'authenticator app',
  sms: 'SMS',
  email: 'email',
};

export const SecuritySection: React.FC<{
  currentPassword: string; setCurrentPassword: (v: string) => void;
  newPassword: string; setNewPassword: (v: string) => void;
  confirmPassword: string; setConfirmPassword: (v: string) => void;
  passwordLoading: boolean;
  passwordUpdated: boolean;
  passwordError: string;
  twoFactorEnabled: boolean;
  twoFaMethod: 'authenticator' | 'sms' | 'email';
  /** Full server status — adds turned-on date + recovery-code count when enabled. */
  twoFaStatus?: TwoFactorStatus | null;
  onUpdatePassword: () => void;
  onToggle2fa: (val: boolean) => void;
}> = ({
  currentPassword, setCurrentPassword, newPassword, setNewPassword, confirmPassword, setConfirmPassword,
  passwordLoading, passwordUpdated, passwordError, twoFactorEnabled, twoFaMethod, twoFaStatus, onUpdatePassword, onToggle2fa,
}) => {
  const newPwStrength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);
  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center gap-2.5 border-b border-gray-100 px-5 py-3">
        <div className={sectionIcon}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" /></svg>
        </div>
        <h2 className={sectionTitle}>Security</h2>
      </div>

      <div className="p-5 space-y-4">
        <div>
          <h3 className={`${subTitle} mb-2.5`}>Change password</h3>
          <div className="grid grid-cols-1 gap-3">
            <PasswordField
              label="Current password"
              value={currentPassword}
              onChange={setCurrentPassword}
              placeholder="Current password"
              autoComplete="current-password"
              labelClass={labelCls}
              inputClass={inputCls}
            />
            <div className="flex flex-col">
              <PasswordField
                label="New password"
                value={newPassword}
                onChange={setNewPassword}
                placeholder="New password"
                autoComplete="new-password"
                labelClass={labelCls}
                inputClass={inputCls}
              />
              <PasswordStrengthBar strength={newPwStrength} show={newPassword.length > 0} />
            </div>
            <PasswordField
              label="Confirm password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Confirm password"
              autoComplete="new-password"
              labelClass={labelCls}
              inputClass={inputCls}
            />
          </div>

          <div className="flex items-center gap-3 mt-3">
            <button onClick={onUpdatePassword} disabled={passwordLoading} className={btnPrimary}>{passwordLoading ? 'Updating…' : 'Update password'}</button>
            {passwordUpdated && <span className={feedbackOk}>{checkIcon} Password updated</span>}
            {passwordError && <span className={feedbackErr}>{passwordError}</span>}
          </div>
        </div>

        <div className="border-t border-gray-100" />

        <div data-setup-anchor="profile-two-factor">
          <h3 className={`${subTitle} mb-0.5`}>Two-factor authentication</h3>
          <ToggleSwitch
            enabled={twoFactorEnabled}
            onChange={onToggle2fa}
            label={twoFactorEnabled ? 'Enabled' : 'Disabled'}
            description="Require a verification code on every login for extra security."
          />
          <p className={`${helpText} mt-1 mb-1.5`}>Use an authenticator app like Google Authenticator.</p>
          {twoFactorEnabled && (
            <>
              <p className="text-xs text-emerald-600 flex items-center gap-1.5 -mt-1 mb-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Two-factor authentication is active via {methodLabels[twoFaMethod] || twoFaMethod}.
                {twoFaStatus?.two_factor_confirmed_at && ` Turned on ${formatMerchantDate(twoFaStatus.two_factor_confirmed_at)}.`}
              </p>
              {twoFaStatus && (
                <p className={`text-xs mb-1 ${twoFaStatus.recovery_codes_remaining <= 3 ? 'text-amber-600' : 'text-gray-500'}`}>
                  {twoFaStatus.recovery_codes_remaining} recovery {twoFaStatus.recovery_codes_remaining === 1 ? 'code' : 'codes'} remaining — codes were shown once during setup.
                  {twoFaStatus.recovery_codes_remaining <= 3 && ' Running low? Turn off and set up again to mint a fresh set.'}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
