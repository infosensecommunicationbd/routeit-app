import React, { useState } from 'react';
import { getAuthSession, resendVerification } from '../../services/auth';

interface EmailVerificationBannerProps {
  context: 'platform' | 'tenant';
  wrapperClassName?: string;
}

/** Shows a dismissible reminder for users with an email but no email_verified_at.
 *  Hidden for platform_admin actors. Not rendered if session is missing or user has no email. */
const EmailVerificationBanner: React.FC<EmailVerificationBannerProps> = ({ context, wrapperClassName }) => {
  const session = getAuthSession();
  const [dismissed, setDismissed] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  if (!session) return null;
  if (session.actorType === 'platform_admin') return null;
  const user = session.user;
  if (!user?.email) return null;
  if (user.email_verified_at) return null;
  if (dismissed) return null;

  const handleResend = async () => {
    if (status === 'sending') return;
    setStatus('sending');
    setErrorMessage('');
    try {
      await resendVerification(session.token, context);
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Failed to send verification email');
    }
  };

  return (
    <div className={wrapperClassName ? `${wrapperClassName} border border-amber-200 bg-amber-50 px-4 py-2.5` : 'border-b border-amber-200 bg-amber-50 px-4 py-2.5 lg:px-6'}>
      <div className="flex flex-wrap items-center gap-3">
        <svg className="h-5 w-5 flex-shrink-0 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-amber-900">Verify your email</p>
          <p className="text-xs font-medium text-amber-800">
            {status === 'sent'
              ? `Verification email sent to ${user.email}. Check your inbox.`
              : status === 'error'
              ? errorMessage
              : `${user.email} hasn't been verified yet. Resend the email to get a fresh verification link.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {status !== 'sent' && (
            <button
              type="button"
              onClick={handleResend}
              disabled={status === 'sending'}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-white transition hover:bg-amber-700 disabled:opacity-60"
            >
              {status === 'sending' ? 'Sending…' : 'Resend email'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-lg p-1.5 text-amber-700 transition hover:bg-amber-100"
            aria-label="Dismiss"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmailVerificationBanner;
