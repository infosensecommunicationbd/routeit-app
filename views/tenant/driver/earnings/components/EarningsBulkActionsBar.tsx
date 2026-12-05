import React, { useState } from 'react';

/**
 * Blue bulk-actions bar shown above the driver Earnings tables when one or
 * more rows are selected - mirrors the merchant dashboard's bulk bars
 * (Orders / Customers) so the two modules feel consistent.
 *
 * Payouts are read-only earnings records the driver can't mutate, so their
 * only bulk action is "Export selected". Payout requests additionally expose
 * "Cancel selected", which only acts on the still-pending rows (matching the
 * single-row Cancel action) and confirms first.
 */
interface EarningsBulkActionsBarProps {
  count: number;
  noun: 'payout' | 'request';
  onExport: () => void;
  onClearSelection: () => void;
  /** Only provided for payout requests. */
  onCancel?: () => void | Promise<void>;
  /** How many of the selected rows are actually cancellable (status Pending).
   *  When 0, the Cancel button is disabled with an explanatory tooltip. */
  cancellableCount?: number;
  isCancelling?: boolean;
}

const EarningsBulkActionsBar: React.FC<EarningsBulkActionsBarProps> = ({
  count,
  noun,
  onExport,
  onClearSelection,
  onCancel,
  cancellableCount = 0,
  isCancelling = false,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (count === 0) return null;

  const handleConfirmCancel = async () => {
    if (!onCancel) return;
    await onCancel();
    setConfirmOpen(false);
  };

  return (
    <>
      <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-4 flex items-center gap-3 flex-wrap shadow-lg">
        <span className="text-[12px] font-semibold whitespace-nowrap">
          {count} {noun}
          {count !== 1 ? 's' : ''} selected
        </span>
        <div className="hidden sm:block w-px h-5 bg-white/20 shrink-0" />

        <button
          type="button"
          onClick={onExport}
          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a2 2 0 002 2h14a2 2 0 002-2v-3" />
          </svg>
          Export selected
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={cancellableCount === 0 || isCancelling}
            title={cancellableCount === 0 ? 'Only pending requests can be cancelled' : undefined}
            className="px-3 py-1 text-[11px] font-medium bg-rose-500/80 rounded-lg hover:bg-rose-500 transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isCancelling ? 'Cancelling…' : `Cancel selected${cancellableCount > 0 ? ` (${cancellableCount})` : ''}`}
          </button>
        )}

        <div className="flex-1" />
        <button
          type="button"
          onClick={onClearSelection}
          className="rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap"
        >
          Clear selection
        </button>
      </div>

      {confirmOpen && onCancel && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="p-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <div className="flex-1">
                  <h3 className="text-[14px] font-semibold text-gray-900">
                    Cancel {cancellableCount} payout request{cancellableCount !== 1 ? 's' : ''}?
                  </h3>
                  <p className="mt-1 text-[12px] text-gray-500">
                    Only the pending request{cancellableCount !== 1 ? 's' : ''} in your selection
                    {cancellableCount !== 1 ? ' are' : ' is'} cancelled. You can request a payout again at any time.
                  </p>
                </div>
              </div>
            </div>
            <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-end gap-2 bg-gray-50">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={isCancelling}
                className="px-4 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-white transition-all disabled:opacity-50"
              >
                Keep requests
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={isCancelling}
                className="px-4 py-2 text-[12px] font-semibold text-white bg-rose-500 rounded-lg hover:bg-rose-600 transition-all shadow-sm disabled:opacity-50"
              >
                {isCancelling ? 'Cancelling…' : 'Cancel requests'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default EarningsBulkActionsBar;
