import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  confirmTwoFactor,
  disableTwoFactor,
  setupTwoFactor,
  type TwoFactorSetupResponse,
} from '../../../../services/auth';

/* ------------------------------------------------------------------ */
/*  Setup modal - three steps:                                          */
/*  1) Hit /auth/2fa/setup, show the secret + provisioning URI         */
/*  2) Capture a 6-digit code, hit /auth/2fa/confirm                    */
/*  3) Show one-time recovery codes                                     */
/* ------------------------------------------------------------------ */

interface SetupProps {
  open: boolean;
  token: string;
  context?: 'tenant' | 'platform';
  onClose: () => void;
  onEnabled: () => void;
}

const Step: React.FC<{ n: number; label: string; active: boolean; done: boolean }> = ({ n, label, active, done }) => (
  <div className="flex items-center gap-2">
    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
      done ? 'bg-emerald-500 text-white' : active ? 'bg-[#2548AB] text-white' : 'bg-gray-200 text-gray-500'
    }`}>
      {done ? (
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
      ) : n}
    </div>
    <span className={`text-[11px] font-medium ${active || done ? 'text-gray-900' : 'text-gray-400'}`}>{label}</span>
  </div>
);

export const TwoFactorSetupModal: React.FC<SetupProps> = ({ open, token, context, onClose, onEnabled }) => {
  const ctx: 'tenant' | 'platform' = context ?? 'tenant';
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [setup, setSetup] = useState<TwoFactorSetupResponse | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secretCopied, setSecretCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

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

  // Kick off enrollment as soon as the modal opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setStep(1);
    setSetup(null);
    setCode('');
    setError(null);
    setLoading(true);
    setupTwoFactor(token, ctx)
      .then((data) => { if (!cancelled) setSetup(data); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to start 2FA setup.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, token, ctx]);

  if (!open) return null;

  const handleVerify = async () => {
    if (!code.trim() || code.trim().length < 6) {
      setError('Enter the 6-digit code from your authenticator.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await confirmTwoFactor(token, code.trim(), ctx);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopySecret = async () => {
    if (!setup?.secret) return;
    try {
      await navigator.clipboard.writeText(setup.secret);
      setSecretCopied(true);
      setTimeout(() => setSecretCopied(false), 2000);
    } catch { /* ignore - user can read & paste manually */ }
  };

  const handleFinish = () => {
    onEnabled();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[2100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2548AB]">Account security</p>
              <h3 className="mt-1 text-[15px] font-bold text-gray-900">Set up two-factor authentication</h3>
            </div>
            {step !== 3 && (
              <button onClick={onClose} disabled={loading} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 disabled:opacity-50">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            )}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <Step n={1} label="Scan code" active={step === 1} done={step > 1} />
            <div className="h-px flex-1 bg-gray-200" />
            <Step n={2} label="Verify" active={step === 2} done={step > 2} />
            <div className="h-px flex-1 bg-gray-200" />
            <Step n={3} label="Backup codes" active={step === 3} done={false} />
          </div>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-700">
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <p className="text-[12px] text-gray-700">
                Open your authenticator app (Google Authenticator, Authy, 1Password, etc.) and add a new account. Either scan the QR data or paste the secret below.
              </p>
              {loading || !setup ? (
                <p className="text-[12px] text-gray-500 italic">Generating secret…</p>
              ) : (
                <>
                  <div className="flex justify-center">
                    <div className="flex h-44 w-44 items-center justify-center rounded-xl border border-gray-200 bg-white p-2">
                      {qrDataUrl ? (
                        <img src={qrDataUrl} alt="Two-factor authentication QR code" className="h-full w-full object-contain" />
                      ) : (
                        <div className="flex h-full w-full animate-pulse items-center justify-center rounded-lg bg-gray-100">
                          <span className="text-[10px] font-medium text-gray-400">Generating…</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-2">
                    <p className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">Secret key</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-[13px] font-mono text-gray-900 break-all bg-white border border-gray-200 rounded px-2.5 py-1.5">{setup.secret}</code>
                      <button onClick={() => void handleCopySecret()} className="px-2.5 py-1.5 text-[11px] font-semibold text-[#2548AB] border border-[#2548AB]/30 rounded hover:bg-[#2548AB]/5">
                        {secretCopied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase mt-3">otpauth URI</p>
                    <code className="block text-[10px] font-mono text-gray-700 break-all bg-white border border-gray-200 rounded px-2.5 py-1.5">{setup.otpauth_uri}</code>
                    <p className="text-[10px] text-gray-500">Most apps can paste the URI directly. Otherwise enter the secret manually.</p>
                  </div>
                  <div className="flex justify-end pt-1">
                    <button onClick={() => setStep(2)} className="px-4 py-2 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1a3278]">
                      I've added it
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <p className="text-[12px] text-gray-700">
                Enter the current 6-digit code shown in your authenticator app to finish enabling 2FA.
              </p>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d*"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                autoFocus
                className="w-full px-4 py-3 text-center text-[20px] tracking-[0.4em] font-mono bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]"
              />
              <div className="flex items-center justify-between pt-1">
                <button onClick={() => { setStep(1); setError(null); setCode(''); }} className="px-3 py-2 text-[12px] font-medium text-gray-600 hover:text-gray-900">
                  ← Back
                </button>
                <button onClick={() => void handleVerify()} disabled={loading || code.length < 6} className="px-4 py-2 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1a3278] disabled:opacity-60">
                  {loading ? 'Verifying…' : 'Verify & enable'}
                </button>
              </div>
            </div>
          )}

          {step === 3 && setup && (
            <div className="space-y-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 flex items-start gap-2.5">
                <svg className="w-4 h-4 text-emerald-600 shrink-0 mt-px" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                <div>
                  <p className="text-[12px] font-bold text-emerald-800">Two-factor authentication enabled</p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">You'll be asked for a code at your next sign-in.</p>
                </div>
              </div>
              <p className="text-[12px] text-gray-700">
                Save these <span className="font-bold">recovery codes</span> somewhere safe. Each one can be used once if you lose access to your authenticator app.
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                {setup.recovery_codes.map((rc) => (
                  <code key={rc} className="text-[12px] font-mono text-gray-900 bg-white border border-amber-200 rounded px-2 py-1 text-center select-all">
                    {rc}
                  </code>
                ))}
              </div>
              <button
                onClick={() => {
                  void navigator.clipboard?.writeText(setup.recovery_codes.join('\n'));
                  setSecretCopied(true);
                  setTimeout(() => setSecretCopied(false), 2000);
                }}
                className="w-full px-3 py-2 text-[12px] font-medium text-[#2548AB] border border-[#2548AB]/30 rounded-lg hover:bg-[#2548AB]/5"
              >
                {secretCopied ? 'Copied to clipboard' : 'Copy all codes'}
              </button>
              <div className="flex justify-end pt-1">
                <button onClick={handleFinish} className="px-4 py-2 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1a3278]">
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Disable modal - password confirmation required.                     */
/* ------------------------------------------------------------------ */

interface DisableProps {
  open: boolean;
  token: string;
  context?: 'tenant' | 'platform';
  onClose: () => void;
  onDisabled: () => void;
}

export const TwoFactorDisableModal: React.FC<DisableProps> = ({ open, token, context, onClose, onDisabled }) => {
  const ctx: 'tenant' | 'platform' = context ?? 'tenant';
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setShowPassword(false);
    setError(null);
    setTimeout(() => passwordRef.current?.focus(), 50);
  }, [open]);

  if (!open) return null;

  const handleDisable = async () => {
    if (!password) {
      setError('Enter your password to disable 2FA.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await disableTwoFactor(token, password, ctx);
      onDisabled();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disable 2FA.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="bg-amber-50/60 border-b border-amber-100 px-5 py-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-700">Account security</p>
          <h3 className="mt-1 text-[15px] font-bold text-gray-900">Disable two-factor authentication</h3>
          <p className="mt-1 text-[12px] text-gray-600">Your account will be less secure without 2FA.</p>
        </div>
        <div className="p-5 space-y-3">
          <div>
            <label className="block text-[11px] font-semibold text-gray-700 mb-1.5">Confirm with password</label>
            <div className="relative">
              <input
                ref={passwordRef}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 pr-10 bg-white border border-gray-200 rounded-lg text-[12px] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
              >
                {showPassword ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12c1.292 4.338 5.31 7.5 10.066 7.5.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                )}
              </button>
            </div>
          </div>
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">{error}</div>
          )}
        </div>
        <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-end gap-2 bg-gray-50">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => void handleDisable()}
            disabled={loading}
            className="px-4 py-2 text-[12px] font-semibold text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-60"
          >
            {loading ? 'Disabling…' : 'Disable 2FA'}
          </button>
        </div>
      </div>
    </div>
  );
};
