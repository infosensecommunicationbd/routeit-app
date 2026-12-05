import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MailIcon } from './icons';
import { useOtpCountdown } from '../hooks/authHooks';

interface VerificationSentCardProps {
  email: string;
  resendState: 'idle' | 'sending' | 'sent' | 'error';
  onResend: () => void;
  loginHref?: string;
  loginLabel?: string;
  /** The address already belonged to a Routeit account and sign-up attached
   *  this store to it rather than creating a new one. Shown so the user isn't
   *  left thinking a brand-new account was made. */
  linkedExistingAccount?: boolean;
  /** False when the account exists but the provider refused the verification
   *  email at sign-up. The card then says so instead of "check your inbox",
   *  and offers Resend immediately. */
  emailSent?: boolean;
  /** The API's own message for the last failed resend, when it gave one. */
  resendError?: string | null;
  /** The server's own wording for the outcome, shown in place of the default
   *  lead line. Passed for a repeat of a sign-up that was never verified —
   *  nothing was created that time, so "Account created" would be untrue. */
  message?: string | null;
}

/** Seconds the user must wait between verification-email resends. */
const RESEND_COOLDOWN = 90;

const VerificationSentCard: React.FC<VerificationSentCardProps> = ({
  email,
  resendState,
  onResend,
  loginHref = '/login',
  loginLabel = 'Go to sign in',
  linkedExistingAccount = false,
  emailSent = true,
  resendError = null,
  message = null,
}) => {
  const { otpCountdown: cooldown, setOtpCountdown: setCooldown } = useOtpCountdown();

  // Start the cooldown after each successful send; clear it on error so the
  // user can retry immediately. The first resend stays available (no cooldown
  // on mount) — the initial email was already sent at signup.
  useEffect(() => {
    if (resendState === 'sent') setCooldown(RESEND_COOLDOWN);
    if (resendState === 'error') setCooldown(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resendState]);

  const cooling = cooldown > 0;
  const disabled = resendState === 'sending' || cooling;
  const label =
    resendState === 'sending'
      ? 'Sending…'
      : cooling
        ? `Resend in ${cooldown}s`
        : resendState === 'error'
          ? 'Failed - try again'
          : "Didn't receive it? Resend";

  return (
    <div className="min-h-screen mesh-gradient flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
        <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${emailSent ? 'bg-emerald-100' : 'bg-amber-100'}`}>
          <MailIcon className={`h-7 w-7 ${emailSent ? 'text-emerald-600' : 'text-amber-600'}`} />
        </div>
        <h2 className="mt-5 text-2xl font-bold text-slate-900">{emailSent ? 'Check your inbox' : "We couldn't send the email"}</h2>
        <p className="mt-3 text-sm font-medium text-slate-600">
          {/* The server words both of its own cases (link re-sent / could not
              be sent), so its message leads whichever heading is showing. */}
          {message
            || (!emailSent
              ? 'Your account was created, but the verification email could not be sent to'
              : linkedExistingAccount
                ? 'This address already had a Routeit account, so we added this store to it. A verification email has been sent to'
                : 'Account created successfully. A verification email has been sent to')}
        </p>
        <p className="mt-2 break-all text-sm font-bold text-slate-900">{email}</p>
        <p className="mt-4 text-xs font-medium text-slate-500">
          {!emailSent
            ? 'Try Resend in a moment. If it keeps failing, contact support — you can sign in once your address is verified.'
            : linkedExistingAccount
              ? 'Click the link in the email to verify your address, then sign in with your existing password.'
              : 'Click the link in the email to verify your address, then sign in to continue.'}
        </p>
        {resendState === 'error' && resendError && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert">{resendError}</p>
        )}

        <div className="mt-6 space-y-3">
          <Link
            to={loginHref}
            className="block w-full rounded-xl bg-brand-gradient py-3 text-sm font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
          >
            {loginLabel}
          </Link>
          <button
            type="button"
            onClick={onResend}
            disabled={disabled}
            className="w-full rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {label}
          </button>
        </div>
      </div>
    </div>
  );
};

export default VerificationSentCard;
