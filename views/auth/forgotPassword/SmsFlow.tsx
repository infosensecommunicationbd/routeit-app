// TODO(i18n): wrap user-visible strings in t() once the auth flow can access
// the translations context. The merchant auth surface currently sits outside
// the `useTranslator()` provider tree, so introducing it here would balloon
// beyond this round's scope.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import CountryPhoneInput from '../../../components/common/CountryPhoneInput';
import RequiredMark from '../../../components/common/RequiredMark';
import {
  AuthError,
  requestTenantPasswordResetSms,
  verifyTenantPasswordResetSms,
} from '../../../services/auth';
import {
  AUTH_ERROR_CODES,
  describeAuthError,
  evaluatePasswordStrength,
  validatePhone,
} from '../../../utils/authValidation';
import {
  AuthPasswordInput,
  CheckCircleIcon,
  ErrorAlert,
  OtpCodeInput,
  PasswordRequirementsList,
  PasswordStrengthBar,
  SubmitButton,
} from '../components';
import { useOtpCountdown, useSpaceWarning } from '../hooks/authHooks';

type SmsStep = 'phone' | 'otp' | 'success';

interface SmsFlowProps {
  backLink: string;
  /** Tenant domain for the X-Tenant-Domain header — without it the API
   *  cannot resolve the tenant and refuses the reset (#50/#51). */
  tenantDomain: string;
  /** Merchant dial code for this tenant portal, resolved by the parent from
   *  the tenant config. Undefined while it resolves — CountryPhoneInput
   *  preselects once, so passing a fallback early would win the race. */
  merchantIso2?: string;
}

/**
 * Tenant SMS password-reset flow — phone → OTP+new-password → success.
 * Wired against the dedicated `/auth/tenant/forgot-password/sms` endpoints,
 * which always return an opaque success on the request step (so we never
 * leak whether the phone is registered) and surface real errors on verify.
 */
