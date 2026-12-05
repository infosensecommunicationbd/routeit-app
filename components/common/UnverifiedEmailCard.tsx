import React, { useEffect, useState } from 'react';
import { resendVerificationPublic } from '../../services/auth';

interface UnverifiedEmailCardProps {
  email: string;
  context: 'platform' | 'tenant';
  tenantDomain?: string;
  onDismiss?: () => void;
}

/** Seconds the user must wait between verification-email resends. */
const RESEND_COOLDOWN = 90;

const UnverifiedEmailCard: React.FC<UnverifiedEmailCardProps> = ({ email, context, tenantDomain, onDismiss }) => {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);

  // Tick the resend cooldown down to zero.
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleResend = async () => {
    if (state === 'sending' || cooldown > 0) return;
    setState('sending');
    setErrorMsg('');
    try {
      await resendVerificationPublic(email, context, tenantDomain);
      setState('sent');
      setCooldown(RESEND_COOLDOWN); // start the cooldown after a successful send
    } catch (err) {
      setState('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to resend');
    }
  };

  const cooling = cooldown > 0;
  const label = state === 'sending' ? 'Sending…' : cooling ? `Resend in ${cooldown}s` : 'Resend verification email';

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
      <div className="flex items-start gap-3">
        <svg className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-amber-900">Verify your email to continue</p>
          <p className="mt-1 text-xs font-semibold text-amber-800 break-all">
            This address hasn't been verified yet. Send a verification link to <span className="font-bold">{email}</span>, open it, then log in.
          </p>
          {state === 'sent' && (
            <p className="mt-2 text-xs font-bold text-emerald-700">Verification email sent. Check your inbox.</p>
          )}
          {state === 'error' && errorMsg && (
            <p className="mt-2 text-xs font-bold text-red-700">{errorMsg}</p>
          )}
        </div>
        {onDismiss && (
          <button type="button" onClick={onDismiss} className="shrink-0 rounded-lg p-1 text-amber-700 transition hover:bg-amber-100" aria-label="Dismiss">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={handleResend}
        disabled={state === 'sending' || cooling}
        className="mt-3 w-full rounded-lg bg-amber-600 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-amber-700 disabled:opacity-60"
      >
        {label}
      </button>
    </div>
  );
};

export default UnverifiedEmailCard;
