import React from 'react';
import ActionModal from '../components/ActionModal';
import PasswordField from '../../../../../components/common/PasswordField';

interface PasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface ChangePasswordDialogProps {
  passwordForm: PasswordForm;
  setPasswordForm: React.Dispatch<React.SetStateAction<PasswordForm>>;
  passwordError: string;
  passwordMessage: string;
  passwordLoading: boolean;
  onClose: () => void;
  onSubmit: () => void;
}

/** Class overrides so the shared PasswordField matches this dialog's chrome
 *  (rounded-2xl inputs, uppercase micro-labels). The component appends its own
 *  border + focus-state classes on top of these. */
const LABEL_CLASS = 'mb-2 block text-[11px] font-black uppercase tracking-[0.18em] text-slate-400';
const INPUT_CLASS = 'w-full rounded-2xl border px-4 py-3 text-sm bg-white text-slate-900 outline-none transition focus:ring-4';

const ChangePasswordDialog: React.FC<ChangePasswordDialogProps> = ({
  passwordForm,
  setPasswordForm,
  passwordError,
  passwordMessage,
  passwordLoading,
  onClose,
  onSubmit,
}) => (
  <ActionModal size="sm" title="Change password" description="Use your current password, then set a strong new one." onClose={onClose}>
    <div className="space-y-3">
      <PasswordField
        label="Current password"
        required
        autoComplete="current-password"
        value={passwordForm.currentPassword}
        onChange={(value) => setPasswordForm((prev) => ({ ...prev, currentPassword: value }))}
        labelClass={LABEL_CLASS}
        inputClass={INPUT_CLASS}
      />
      <PasswordField
        label="New password"
        required
        autoComplete="new-password"
        value={passwordForm.newPassword}
        onChange={(value) => setPasswordForm((prev) => ({ ...prev, newPassword: value }))}
        labelClass={LABEL_CLASS}
        inputClass={INPUT_CLASS}
      />
      <PasswordField
        label="Confirm new password"
        required
        autoComplete="new-password"
        value={passwordForm.confirmPassword}
        onChange={(value) => setPasswordForm((prev) => ({ ...prev, confirmPassword: value }))}
        labelClass={LABEL_CLASS}
        inputClass={INPUT_CLASS}
      />
      {passwordError && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{passwordError}</p>}
      {passwordMessage && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-700">{passwordMessage}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className="rounded-xl border border-gray-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-gray-50">Cancel</button>
        <button type="button" onClick={onSubmit} disabled={passwordLoading} className="rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-70" style={{ backgroundColor: 'var(--dash-accent)' }}>
          {passwordLoading ? 'Saving…' : 'Save new password'}
        </button>
      </div>
    </div>
  </ActionModal>
);

export default ChangePasswordDialog;
