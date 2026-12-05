import React, { useEffect, useRef, useState } from 'react';
import { btnOutline, btnPrimary, feedbackErr } from '../constants';

/**
 * Generic "enter the 6-digit code" confirmation modal, shared by the email and
 * phone change flows. The code is assumed already sent when this opens (the
 * caller sends it before showing the modal); this handles entry, verification,
 * and resend with a short cooldown. `onVerify` should throw on an invalid code
 * so the modal can surface the message and keep the user on the step.
 */
export const VerifyCodeModal: React.FC<{
  show: boolean;
  title: string;
  description: React.ReactNode;
  /** Verify the entered code. Throw (Error with message) to keep the modal open. */
  onVerify: (code: string) => Promise<void>;
  /** Re-send a fresh code to the same destination. */
  onResend: () => Promise<void>;
  onSuccess: () => void;
  onClose: () => void;
  /** Seconds before resend is allowed again. Default 30. */
  resendCooldown?: number;
}> = ({ show, title, description, onVerify, onResend, onSuccess, onClose, resendCooldown = 30 }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(resendCooldown);
  const inputRef = useRef<HTMLInputElement>(null);

  // (Re)start the resend cooldown each time the modal opens, and reset entry.
  useEffect(() => {
    if (!show) return;
    setCode('');
    setError('');
    setCooldown(resendCooldown);
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [show, resendCooldown]);

  // Tick the cooldown down to zero while open.
  useEffect(() => {
    if (!show || cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [show, cooldown]);

  if (!show) return null;

  const close = () => { setCode(''); setError(''); setVerifying(false); onClose(); };

  const handleVerify = async () => {
    if (code.length !== 6) { setError('Enter the 6-digit code.'); return; }
    setVerifying(true);
    setError('');
    try {
      await onVerify(code);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The verification code is invalid or has expired.');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setError('');
    try {
      await onResend();
      setCooldown(resendCooldown);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend the code. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-center mb-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2548AB]/10">
            <svg className="w-5 h-5 text-[#2548AB]" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
        </div>
        <h3 className="text-center text-[13px] font-semibold text-gray-900 mb-1.5">{title}</h3>
        <p className="text-center text-xs text-gray-400 mb-4">{description}</p>

        <input
          ref={inputRef}
          type="text"
          value={code}
          onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') void handleVerify(); }}
          placeholder="••••••"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-center text-[18px] font-semibold tracking-[0.5em] text-gray-900 placeholder:tracking-[0.5em] placeholder:text-gray-300 focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2548AB]/20 transition-colors"
        />
        {error && <p className={`mt-1.5 ${feedbackErr}`}>{error}</p>}

        <div className="mt-2.5 text-center text-[11px] text-gray-400">
          Didn't get it?{' '}
          <button
            type="button"
            onClick={handleResend}
            disabled={cooldown > 0 || resending}
            className="font-semibold text-[#2548AB] hover:underline disabled:cursor-not-allowed disabled:text-gray-300 disabled:no-underline"
          >
            {resending ? 'Resending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
          </button>
        </div>

        <div className="mt-4 flex gap-2.5">
          <button onClick={close} disabled={verifying} className={`flex-1 ${btnOutline}`}>Cancel</button>
          <button onClick={handleVerify} disabled={verifying || code.length !== 6} className={`flex-1 ${btnPrimary} disabled:opacity-60`}>
            {verifying ? 'Verifying…' : 'Verify'}
          </button>
        </div>
      </div>
    </div>
  );
};
