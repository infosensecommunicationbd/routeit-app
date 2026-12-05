import React from 'react';
import RequiredMark from '../../../../../components/common/RequiredMark';
import TypedConfirmationField, { isConfirmationTyped } from '../../../../../components/common/TypedConfirmationField';
import { DELETE_ACCOUNT_WARNING } from '../../../../../components/common/deleteAccountCopy';
import type { DeleteAccountErrors } from '../../../../../services/auth';

interface Props {
  open: boolean;
  password: string;
  setPassword: React.Dispatch<React.SetStateAction<string>>;
  passwordVisible: boolean;
  setPasswordVisible: React.Dispatch<React.SetStateAction<boolean>>;
  confirmation: string;
  setConfirmation: React.Dispatch<React.SetStateAction<string>>;
  loading: boolean;
  /** Dialog-level `message` plus per-field server errors. */
  error: DeleteAccountErrors | null;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

const LABEL_CLASS = 'block text-[11px] font-semibold text-gray-700 mb-1.5';
const INPUT_CLASS = 'w-full px-3.5 py-2 bg-white border rounded-lg text-[12px] focus:outline-none focus:ring-2';

const DeleteAccountModal: React.FC<Props> = ({
  open,
  password,
  setPassword,
  passwordVisible,
  setPasswordVisible,
  confirmation,
  setConfirmation,
  loading,
  error,
  onClose,
  onConfirm,
}) => {
  if (!open) return null;
  const canDelete = !loading && password.length > 0 && isConfirmationTyped(confirmation);
  const passwordErrored = Boolean(error?.password);

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2100] flex items-center justify-center p-4"
      onClick={() => !loading && onClose()}
    >
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="bg-red-50/60 border-b border-red-100 px-5 py-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-red-500">Account action</p>
          <h3 className="mt-1 text-[15px] font-bold text-gray-900">Delete account</h3>
          <p className="mt-1 text-[12px] text-gray-600">Permanent action. Confirm with your password.</p>
        </div>
        <div className="px-5 pt-4 pb-5 space-y-3">
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium leading-4 text-red-700">
            {DELETE_ACCOUNT_WARNING}
          </div>
          <div>
            <label htmlFor="driver-delete-password" className={LABEL_CLASS}>Confirm with password<RequiredMark /></label>
            <div className="relative">
              <input
                id="driver-delete-password"
                type={passwordVisible ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                required
                autoComplete="current-password"
                aria-invalid={passwordErrored || undefined}
                className={`${INPUT_CLASS} pr-10 ${passwordErrored ? 'border-red-300 focus:ring-red-200 focus:border-red-400' : 'border-gray-200 focus:ring-red-200 focus:border-red-300'}`}
              />
              <button
                type="button"
                onClick={() => setPasswordVisible((v) => !v)}
                aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
              >
                {passwordVisible ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12c1.292 4.338 5.31 7.5 10.066 7.5.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                )}
              </button>
            </div>
            {error?.password && <p className="mt-1 text-[10px] text-red-500">{error.password}</p>}
          </div>
          {/* The word to type is a literal ("DELETE"), so this block is kept out
              of the sentence-case pass — otherwise the label reads "Type delete"
              and the placeholder "Delete" while only "DELETE" unlocks the button.
              Typing is upper-cased as it arrives, so "delete" works too and the
              exact word is what is checked and sent. */}
          <div data-no-sentence-case="true">
            <TypedConfirmationField
              id="driver-delete-confirmation"
              value={confirmation}
              onChange={(value) => setConfirmation(value.toUpperCase())}
              error={error?.confirmation}
              disabled={loading}
              labelClass={LABEL_CLASS}
              inputClass={INPUT_CLASS}
            />
          </div>
          {error?.message && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">{error.message}</div>
          )}
        </div>
        <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-end gap-2 bg-gray-50">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-white transition-all disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => void onConfirm()}
            disabled={!canDelete}
            className="px-4 py-2 text-[12px] font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteAccountModal;
