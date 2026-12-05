import React from 'react';
import ActionModal from '../components/ActionModal';
import PasswordField from '../../../../../components/common/PasswordField';

interface DisableTwoFactorDialogProps {
  disableTwoFaPassword: string;
  setDisableTwoFaPassword: (value: string) => void;
  disableTwoFaError: string;
  disableTwoFaLoading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Class overrides so the shared PasswordField matches this dialog's chrome
 *  (rounded-xl inputs, uppercase micro-labels). The component appends its own
 *  border + focus-state classes on top of these. */
const LABEL_CLASS = 'mb-2 block text-[11px] font-black uppercase tracking-[0.18em] text-slate-400';
const INPUT_CLASS = 'w-full rounded-xl border px-3.5 py-2.5 text-[13px] bg-white text-slate-900 outline-none transition focus:ring-4';

const DisableTwoFactorDialog: React.FC<DisableTwoFactorDialogProps> = ({
  disableTwoFaPassword,
  setDisableTwoFaPassword,
  disableTwoFaError,
  disableTwoFaLoading,
  onClose,
  onConfirm,
}) => (
  <ActionModal
    size="xs"
    title="Disable two-factor authentication"
    description="This will make your account less secure. Confirm with your current password."
    accent="red"
    onClose={onClose}
  >
    <div className="space-y-3">
      <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
        You'll be able to sign in with just your password again.
      </div>
      <PasswordField
        label="Current password"
        required
        autoComplete="current-password"
        value={disableTwoFaPassword}
        onChange={setDisableTwoFaPassword}
        labelClass={LABEL_CLASS}
        inputClass={INPUT_CLASS}
      />
      {disableTwoFaError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{disableTwoFaError}</p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className="rounded-xl border border-gray-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-gray-50">
          Keep enabled
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={disableTwoFaLoading}
          className="rounded-xl bg-red-600 px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {disableTwoFaLoading ? 'Disabling…' : 'Disable 2FA'}
        </button>
      </div>
    </div>
  </ActionModal>
);

export default DisableTwoFactorDialog;
