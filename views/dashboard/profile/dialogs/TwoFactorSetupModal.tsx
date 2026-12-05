import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { helpText, bodyText, btnPrimary, btnGhost, feedbackErr } from '../constants';
import {
  setupTwoFactor,
  confirmTwoFactor,
  type TwoFactorSetupResponse,
} from '../../../../services/auth';

/**
 * Real authenticator-based (TOTP) 2FA enrollment for the merchant.
 *
 * Previously this modal was a presentational stub — a `Math.random()` QR, a
 * hardcoded setup key, and a "Verify" button that just advanced the step
 * without talking to the server, so a merchant could "enable" 2FA that never
 * actually gated login. It now drives the real `/…/auth/2fa/{setup,confirm}`
 * endpoints (the same ones the customer flow already uses): `setupTwoFactor`
 * returns the genuine secret + otpauth URI + recovery codes, and the entered
 * code is verified with `confirmTwoFactor`. Only the authenticator method is
 * offered because that's what the backend supports.
 */
export const TwoFactorSetupModal: React.FC<{
  show: boolean;
  token: string | null;
  context: 'tenant' | 'platform';
  onClose: () => void;
  /** Fired only after the server confirms the code and activates 2FA. */
  onComplete: () => void;
}> = ({ show, token, context, onClose, onComplete }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [setup, setSetup] = useState<TwoFactorSetupResponse | null>(null);
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [secretCopied, setSecretCopied] = useState(false);
  const [recoveryCopied, setRecoveryCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const codeInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Render the enrollment QR client-side from the provisioning URI. The
  // otpauth URI embeds the raw TOTP secret, so it must never be sent to a
  // third-party image host — mirror the SecurityTab pattern instead.
  useEffect(() => {
    if (!setup?.otpauth_uri) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(setup.otpauth_uri, { width: 200, margin: 1, color: { dark: '#1a1a2e', light: '#ffffff' } })
      .then((url) => { if (!cancelled) setQrDataUrl(url); })
      .catch(() => { if (!cancelled) setQrDataUrl(''); });
    return () => { cancelled = true; };
  }, [setup?.otpauth_uri]);

  if (!show) return null;

  const reset = () => {
    setStep(1);
    setSetup(null);
    setCode(['', '', '', '', '', '']);
    setError('');
    setLoading(false);
  };

  const close = () => {
    // If the X is used on the success step, 2FA is already active server-side —
    // treat it like "Done" so the parent flips the toggle to Enabled. Capture
    // the step before reset() rolls it back to 1.
    const wasConfirmed = step === 4;
    reset();
    if (wasConfirmed) onComplete();
    else onClose();
  };

  const handleCodeInput = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    if (value && !/^\d$/.test(value)) return;
    const next = [...code];
    next[index] = value;
    setCode(next);
    setError('');
    if (value && index < 5) codeInputRefs.current[index + 1]?.focus();
  };

  const handleCodeKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      codeInputRefs.current[index - 1]?.focus();
    }
  };

  // Step 1 → 2: ask the server to begin enrollment (rotates the secret) and
  // show the real QR / setup key it returns.
  const startSetup = async () => {
    if (!token) { setError('Not authenticated. Please log in again.'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await setupTwoFactor(token, context);
      setSetup(res);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start two-factor setup.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: verify the first code against the server and activate 2FA.
  const handleVerify = async () => {
    if (!token) { setError('Not authenticated. Please log in again.'); return; }
    const fullCode = code.join('');
    if (fullCode.length < 6) { setError('Please enter the full 6-digit code.'); return; }
    setLoading(true);
    setError('');
    try {
      await confirmTwoFactor(token, fullCode, context);
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That code didn\'t match. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden">
        {/* Modal header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2548AB]/10 text-[#2548AB]">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
            </div>
            <div>
              <h3 className="text-[13px] font-semibold text-gray-900">Enable two-factor authentication</h3>
              <p className={helpText}>Step {step} of 4</p>
            </div>
          </div>
          <button onClick={close} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Step progress bar */}
        <div className="flex gap-1 px-5 pt-3.5">
          {[1, 2, 3, 4].map(s => (
            <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${s <= step ? 'bg-[#2548AB]' : 'bg-gray-200'}`} />
          ))}
        </div>

        <div className="p-5">
          {/* Step 1: intro */}
          {step === 1 && (
            <div className="space-y-3.5">
              <p className={bodyText}>
                Two-factor authentication adds a second verification step every time you sign in.
                <span>You'll need an authenticator app like </span><span data-no-sentence-case="true">Google Authenticator, Authy or 1Password</span><span>.</span>
              </p>
              <div className="rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 p-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#2548AB]">What you'll need</p>
                <ul className="mt-2 space-y-1 text-[12px] text-gray-600 list-disc pl-4">
                  <li>An authenticator app installed on your phone.</li>
                  <li>A safe place to store backup codes (password manager, printed copy).</li>
                  <li>About 2 minutes to scan a QR code and verify a code.</li>
                </ul>
              </div>
              {error && <p className={feedbackErr}>{error}</p>}
              <div className="flex justify-end gap-2.5 pt-1">
                <button onClick={close} className={btnGhost}>Cancel</button>
                <button onClick={startSetup} disabled={loading} className={btnPrimary}>
                  {loading ? 'Starting…' : 'Continue'}
                </button>
              </div>
            </div>
          )}

          {/* Step 2: scan the real QR / setup key */}
          {step === 2 && setup && (
            <div className="space-y-3.5">
              <p className={bodyText}>Scan this QR code with your authenticator app, or paste the setup key manually:</p>
              <div className="flex justify-center py-2">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Two-factor authentication QR code"
                    className="h-44 w-44 rounded-xl border-2 border-gray-200 bg-white p-2"
                  />
                ) : (
                  <div className="flex h-44 w-44 animate-pulse items-center justify-center rounded-xl border-2 border-gray-200 bg-gray-100">
                    <span className="text-[10px] font-medium text-gray-400">Generating…</span>
                  </div>
                )}
              </div>
              <div className="rounded-xl bg-gray-50 border border-gray-200 p-2.5">
                <p className={`${helpText} font-medium mb-1`}>Or enter this key manually:</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 break-all text-[12px] font-mono font-medium text-gray-800 tracking-wider">{setup.secret}</code>
                  <button
                    onClick={() => { void navigator.clipboard.writeText(setup.secret); setSecretCopied(true); window.setTimeout(() => setSecretCopied(false), 1800); }}
                    className="shrink-0 rounded-lg border border-gray-200 bg-white p-1.5 text-gray-400 hover:text-gray-600 transition-colors"
                    aria-label="Copy setup key"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9.75a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" /></svg>
                  </button>
                </div>
                {secretCopied && <p className="mt-1 text-[10px] font-semibold text-emerald-600">Copied to clipboard.</p>}
              </div>
              <div className="flex justify-between pt-1">
                <button onClick={() => setStep(1)} className={btnGhost}>Back</button>
                <button
                  onClick={() => { setCode(['', '', '', '', '', '']); setError(''); setStep(3); window.setTimeout(() => codeInputRefs.current[0]?.focus(), 40); }}
                  className={btnPrimary}
                >
                  I've added it
                </button>
              </div>
            </div>
          )}

          {/* Step 3: verify the first code */}
          {step === 3 && (
            <div className="space-y-3.5">
              <p className={bodyText}>Enter the 6-digit code from your authenticator app:</p>
              <div className="flex justify-center gap-2 py-3">
                {code.map((digit, i) => (
                  <input
                    key={i}
                    ref={el => { codeInputRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={e => handleCodeInput(i, e.target.value)}
                    onKeyDown={e => handleCodeKeyDown(i, e)}
                    onFocus={e => e.target.select()}
                    className={`h-10 w-10 rounded-xl border-2 bg-gray-50 text-center text-[15px] font-semibold text-gray-900 transition-colors focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 ${
                      error ? 'border-red-300' : 'border-gray-200'
                    }`}
                    aria-label={`Verification code digit ${i + 1}`}
                  />
                ))}
              </div>
              {error && <p className={`text-center ${feedbackErr}`}>{error}</p>}
              <div className="flex justify-between pt-1">
                <button onClick={() => setStep(2)} className={btnGhost}>Back</button>
                <button onClick={handleVerify} disabled={loading} className={btnPrimary}>
                  {loading ? 'Verifying…' : 'Verify and enable'}
                </button>
              </div>
            </div>
          )}

          {/* Step 4: backup codes & success */}
          {step === 4 && setup && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                  <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
              </div>
              <div className="text-center">
                <h4 className="text-[13px] font-semibold text-gray-900">Two-factor authentication enabled</h4>
                <p className={`${helpText} mt-1`}>Save these backup codes in a safe place. You'll need them if you lose access to your authenticator app.</p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-[11px] font-semibold tracking-wide text-gray-500">Recovery codes</p>
                  <button
                    onClick={() => { void navigator.clipboard.writeText(setup.recovery_codes.join('\n')); setRecoveryCopied(true); window.setTimeout(() => setRecoveryCopied(false), 1800); }}
                    className="flex items-center gap-1 text-[11px] font-medium text-[#2548AB] hover:underline"
                  >
                    {recoveryCopied ? 'Copied' : 'Copy all'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {setup.recovery_codes.map((c) => (
                    <div key={c} className="rounded-lg bg-white border border-gray-200 px-2.5 py-1.5 text-center font-mono text-[11px] font-medium text-gray-700 tracking-wider">
                      {c}
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                <p className={`${helpText} text-amber-700 flex items-start gap-1.5`}>
                  <svg className="w-3.5 h-3.5 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
                  Each code can only be used once. Store them securely and don't share them with anyone.
                </p>
              </div>
              <div className="flex justify-end pt-1">
                <button onClick={() => { onComplete(); reset(); }} className={btnPrimary}>Done</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
