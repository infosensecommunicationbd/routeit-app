import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { TwoFactorSetupResponse } from '../../../../../services/auth';
import ActionModal from '../components/ActionModal';
import type { TwoFaWizardStep } from '../types';

interface TwoFactorSetupDialogProps {
  twoFaSetup: TwoFactorSetupResponse;
  twoFaWizardStep: TwoFaWizardStep;
  setTwoFaWizardStep: React.Dispatch<React.SetStateAction<TwoFaWizardStep>>;
  twoFaCodeDigits: string[];
  setTwoFaCodeDigits: React.Dispatch<React.SetStateAction<string[]>>;
  setTwoFaWizardError: (msg: string) => void;
  twoFaWizardError: string;
  twoFaWizardLoading: boolean;
  twoFaSecretCopied: boolean;
  setTwoFaSecretCopied: React.Dispatch<React.SetStateAction<boolean>>;
  twoFaRecoveryCopied: boolean;
  setTwoFaRecoveryCopied: React.Dispatch<React.SetStateAction<boolean>>;
  twoFaCodeRefs: React.MutableRefObject<Array<HTMLInputElement | null>>;
  onClose: () => void;
  onConfirm: () => void;
  onCodeDigitChange: (index: number, value: string) => void;
  onCodeKeyDown: (index: number, event: React.KeyboardEvent<HTMLInputElement>) => void;
  onCodePaste: (event: React.ClipboardEvent<HTMLInputElement>) => void;
}

