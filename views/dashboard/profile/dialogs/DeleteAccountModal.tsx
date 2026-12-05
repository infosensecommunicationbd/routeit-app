import React, { useState } from 'react';
import { getAuthSession, deleteAccount, clearAuthSession, parseDeleteAccountError, type DeleteAccountErrors } from '../../../../services/auth';
import { detectDomain } from '../../../../services/tenant';
import RequiredMark from '../../../../components/common/RequiredMark';
import TypedConfirmationField, { isConfirmationTyped } from '../../../../components/common/TypedConfirmationField';
import { DELETE_ACCOUNT_WARNING } from '../../../../components/common/deleteAccountCopy';
import { inputCls, labelCls, btnOutline, btnDanger, feedbackErr } from '../constants';

export const DeleteAccountModal: React.FC<{
  show: boolean;
  deletePassword: string;
  setDeletePassword: (v: string) => void;
  deleteConfirmation: string;
  setDeleteConfirmation: (v: string) => void;
  deleteLoading: boolean;
  setDeleteLoading: (v: boolean) => void;
  deleteError: string;
  setDeleteError: (v: string) => void;
  onClose: () => void;
}> = ({
  show,
  deletePassword,
  setDeletePassword,
  deleteConfirmation,
  setDeleteConfirmation,
  deleteLoading,
  setDeleteLoading,
  deleteError,
  setDeleteError,
  onClose,
}) => {
  // Per-field server errors stay local to the modal — the parent only owns
  // the dialog-level message line.
  const [fieldErrors, setFieldErrors] = useState<Pick<DeleteAccountErrors, 'password' | 'confirmation'>>({});
  if (!show) return null;

  const canDelete = !deleteLoading && deletePassword.length > 0 && isConfirmationTyped(deleteConfirmation);
  const passwordErrored = Boolean(fieldErrors.password);

  const handleDelete = async () => {
    if (!canDelete) return;
    const authSession = getAuthSession();
    if (!authSession) return;
    setDeleteLoading(true);
    setDeleteError('');
    setFieldErrors({});
    try {
      const domain = detectDomain();
      const context = domain.isTenantDomain ? 'tenant' : 'platform';
      await deleteAccount(authSession.token, deletePassword, deleteConfirmation, context);
      clearAuthSession();
      window.location.assign('/');
    } catch (err) {
      const parsed = parseDeleteAccountError(err, 'Failed to delete account.');
      setDeleteError(parsed.message);
      setFieldErrors({ password: parsed.password, confirmation: parsed.confirmation });
    } finally {
      setDeleteLoading(false);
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
        <h3 className="text-center text-[13px] font-semibold text-gray-900 mb-1.5">Delete your account?</h3>
        <p className="text-center text-xs leading-5 text-gray-500 mb-4">{DELETE_ACCOUNT_WARNING}</p>
        <div className="mb-3">
          <label htmlFor="merchant-delete-password" className={labelCls}>Password<RequiredMark /></label>
          <input
            id="merchant-delete-password"
            type="password"
            value={deletePassword}
            onChange={e => { setDeletePassword(e.target.value); setDeleteError(''); setFieldErrors((prev) => ({ ...prev, password: undefined })); }}
            placeholder="Enter your password"
            required
            autoComplete="current-password"
            aria-invalid={passwordErrored || undefined}
            className={`${inputCls}${passwordErrored ? ' border-red-300 focus:border-red-400 focus:ring-red-200' : ''}`}
          />
          {fieldErrors.password && <p className={`mt-1.5 ${feedbackErr}`}>{fieldErrors.password}</p>}
        </div>
        <div className="mb-4">
          <TypedConfirmationField
            id="merchant-delete-confirmation"
            value={deleteConfirmation}
            onChange={(v) => { setDeleteConfirmation(v); setDeleteError(''); setFieldErrors((prev) => ({ ...prev, confirmation: undefined })); }}
            error={fieldErrors.confirmation}
            disabled={deleteLoading}
            labelClass={labelCls}
            inputClass={inputCls}
          />
        </div>
        {deleteError && <p className={`mb-4 ${feedbackErr}`}>{deleteError}</p>}
        <div className="flex gap-2.5">
          <button onClick={onClose} disabled={deleteLoading} className={`flex-1 ${btnOutline}`}>Cancel</button>
          <button
            onClick={() => void handleDelete()}
            disabled={!canDelete}
            className={`flex-1 ${btnDanger} disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {deleteLoading ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      </div>
    </div>
  );
};
