import React, { useState } from 'react';
import type { OrderStatus } from '../types';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';

export const BulkActionsBar: React.FC<{
  count: number;
  /** How many of the selected orders may actually be archived (finished or
   *  draft). Drives the Archive button's disabled state so a selection of live
   *  orders can't fire a request the API will refuse. */
  archivableCount?: number;
  trashView?: boolean;
  /* Each action is omitted when the role cannot perform it — its button is hidden. */
  onStatusChange?: (status: OrderStatus) => void;
  onAssign?: () => void;
  onCancel?: () => void;
  onFail?: () => void;
  onDelete?: () => void;
  onRestore?: () => void;
  onClearSelection: () => void;
}> = ({ count, archivableCount, trashView, onStatusChange, onAssign, onCancel, onFail, onDelete, onRestore, onClearSelection }) => {
  // Marking delivered one order at a time goes through the proof-of-delivery
  // photo step (MarkDeliveredModal). A photo prompt per order is meaningless in
  // a bulk action, so bulk stays an explicit exemption rather than a silent
  // one: the dispatcher is told, once, that no proof is captured.
  const [confirmDelivered, setConfirmDelivered] = useState(false);

  return (
  <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mt-2 mb-4 flex items-center gap-3 flex-wrap shadow-lg ring-1 ring-white/15 dark:ring-white/30">
    <span className="text-[12px] font-semibold" data-no-sentence-case="true">{count} order{count !== 1 ? 's' : ''} selected</span>
    <div className="hidden sm:block w-px h-5 bg-white/20" />
    {trashView ? (
      <>
        {/* Archived orders can only be restored — permanent deletion is
            intentionally not offered in the merchant orders module. */}
        {onRestore && (
          <button onClick={onRestore} className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors">Restore</button>
        )}
      </>
    ) : (
      <>
        {onAssign && (
        <button
          onClick={onAssign}
          disabled={count !== 1}
          title={count !== 1 ? 'Select a single order to assign' : undefined}
          className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/15"
        >Assign driver</button>
        )}
        {onStatusChange && (<>
        <button onClick={() => onStatusChange('assigned')} className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors">Mark assigned</button>
        <button onClick={() => onStatusChange('picked_up')} className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors">Mark picked up</button>
        <button onClick={() => onStatusChange('in_transit')} className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors">Mark on the way</button>
        <button onClick={() => setConfirmDelivered(true)} className="px-3 py-1 text-[11px] font-medium bg-emerald-500/80 rounded-lg hover:bg-emerald-500 transition-colors">Mark delivered</button>
        </>)}
        {onFail && (
        <button
          onClick={onFail}
          disabled={count !== 1}
          title={count !== 1 ? 'Select a single order to mark failed' : undefined}
          className="px-3 py-1 text-[11px] font-medium bg-rose-500/80 rounded-lg hover:bg-rose-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-rose-500/80"
        >Mark failed</button>
        )}
        {onCancel && (
        <button
          onClick={onCancel}
          disabled={count !== 1}
          title={count !== 1 ? 'Select a single order to cancel' : undefined}
          className="px-3 py-1 text-[11px] font-medium bg-red-500/80 rounded-lg hover:bg-red-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-red-500/80"
        >Cancel</button>
        )}
        {onDelete && (
        <button
          onClick={onDelete}
          disabled={archivableCount === 0}
          title={archivableCount === 0
            ? 'Only delivered, cancelled or failed orders (and drafts) can be archived'
            : archivableCount !== undefined && archivableCount < count
              ? `Archives ${archivableCount} of ${count} selected — the rest are still live`
              : undefined}
          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/15"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" /></svg>
          Archive
        </button>
        )}
      </>
    )}
    <div className="flex-1" />
    <button
      onClick={onClearSelection}
      className="rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
    >
      Clear selection
    </button>

    <ConfirmDialog
      open={confirmDelivered}
      title={`Mark ${count} order${count !== 1 ? 's' : ''} delivered?`}
      message="No proof-of-delivery photo is captured in a bulk update. Mark orders delivered one at a time if you need a photo on the receipt and tracking page."
      confirmLabel="Mark delivered"
      variant="primary"
      onConfirm={() => { setConfirmDelivered(false); onStatusChange?.('delivered'); }}
      onCancel={() => setConfirmDelivered(false)}
    />
  </div>
  );
};
