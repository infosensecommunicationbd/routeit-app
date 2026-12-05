import React from 'react';
import ActionModal from '../components/ActionModal';
import PasswordField from '../../../../../components/common/PasswordField';
import TypedConfirmationField, { isConfirmationTyped } from '../../../../../components/common/TypedConfirmationField';
import { DELETE_ACCOUNT_WARNING } from '../../../../../components/common/deleteAccountCopy';
import type { DeleteAccountErrors } from '../../../../../services/auth';

interface DeleteAccountDialogProps {
  deletePassword: string;
  setDeletePassword: (value: string) => void;
  deleteConfirmation: string;
  setDeleteConfirmation: (value: string) => void;
  /** Dialog-level `message` plus per-field server errors. */
  deleteError: DeleteAccountErrors | null;
  deleteLoading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Class overrides so the shared PasswordField matches this dialog's chrome
 *  (rounded-xl inputs, uppercase micro-labels). The component appends its own
 *  border + focus-state classes on top of these. */
const LABEL_CLASS = 'mb-2 block text-[11px] font-black uppercase tracking-[0.18em] text-slate-400';
const INPUT_CLASS = 'w-full rounded-xl border px-3.5 py-2.5 text-[13px] bg-white text-slate-900 outline-none transition focus:ring-4';

const DeleteAccountDialog: React.FC<DeleteAccountDialogProps> = ({
  deletePassword,
  setDeletePassword,
  deleteConfirmation,
  setDeleteConfirmation,
  deleteError,
  deleteLoading,
  onClose,
  onConfirm,
}) => {
  const canDelete = !deleteLoading && deletePassword.length > 0 && isConfirmationTyped(deleteConfirmation);

  return (
    <ActionModal size="sm" title="Delete account" description="Permanent action. Confirm with your password." accent="red" onClose={onClose}>
      <div className="space-y-3">
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] leading-5 text-red-700">
          {DELETE_ACCOUNT_WARNING}
        </div>
        <PasswordField
          label="Confirm with password"
          required
          autoComplete="current-password"
          value={deletePassword}
          onChange={setDeletePassword}
          error={deleteError?.password}
          labelClass={LABEL_CLASS}
          inputClass={INPUT_CLASS}
        />
        <TypedConfirmationField
          value={deleteConfirmation}
          onChange={setDeleteConfirmation}
          error={deleteError?.confirmation}
          disabled={deleteLoading}
          labelClass={LABEL_CLASS}
          inputClass={INPUT_CLASS}
        />
        {deleteError?.message && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{deleteError.message}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-xl border border-gray-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-gray-50">Cancel</button>
          <button type="button" onClick={onConfirm} disabled={!canDelete} className="rounded-xl bg-red-600 px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-70">
            {deleteLoading ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      </div>
    </ActionModal>
  );
};

export default DeleteAccountDialog;
