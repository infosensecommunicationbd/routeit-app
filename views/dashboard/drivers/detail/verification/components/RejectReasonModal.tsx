import React, { useEffect, useState } from 'react';
import ModalShell from '../../../../../../components/common/ModalShell';
import RequiredMark from '../../../../../../components/common/RequiredMark';

/*
 * Collects the reason behind a rejection — a document, a vehicle photo or
 * the vehicle itself. One dialog for all three so the driver always gets
 * the same shape of message, and the API's "reason required" rule is met
 * before the request is sent.
 */

interface RejectReasonModalProps {
  open: boolean;
  /** What is being rejected, e.g. "License" or "Vehicle photo". */
  subject: string;
  /** A consequence the merchant should see before confirming, when there
   *  is one (e.g. rejecting evidence of a driver who is live and working). */
  warning?: string;
  placeholder?: string;
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

/** "National ID" → "national ID", "Vehicle photo" → "vehicle photo": drop the
 *  label's leading capital for mid-sentence use but leave acronyms alone. */
const midSentence = (label: string) => label.replace(/\b[A-Z][a-z]+\b/g, (word) => word.toLowerCase());

const RejectReasonModal: React.FC<RejectReasonModalProps> = ({ open, subject, warning, placeholder, isBusy = false, onCancel, onConfirm }) => {
  const [reason, setReason] = useState('');
  const subjectText = midSentence(subject);

  useEffect(() => { if (open) setReason(''); }, [open]);

  const canSubmit = reason.trim().length > 0 && !isBusy;

  return (
    <ModalShell
      open={open}
      title={`Reject ${subjectText}`}
      subtitle="The driver is told what to fix and asked to resubmit."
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
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onConfirm(reason.trim())}
            className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? 'Rejecting…' : `Reject ${subjectText}`}
          </button>
        </>
      )}
    >
      {warning && (
        <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          {warning}
        </p>
      )}
      <label className="block text-[11px] font-semibold text-gray-600 dark:text-slate-300" htmlFor="reject-reason">
        Reason sent to the driver<RequiredMark />
      </label>
      <textarea
        id="reject-reason"
        autoFocus
        rows={3}
        required
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canSubmit) onConfirm(reason.trim()); }}
        placeholder={placeholder ?? 'e.g. The photo is blurry — please retake it in daylight'}
        className="mt-1.5 w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-100"
      />
      <p className="mt-1.5 text-[10px] text-gray-400 dark:text-slate-500">Be specific — this is the only guidance the driver gets.</p>
    </ModalShell>
  );
};

export default RejectReasonModal;
