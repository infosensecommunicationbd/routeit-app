import React, { useEffect, useState } from 'react';
import ModalShell from '../../../../../../components/common/ModalShell';

/*
 * Confirms withdrawing a driver's account verification. Withdrawing locks
 * the driver app back to settings and support, so it earns a real dialog
 * rather than an inline button — and an optional reason, which the driver
 * receives with the notice.
 */

interface WithdrawVerificationModalProps {
  open: boolean;
  driverName: string;
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

const WithdrawVerificationModal: React.FC<WithdrawVerificationModalProps> = ({ open, driverName, isBusy = false, onCancel, onConfirm }) => {
  const [reason, setReason] = useState('');

  useEffect(() => { if (open) setReason(''); }, [open]);

  return (
    <ModalShell
      open={open}
      title="Withdraw verification?"
      subtitle={`${driverName} loses access to deliveries and is limited to settings and support until you verify them again.`}
      maxWidthClass="max-w-md"
      isBusy={isBusy}
      onClose={onCancel}
      footer={(
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-slate-600 dark:bg-transparent dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Keep verified
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onConfirm(reason.trim())}
            className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? 'Withdrawing…' : 'Withdraw verification'}
          </button>
        </>
      )}
    >
      <label className="block text-[11px] font-semibold text-gray-600 dark:text-slate-300" htmlFor="withdraw-reason">
        Reason sent to the driver
      </label>
      <input
        id="withdraw-reason"
        type="text"
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !isBusy) onConfirm(reason.trim()); }}
        placeholder="e.g. Insurance certificate has expired"
        className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-2 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-100"
      />
      <p className="mt-1.5 text-[10px] text-gray-400 dark:text-slate-500">Optional, but it tells the driver what to fix before asking again.</p>
    </ModalShell>
  );
};

export default WithdrawVerificationModal;
