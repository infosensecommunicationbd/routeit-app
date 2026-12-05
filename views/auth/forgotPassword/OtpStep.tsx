import React from 'react';
import {
  AuthPasswordInput,
  ErrorAlert,
  OtpCodeInput,
  PasswordRequirementsList,
  PasswordStrengthBar,
  SubmitButton,
} from '../components';
import RequiredMark from '../../../components/common/RequiredMark';
import type { PasswordStrengthResult } from '../../../utils/authValidation';

interface OtpStepProps {
  phone: string;
  isLoading: boolean;
  error: string;
  onClearError: () => void;
  otpCode: string;
  onOtpChange: (v: string) => void;
  otpCountdown: number;
  onResend: () => void;
  newPassword: string;
  onPasswordChange: (v: string) => void;
  confirmPassword: string;
  onConfirmChange: (v: string) => void;
  spaceWarning: boolean;
  isPasswordValid: boolean;
  strength: PasswordStrengthResult;
  onSubmit: (e: React.FormEvent) => void;
  onBack: () => void;
}

const OtpStep: React.FC<OtpStepProps> = ({
  phone,
  isLoading,
  error,
  onClearError,
  otpCode,
  onOtpChange,
  otpCountdown,
  onResend,
  newPassword,
  onPasswordChange,
  confirmPassword,
  onConfirmChange,
  spaceWarning,
  isPasswordValid,
  strength,
  onSubmit,
  onBack,
}) => (
  <>
    <h1 className="text-3xl font-bold text-slate-900">Reset password</h1>
    <p className="mt-2 text-sm font-medium text-slate-500">
      Enter the 6-digit code sent to {phone} and choose a new password.
    </p>

    <form onSubmit={onSubmit} className="mt-6 space-y-4 text-left">
      {error && <ErrorAlert message={error} onDismiss={onClearError} />}

      <OtpCodeInput
        value={otpCode}
        onChange={onOtpChange}
        countdown={otpCountdown}
        onResend={onResend}
        resendDisabled={isLoading}
      />

      <AuthPasswordInput
        id="forgot-new-password"
        fieldKey="newPassword"
        label={<>New password<RequiredMark /></>}
        value={newPassword}
        onChange={onPasswordChange}
        autoComplete="new-password"
        placeholder="Enter new password"
        minLength={8}
        spaceWarning={spaceWarning}
      />

      <PasswordStrengthBar strength={strength} show={!!newPassword} />
      {newPassword && (
        <div className="space-y-0.5">
          <PasswordRequirementsList strength={strength} />
        </div>
      )}

      <AuthPasswordInput
        id="forgot-confirm-password"
        fieldKey="confirmPassword"
        label={<>Confirm password<RequiredMark /></>}
        value={confirmPassword}
        onChange={onConfirmChange}
        autoComplete="new-password"
        placeholder="Confirm new password"
        minLength={8}
        errored={!!confirmPassword && confirmPassword !== newPassword}
        error="Passwords do not match"
        showError={!!confirmPassword && confirmPassword !== newPassword}
      />

      <SubmitButton
        isLoading={isLoading}
        loadingLabel="Resetting…"
        disabled={!isPasswordValid || newPassword !== confirmPassword || otpCode.length !== 6}
      >
        Reset password
      </SubmitButton>
    </form>

    <div className="mt-5">
      <button
        type="button"
        onClick={onBack}
        className="text-xs font-black uppercase tracking-wider text-[#2548AB] transition hover:text-[#00B7D1]"
      >
        Back
      </button>
    </div>
  </>
);

export default OtpStep;