const TwoFactorSetupDialog: React.FC<TwoFactorSetupDialogProps> = ({
  twoFaSetup,
  twoFaWizardStep,
  setTwoFaWizardStep,
  twoFaCodeDigits,
  setTwoFaCodeDigits,
  setTwoFaWizardError,
  twoFaWizardError,
  twoFaWizardLoading,
  twoFaSecretCopied,
  setTwoFaSecretCopied,
  twoFaRecoveryCopied,
  setTwoFaRecoveryCopied,
  twoFaCodeRefs,
  onClose,
  onConfirm,
  onCodeDigitChange,
  onCodeKeyDown,
  onCodePaste,
}) => {
  /* Render the QR client-side so the otpauth URI — which embeds the raw
   * TOTP secret — never leaves the browser. Previously this was an
   * <img src="api.qrserver.com/...?data={otpauth_uri}">, which shipped the
   * secret to a third-party image host (their logs, browser history, any
   * proxy). Mirrors the merchant SecurityTab pattern. */
  const [qrDataUrl, setQrDataUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(twoFaSetup.otpauth_uri, { width: 200, margin: 1, color: { dark: '#1a1a2e', light: '#ffffff' } })
      .then((url) => { if (!cancelled) setQrDataUrl(url); })
      .catch(() => { if (!cancelled) setQrDataUrl(''); });
    return () => { cancelled = true; };
  }, [twoFaSetup.otpauth_uri]);

  return (
  <ActionModal
    size="md"
    title="Enable two-factor authentication"
    description={`Step ${twoFaWizardStep} of 4 — secure your account with a verification code at sign-in.`}
    onClose={onClose}
  >
    <div className="space-y-4">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((s) => (
          <div
            key={s}
            className={`h-1 flex-1 rounded-full transition-colors ${s <= twoFaWizardStep ? 'bg-[#2548AB]' : 'bg-slate-200'}`}
          />
        ))}
      </div>

      {twoFaWizardStep === 1 && (
        <div className="space-y-3">
          <p className="text-[12px] leading-5 text-slate-600">
            Two-factor authentication adds a second verification step every time you sign in. You'll need an
            authenticator app like Google Authenticator, Authy, or 1Password.
          </p>
          <div className="rounded-xl border border-[#2548AB]/20 bg-[#2548AB]/5 p-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#2548AB]">What you'll need</p>
            <ul className="mt-2 space-y-1 text-[12px] text-slate-600">
              <li>An authenticator app installed on your phone.</li>
              <li>A safe place to store backup codes (password manager, printed copy).</li>
              <li>About 2 minutes to scan a QR code and verify a code.</li>
            </ul>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setTwoFaWizardStep(2)}
              className="rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white"
              style={{ backgroundColor: 'var(--dash-accent)' }}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {twoFaWizardStep === 2 && (
        <div className="space-y-3">
          <p className="text-[12px] leading-5 text-slate-600">
            Add Routeit to your authenticator app. Open the app, choose "Add account", then either scan the QR code
            or paste the setup key manually.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">QR code</p>
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Two-factor authentication QR code"
                  className="h-40 w-40 rounded-lg border border-gray-200"
                />
              ) : (
                <div className="flex h-40 w-40 items-center justify-center rounded-lg border border-gray-200 text-[11px] text-slate-400">
                  Generating…
                </div>
              )}
            </div>
            <div className="flex flex-col gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Setup key</p>
                <div className="mt-1 flex items-center gap-2 rounded-xl border border-gray-200 bg-slate-50 p-2">
                  <code className="flex-1 break-all text-[12px] font-mono font-semibold tracking-wider text-slate-900">
                    {twoFaSetup.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(twoFaSetup.secret);
                      setTwoFaSecretCopied(true);
                      window.setTimeout(() => setTwoFaSecretCopied(false), 1800);
                    }}
                    className="shrink-0 rounded-lg border border-gray-200 bg-white p-1.5 text-slate-500 transition hover:text-slate-900"
                    aria-label="Copy setup key"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9.75a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
                    </svg>
                  </button>
                </div>
                {twoFaSecretCopied && <p className="mt-1 text-[10px] font-semibold text-emerald-600">Copied to clipboard.</p>}
              </div>
              <p className="text-[11px] leading-4 text-slate-500">
                Can't scan the QR code? Paste the setup key into your authenticator app instead.
              </p>
            </div>
          </div>
          <div className="flex justify-between gap-2">
            <button
              type="button"
              onClick={() => setTwoFaWizardStep(1)}
              className="rounded-xl border border-gray-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-gray-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                setTwoFaCodeDigits(['', '', '', '', '', '']);
                setTwoFaWizardError('');
                setTwoFaWizardStep(3);
                window.setTimeout(() => twoFaCodeRefs.current[0]?.focus(), 40);
              }}
              className="rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white"
              style={{ backgroundColor: 'var(--dash-accent)' }}
            >
              I've added it
            </button>
          </div>
        </div>
      )}

      {twoFaWizardStep === 3 && (
        <div className="space-y-3">
          <p className="text-[12px] leading-5 text-slate-600">
            Open your authenticator app and enter the 6-digit code it shows for Routeit.
          </p>
          <div className="flex justify-center gap-2 py-2">
            {twoFaCodeDigits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => { twoFaCodeRefs.current[index] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(event) => onCodeDigitChange(index, event.target.value)}
                onKeyDown={(event) => onCodeKeyDown(index, event)}
                onPaste={onCodePaste}
                onFocus={(event) => event.target.select()}
                className={`h-11 w-10 rounded-xl border-2 bg-slate-50 text-center text-[16px] font-bold text-slate-900 outline-none transition focus:border-[#2548AB] focus:bg-white focus:ring-4 focus:ring-[#2548AB]/15 ${
                  twoFaWizardError ? 'border-red-300' : 'border-gray-200'
                }`}
                aria-label={`Verification code digit ${index + 1}`}
              />
            ))}
          </div>
          {twoFaWizardError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-center text-[12px] text-red-700">{twoFaWizardError}</p>
          )}
          <div className="flex justify-between gap-2">
            <button
              type="button"
              onClick={() => setTwoFaWizardStep(2)}
              className="rounded-xl border border-gray-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-gray-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={twoFaWizardLoading}
              className="rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--dash-accent)' }}
            >
              {twoFaWizardLoading ? 'Verifying…' : 'Verify and enable'}
            </button>
          </div>
        </div>
      )}

      {twoFaWizardStep === 4 && (
        <div className="space-y-3">
          <div className="flex items-center justify-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
              <svg className="h-6 w-6 text-emerald-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div className="text-center">
            <p className="text-[14px] font-black tracking-tight text-slate-900">You're all set</p>
            <p className="mt-1 text-[12px] leading-5 text-slate-500">
              Save these backup codes somewhere safe. You'll need them if you lose access to your authenticator app.
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-slate-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Backup codes</p>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(twoFaSetup.recovery_codes.join('\n'));
                  setTwoFaRecoveryCopied(true);
                  window.setTimeout(() => setTwoFaRecoveryCopied(false), 1800);
                }}
                className="text-[11px] font-semibold text-[#2548AB] hover:underline"
              >
                {twoFaRecoveryCopied ? 'Copied' : 'Copy all'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {twoFaSetup.recovery_codes.map((code) => (
                <div
                  key={code}
                  className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-center font-mono text-[11px] font-semibold tracking-wider text-slate-700"
                >
                  {code}
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-700">
            Each backup code works only once. Don't share them with anyone.
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white"
              style={{ backgroundColor: 'var(--dash-accent)' }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  </ActionModal>
  );
};

export default TwoFactorSetupDialog;
