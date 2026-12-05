import React, { useEffect, useRef, useState } from 'react';
import { challengeTwoFactor, type TenantAuthPayload } from '../../services/auth';

/**
 * Modal that appears after the initial login response carries
 * `requires_2fa: true`. Captures a 6-digit TOTP code (or a one-time
 * recovery code) and exchanges the short-lived challenge token for the
 * real session payload. Used by all three login pages — tenant
 * customer/driver, tenant merchant, and platform — so the 2FA UX stays
 * consistent across them.
 */
interface Props {
  open: boolean;
  challengeToken: string;
  context: 'tenant' | 'platform';
  /** Required for tenant context — sets the X-Tenant-Domain header. */
  tenantDomain?: string;
  /** When the user verifies, the parent receives the full session payload
   *  and is responsible for persisting + redirecting. */
  onVerified: (payload: TenantAuthPayload | unknown) => void;
  onCancel: () => void;
}

export const TwoFactorChallengePrompt: React.FC<Props> = ({
  open,
  challengeToken,
  context,
  tenantDomain,
  onVerified,
  onCancel,
}) => {
  const [mode, setMode] = useState<'code' | 'recovery'>('code');
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setMode('code');
      setCode('');
      setRecoveryCode('');
      setError(null);
      setTimeout(() => codeRef.current?.focus(), 50);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async () => {
    setError(null);
    if (mode === 'code' && (!code.trim() || code.trim().length < 6)) {
      setError('Enter the 6-digit code from your authenticator.');
      return;
    }
    if (mode === 'recovery' && !recoveryCode.trim()) {
      setError('Enter one of your recovery codes.');
      return;
    }
    setLoading(true);
    try {
      const payload = await challengeTwoFactor(
        challengeToken,
        mode === 'code' ? { code: code.trim() } : { recovery_code: recoveryCode.trim() },
        context,
        tenantDomain,
      );
      onVerified(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2200] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2548AB]">Account security</p>
          <h3 className="mt-1 text-[15px] font-bold text-gray-900">Two-factor verification</h3>
          <p className="mt-1 text-[12px] text-gray-600">
            {mode === 'code'
              ? 'Open your authenticator app and enter the current 6-digit code.'
              : 'Enter one of the one-time recovery codes you saved during 2FA setup.'}
          </p>
        </div>

        <div className="p-5 space-y-3">
          {mode === 'code' ? (
            <input
              ref={codeRef}
              type="text"
              inputMode="numeric"
              pattern="\d*"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              onKeyDown={(e) => { if (e.key === 'Enter') void handleSubmit(); }}
              placeholder="123456"
              className="w-full px-4 py-3 text-center text-[20px] tracking-[0.4em] font-mono bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]"
            />
          ) : (
            <input
              type="text"
              value={recoveryCode}
              onChange={(e) => setRecoveryCode(e.target.value.toLowerCase())}
              onKeyDown={(e) => { if (e.key === 'Enter') void handleSubmit(); }}
              placeholder="abcd-1234"
              className="w-full px-4 py-3 text-center text-[16px] tracking-wider font-mono bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]"
            />
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">{error}</div>
          )}

          <button
            type="button"
            onClick={() => { setMode((m) => m === 'code' ? 'recovery' : 'code'); setError(null); }}
            className="w-full text-center text-[11px] font-medium text-[#2548AB] hover:text-[#1a3278]"
          >
            {mode === 'code' ? 'Lost your authenticator? Use a recovery code' : 'Use authenticator code instead'}
          </button>
        </div>

        <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-end gap-2 bg-gray-50">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => void handleSubmit()}
            disabled={loading || (mode === 'code' && code.length < 6) || (mode === 'recovery' && !recoveryCode.trim())}
            className="px-4 py-2 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1a3278] disabled:opacity-60"
          >
            {loading ? 'Verifying…' : 'Verify'}
          </button>
        </div>
      </div>
    </div>
  );
};
