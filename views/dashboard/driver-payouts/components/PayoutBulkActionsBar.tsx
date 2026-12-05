import React from 'react';
import type { MerchantPayoutRequest } from '../../../../services/driverPayouts';
import { isSettled } from './helpers';

/**
 * Blue bulk-action bar for the payouts table — mirrors the Orders
 * BulkActionsBar. Active-view actions are enabled only when EVERY selected
 * row sits in the legal source status (so a mixed selection can't half-apply
 * an action). Approve/Reject/Mark-paid fan out over the existing per-id
 * endpoints; Archive/Restore/Delete-forever use the bulk endpoints.
 */
export const PayoutBulkActionsBar: React.FC<{
  selected: MerchantPayoutRequest[];
  trashView: boolean;
  busy?: boolean;
  onApprove: () => void;
  onReject: () => void;
  onMarkPaid: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDeleteForever: () => void;
  onClearSelection: () => void;
}> = ({ selected, trashView, busy, onApprove, onReject, onMarkPaid, onArchive, onRestore, onDeleteForever, onClearSelection }) => {
  const count = selected.length;
  const allPending = count > 0 && selected.every((r) => r.status === 'Pending');
  const allProcessing = count > 0 && selected.every((r) => r.status === 'Processing');
  const allSettled = count > 0 && selected.every(isSettled);

  return (
    <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-4 flex items-center gap-3 flex-wrap shadow-lg">
      <span className="text-[12px] font-semibold" data-no-sentence-case="true">{count} selected</span>
      <div className="hidden sm:block w-px h-5 bg-white/20" />
      {trashView ? (
        <>
          <button onClick={onRestore} disabled={busy} className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">Restore</button>
          <button onClick={onDeleteForever} disabled={busy} className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>
            Delete forever
          </button>
        </>
      ) : (
        <>
          <button
            onClick={onApprove}
            disabled={!allPending || busy}
            title={allPending ? undefined : 'Select only pending requests to approve'}
            className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/15"
          >Approve</button>
          <button
            onClick={onReject}
            disabled={!allPending || busy}
            title={allPending ? undefined : 'Select only pending requests to reject'}
            className="px-3 py-1 text-[11px] font-medium bg-rose-500/80 rounded-lg hover:bg-rose-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-rose-500/80"
          >Reject</button>
          <button
            onClick={onMarkPaid}
            disabled={!allProcessing || busy}
            title={allProcessing ? undefined : 'Select only processing requests to mark paid'}
            className="px-3 py-1 text-[11px] font-medium bg-emerald-500/80 rounded-lg hover:bg-emerald-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-emerald-500/80"
          >Mark paid</button>
          <button
            onClick={onArchive}
            disabled={!allSettled || busy}
            title={allSettled ? undefined : 'Only settled requests (paid, rejected or cancelled) can be archived'}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/15"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" /></svg>
            Archive
          </button>
        </>
      )}
      <div className="flex-1" />
      <button
        onClick={onClearSelection}
        className="rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
      >
        Clear selection
      </button>
    </div>
  );
};
