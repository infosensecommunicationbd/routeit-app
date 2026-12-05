import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthError, tenantResetPassword } from '../../services/auth';
import { AUTH_ERROR_CODES, describeAuthError, evaluatePasswordStrength } from '../../utils/authValidation';
import { AuthPasswordInput, PasswordStrengthBar, PasswordRequirementsList } from './components';
import RequiredMark from '../../components/common/RequiredMark';
import { useSpaceWarning } from './hooks/authHooks';
import SEO from '../../components/common/SEO';
import { isValidEmail } from '../../utils/validation';

interface ResetPasswordViewProps {
  tenantDomain?: string;
}

const ResetPasswordView: React.FC<ResetPasswordViewProps> = ({ tenantDomain }) => {
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const token = query.get('token') || '';
  const email = query.get('email') || '';
  // A link without a token, or with an email that cannot be one, can never work.
  const isLinkUsable = !!token && !!email && isValidEmail(email);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const { spaceWarning, showSpaceWarning } = useSpaceWarning();

  // Password validation (shared utility)
  const passwordStrength = evaluatePasswordStrength(newPassword);
  const { isValid: isPasswordValid } = passwordStrength;
  const [expiredLink, setExpiredLink] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isLinkUsable) {
      setError('Invalid reset link. Please request a new one.');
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
      if (tenantDomain) {
        await tenantResetPassword({ email, token, password: newPassword, tenantDomain });
      } else {
        const { platformResetPassword } = await import('../../services/auth');
        await platformResetPassword({ email, token, password: newPassword });
      }
      setSuccess(true);
    } catch (err) {
      if (err instanceof AuthError) {
        setError(describeAuthError(err.code, err.message));
        if (err.code === AUTH_ERROR_CODES.RESET_TOKEN_INVALID || err.code === AUTH_ERROR_CODES.RESET_TOKEN_EXPIRED) {
          setExpiredLink(true);
        }
      } else {
        setError(err instanceof Error ? err.message : 'Failed to reset password.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!isLinkUsable) {
    return (
      <div className="min-h-screen mesh-gradient flex items-center justify-center px-4 py-6">
        <SEO title="Invalid reset link | Routeit" />
        <div className="w-full max-w-md">
          <div className="rounded-[24px] border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-[0_30px_60px_-35px_rgba(15,23,42,0.45)]">
            <h1 className="text-2xl font-bold text-slate-900">Invalid reset link</h1>
            <p className="mt-2 text-sm text-slate-500">This password reset link is invalid or has expired.</p>
            <Link
              to="/forgot-password"
              className="mt-6 block w-full rounded-xl bg-brand-gradient py-3.5 text-center text-base font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
            >
              Request a new link
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen mesh-gradient flex items-center justify-center px-4 py-6">
      <SEO title="Reset your password | Routeit" />
      <div className="w-full max-w-md">
        <div className="relative overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_30px_60px_-35px_rgba(15,23,42,0.45)]">
          {isLoading && <div className="absolute left-0 top-0 h-1 w-full animate-pulse bg-brand-gradient" />}

          <div className="p-6 sm:p-8 text-center">
            <Link to="/" className="mb-6 inline-flex items-center rounded-[12px] p-2 transition hover:bg-slate-50">
              <img src="/assets/Main_logo.png" alt="Routeit logo" className="h-14 sm:h-16" />
            </Link>

            {success ? (
              <>
                <h1 className="text-3xl font-bold text-slate-900">Password reset!</h1>
                <p className="mt-2 text-sm font-medium text-slate-500">Your password has been successfully updated.</p>
                <div className="mt-6 space-y-4">
                  <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                    <div className="flex items-center justify-center gap-2">
                      <svg className="h-5 w-5 text-[#00C966]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm font-bold text-green-700">Password updated successfully!</p>
                    </div>
                  </div>
                  <Link
                    to="/login"
                    className="block w-full rounded-xl bg-brand-gradient py-3.5 text-center text-base font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
                  >
                    Go to sign in
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h1 className="text-3xl font-bold text-slate-900">Set new password</h1>
                <p className="mt-2 text-sm font-medium text-slate-500">Choose a new password for {email}</p>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
                  {error && (
                    <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5">
                      <svg className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-red-700">{error}</p>
                        {expiredLink && (
                          <Link to="/forgot-password" className="mt-1 inline-block text-xs font-black uppercase tracking-wider text-[#2548AB] hover:text-[#00B7D1]">Request a new link →</Link>
                        )}
                      </div>
                      <button type="button" onClick={() => setError('')} className="flex-shrink-0 text-red-400 transition hover:text-red-600">
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                      </button>
                    </div>
                  )}

                  <div className="space-y-2">
                    <AuthPasswordInput
                      id="reset-new-password"
                      fieldKey="newPassword"
                      label={<>New password<RequiredMark /></>}
                      value={newPassword}
                      onChange={(v) => { if (v.includes(' ')) showSpaceWarning('newPassword'); setNewPassword(v.replace(/\s/g, '')); setError(''); }}
                      autoComplete="new-password"
                      placeholder="Enter new password"
                      minLength={8}
                      visible={showPassword}
                      onVisibleChange={setShowPassword}
                      spaceWarning={spaceWarning.newPassword}
                    />
                    {newPassword && (
                      <>
                        <PasswordStrengthBar strength={passwordStrength} show />
                        <PasswordRequirementsList strength={passwordStrength} />
                      </>
                    )}
                  </div>

                  <AuthPasswordInput
                    id="reset-confirm-password"
                    fieldKey="confirmPassword"
                    label={<>Confirm password<RequiredMark /></>}
                    value={confirmPassword}
                    onChange={(v) => { if (v.includes(' ')) showSpaceWarning('confirmPassword'); setConfirmPassword(v.replace(/\s/g, '')); setError(''); }}
                    autoComplete="new-password"
                    placeholder="Confirm new password"
                    minLength={8}
                    visible={showPassword}
                    onVisibleChange={setShowPassword}
                    errored={!!confirmPassword && confirmPassword !== newPassword}
                    error="Passwords do not match"
                    showError={!!confirmPassword && confirmPassword !== newPassword}
                    spaceWarning={spaceWarning.confirmPassword}
                  />

                  <button
                    type="submit"
                    disabled={isLoading || !isPasswordValid || newPassword !== confirmPassword}
                    className="w-full rounded-xl bg-brand-gradient py-3.5 text-base font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isLoading ? 'Resetting…' : 'Reset password'}
                  </button>
                </form>

                <div className="mt-5">
                  <Link to="/login" className="text-xs font-black uppercase tracking-wider text-[#2548AB] transition hover:text-[#00B7D1]">
                    Back to sign in
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordView;
