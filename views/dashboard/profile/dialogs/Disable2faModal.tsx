import React, { useState } from 'react';
import { btnOutline, btnDanger, inputCls, labelCls, feedbackErr } from '../constants';
import { disableTwoFactor } from '../../../../services/auth';

/**
 * Disable 2FA — now a real, password-re-authenticated server call. Previously
 * `onDisable` just flipped local state, so a merchant could "disable" 2FA
 * client-side while the server kept enforcing it (or vice-versa). It collects
 * the account password and calls `disableTwoFactor`; `onDisable` only fires
 * once the server confirms.
 */
export const Disable2faModal: React.FC<{
  show: boolean;
  token: string | null;
  context: 'tenant' | 'platform';
  onClose: () => void;
  onDisable: () => void;
}> = ({ show, token, context, onClose, onDisable }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!show) return null;

  const close = () => { setPassword(''); setError(''); setLoading(false); onClose(); };

  const handleDisable = async () => {
    if (!token) { setError('Not authenticated. Please log in again.'); return; }
    if (!password) { setError('Enter your password to confirm.'); return; }
    setLoading(true);
    setError('');
    try {
      await disableTwoFactor(token, password, context);
      onDisable();
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not disable two-factor authentication.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-center mb-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-100">
            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
          </div>
        </div>
        <h3 className="text-center text-[13px] font-semibold text-gray-900 mb-1.5">Disable two-factor authentication?</h3>
        <p className="text-center text-xs text-gray-400 mb-4">This will make your account less secure. You'll no longer need a verification code to sign in. Enter your password to confirm.</p>
        <div className="mb-3">
          <label className={labelCls}>Password</label>
          <input
            type="password"
            value={password}
            onChange={e => { setPassword(e.target.value); setError(''); }}
            onKeyDown={e => { if (e.key === 'Enter') void handleDisable(); }}
            placeholder="Enter your account password"
            className={inputCls}
            autoFocus
          />
          {error && <p className={`mt-1.5 ${feedbackErr}`}>{error}</p>}
        </div>
        <div className="flex gap-2.5">
          <button onClick={close} disabled={loading} className={`flex-1 ${btnOutline}`}>Keep enabled</button>
          <button onClick={handleDisable} disabled={loading} className={`flex-1 ${btnDanger}`}>
            {loading ? 'Disabling…' : 'Disable 2FA'}
          </button>
        </div>
      </div>
    </div>
  );
};
