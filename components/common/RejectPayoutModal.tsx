import React, { useEffect, useState } from 'react';

interface RejectPayoutModalProps {
  open: boolean;
  /** Caller-built context line (driver + amount, or a batch summary). Rendered
   *  ahead of the shared "driver sees this reason" sentence. */
  subtitle: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

/**
 * Shared "reject payout request with reason" modal used by both the merchant
 * payouts view and the platform-admin payouts view. The caller builds the
 * `subtitle` and owns the confirm handler; the modal keeps the reason state,
 * closes on Escape, and disables confirm until a reason is entered.
 */
const RejectPayoutModal: React.FC<RejectPayoutModalProps> = ({ open, subtitle, busy, onClose, onConfirm }) => {
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="mx-4 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-bold text-gray-900 dark:text-white">Reject payout request</h3>
        <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">
          {subtitle} The driver sees this reason on their Earnings page.
        </p>
        <label className="mt-4 block text-[11px] font-semibold tracking-wide text-gray-800 dark:text-slate-200">Rejection reason</label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder="e.g. Pending balance no longer covers this amount."
          className="mt-1.5 w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 text-[12px] text-gray-900 focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          autoFocus
        />
        <div className="mt-5 flex items-center gap-2">
          <button onClick={onClose} className="flex-1 rounded-lg px-4 py-2 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button
            onClick={() => onConfirm(reason.trim())}
            disabled={busy || reason.trim() === ''}
            className="flex-1 rounded-lg bg-rose-600 px-4 py-2 text-[12px] font-medium text-white shadow-sm transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Rejecting…' : 'Reject & notify'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RejectPayoutModal;