const SmsFlow: React.FC<SmsFlowProps> = ({ backLink, merchantIso2, tenantDomain }) => {
  const [step, setStep] = useState<SmsStep>('phone');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { otpCountdown, setOtpCountdown } = useOtpCountdown();
  const { spaceWarning, showSpaceWarning } = useSpaceWarning();

  const strength = evaluatePasswordStrength(newPassword);
  const isPasswordValid = strength.isValid;
  const passwordsMatch = !!confirmPassword && confirmPassword === newPassword;

  const phoneValidation = validatePhone(phone, { required: false });
  const phoneError = phone && !phoneValidation.ok ? phoneValidation.error || '' : '';

  const describeError = (err: unknown, fallback: string) =>
    err instanceof AuthError ? describeAuthError(err.code, err.message) : err instanceof Error ? err.message : fallback;

  const sendCode = async () => {
    const result = await requestTenantPasswordResetSms(phone.trim(), tenantDomain);
    return result;
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const r = validatePhone(phone, { required: true });
    if (!r.ok) {
      setError(r.error || 'Please enter a valid phone number.');
      return;
    }

    setIsLoading(true);
    try {
      await sendCode();
      // Backend returns the same opaque success regardless of whether the
      // phone is registered — never reveal that information to the caller.
      setInfo("If that phone is registered, you'll receive a code shortly.");
      setOtpCountdown(60);
      setStep('otp');
    } catch (err) {
      // 429 is the one case we DO surface, with the server's message.
      if (err instanceof AuthError && (err.status === 429 || err.code === AUTH_ERROR_CODES.RATE_LIMITED || err.code === AUTH_ERROR_CODES.TOO_MANY_ATTEMPTS)) {
        setError(err.message || 'Too many attempts, try again later.');
      } else {
        setError(describeError(err, 'Failed to send reset code.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (otpCountdown > 0 || isLoading) return;
    setError('');
    setInfo('');
    setIsLoading(true);
    try {
      await sendCode();
      setInfo("If that phone is registered, you'll receive a code shortly.");
      setOtpCountdown(60);
      setOtpCode('');
    } catch (err) {
      if (err instanceof AuthError && (err.status === 429 || err.code === AUTH_ERROR_CODES.RATE_LIMITED || err.code === AUTH_ERROR_CODES.TOO_MANY_ATTEMPTS)) {
        setError(err.message || 'Too many attempts, try again later.');
      } else {
        setError(describeError(err, 'Failed to resend code.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (otpCode.length !== 6) {
      setError('Please enter the 6-digit code.');
      return;
    }
    if (!isPasswordValid) {
      setError('Password does not meet requirements.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await verifyTenantPasswordResetSms({
        phone: phone.trim(),
        code: otpCode,
        new_password: newPassword,
        tenantDomain,
      });
      setStep('success');
    } catch (err) {
      setError(describeError(err, 'Failed to reset password.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToPhone = () => {
    setStep('phone');
    setOtpCode('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setInfo('');
  };

  if (step === 'success') {
    return (
      <>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Password reset</h1>
        <p className="mt-2 text-sm font-medium text-slate-500 dark:text-slate-400">
          Sign in with your new password.
        </p>
        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-green-200 bg-green-50 p-4 dark:border-green-800/40 dark:bg-green-900/20">
            <div className="flex items-center justify-center gap-2">
              <CheckCircleIcon className="h-5 w-5 text-[#00C966]" />
              <p className="text-sm font-bold text-green-700 dark:text-green-300">Password reset.</p>
            </div>
            <p className="mt-2 text-xs font-medium text-green-600 dark:text-green-300/80">
              All other sessions on this account have been signed out.
            </p>
          </div>
          <Link
            to={backLink}
            className="block w-full rounded-xl bg-brand-gradient py-3.5 text-center text-base font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
          >
            Back to sign in
          </Link>
        </div>
      </>
    );
  }

  if (step === 'otp') {
    return (
      <>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Verify and reset</h1>
        <p className="mt-2 text-sm font-medium text-slate-500 dark:text-slate-400">
          Enter the 6-digit code sent to {phone} and choose a new password.
        </p>

        <form onSubmit={handleVerify} className="mt-6 space-y-4 text-left">
          {error && <ErrorAlert message={error} onDismiss={() => setError('')} />}
          {!error && info && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-700 dark:border-blue-800/40 dark:bg-blue-900/20 dark:text-blue-200">
              {info}
            </div>
          )}

          <OtpCodeInput
            value={otpCode}
            onChange={(v) => { setOtpCode(v); setError(''); }}
            countdown={otpCountdown}
            onResend={handleResend}
            resendDisabled={isLoading}
          />

          <AuthPasswordInput
            id="sms-forgot-new-password"
            fieldKey="newPassword"
            label={<>New password<RequiredMark /></>}
            value={newPassword}
            onChange={(v) => {
              if (v.includes(' ')) showSpaceWarning('newPassword');
              setNewPassword(v.replace(/\s/g, ''));
              setError('');
            }}
            autoComplete="new-password"
            placeholder="Enter new password"
            minLength={8}
            spaceWarning={spaceWarning.newPassword}
          />

          <PasswordStrengthBar strength={strength} show={!!newPassword} />
          {newPassword && (
            <div className="space-y-0.5">
              <PasswordRequirementsList strength={strength} />
            </div>
          )}

          <AuthPasswordInput
            id="sms-forgot-confirm-password"
            fieldKey="confirmPassword"
            label={<>Confirm new password<RequiredMark /></>}
            value={confirmPassword}
            onChange={(v) => {
              if (v.includes(' ')) showSpaceWarning('confirmPassword');
              setConfirmPassword(v.replace(/\s/g, ''));
              setError('');
            }}
            autoComplete="new-password"
            placeholder="Confirm new password"
            minLength={8}
            errored={!!confirmPassword && !passwordsMatch}
            error="Passwords do not match"
            showError={!!confirmPassword && !passwordsMatch}
          />

          <SubmitButton
            isLoading={isLoading}
            loadingLabel="Resetting…"
            disabled={!isPasswordValid || !passwordsMatch || otpCode.length !== 6}
          >
            Verify and reset
          </SubmitButton>
        </form>

        <div className="mt-5">
          <button
            type="button"
            onClick={handleBackToPhone}
            aria-label="Back to phone entry"
            className="text-xs font-black uppercase tracking-wider text-[#2548AB] transition hover:text-[#00B7D1] dark:text-blue-300 dark:hover:text-[#00B7D1]"
          >
            Back
          </button>
        </div>
      </>
    );
  }

  // step === 'phone'
  return (
    <>
      <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Reset password by phone</h1>
      <p className="mt-2 text-sm font-medium text-slate-500 dark:text-slate-400">
        Enter the phone number on your account and we'll send you a 6-digit code on WhatsApp or Telegram.
      </p>

      <form onSubmit={handleRequestCode} className="mt-6 space-y-4 text-left">
        {error && <ErrorAlert message={error} onDismiss={() => setError('')} />}

        <div className="space-y-2">
          <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
            Phone number<RequiredMark />
            <span className="sr-only"> (required)</span>
          </label>
          <CountryPhoneInput
            required
            size="lg"
            defaultCountryIso2={merchantIso2}
            value={phone}
            onChange={(v) => { setPhone(v); setError(''); }}
          />
          {phoneError && <p className="mt-1 text-xs font-semibold text-red-500 dark:text-red-400" role="alert">{phoneError}</p>}
        </div>

        <SubmitButton isLoading={isLoading} loadingLabel="Sending…">
          Send code
        </SubmitButton>
      </form>

      <div className="mt-5">
        <Link
          to={backLink}
          aria-label="Back to sign in"
          className="text-xs font-black uppercase tracking-wider text-[#2548AB] transition hover:text-[#00B7D1] dark:text-blue-300 dark:hover:text-[#00B7D1]"
        >
          Back to sign in
        </Link>
      </div>
    </>
  );
};

export default SmsFlow;
