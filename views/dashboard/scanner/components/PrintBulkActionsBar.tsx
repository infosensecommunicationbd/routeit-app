import React, { useEffect, useRef, useState } from 'react';

/**
 * Shared bulk-actions bar for the Print page (Labels + Invoices tabs).
 *
 * Mirrors the design used by Customers / Orders / Drivers — a blue strip
 * that appears above the table when one or more rows are selected. Active
 * rows expose Bulk print / Change print status / Delete; trashed rows swap
 * to Restore / Delete forever so the same selection mechanism powers both
 * views.
 *
 * The component is intentionally stateless about the underlying rows — the
 * caller passes the count and async action callbacks. This keeps the bar
 * reusable for any future printable artifact (receipts, packing slips).
 */

export type PrintArtifact = 'label' | 'invoice';

interface PrintBulkActionsBarProps {
  artifact: PrintArtifact;
  count: number;
  clearSelection: () => void;
  /** Whether the parent is showing trashed rows (Restore / Delete-forever variant). */
  trashView: boolean;

  /* Active-view actions */
  onBulkPrint?: () => Promise<void> | void;
  isBulkPrinting?: boolean;
  onMarkPrinted?: () => Promise<void> | void;
  isMarkingPrinted?: boolean;
  onMarkNotPrinted?: () => Promise<void> | void;
  isMarkingNotPrinted?: boolean;
  onDelete?: () => Promise<void> | void;
  isDeleting?: boolean;

  /* Trash-view actions */
  onRestore?: () => Promise<void> | void;
  isRestoring?: boolean;
  onForceDelete?: () => Promise<void> | void;
  isForceDeleting?: boolean;
}

export const PrintBulkActionsBar: React.FC<PrintBulkActionsBarProps> = ({
  artifact,
  count,
  clearSelection,
  trashView,
  onBulkPrint,
  isBulkPrinting = false,
  onMarkPrinted,
  isMarkingPrinted = false,
  onMarkNotPrinted,
  isMarkingNotPrinted = false,
  onDelete,
  isDeleting = false,
  onRestore,
  isRestoring = false,
  onForceDelete,
  isForceDeleting = false,
}) => {
  const [statusOpen, setStatusOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState<'delete' | 'force' | 'restore' | null>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!statusOpen) return;
    const handler = (e: MouseEvent) => {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setStatusOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [statusOpen]);

  if (count === 0) return null;

  const noun = `${artifact}${count !== 1 ? 's' : ''}`;
  const isStatusChanging = isMarkingPrinted || isMarkingNotPrinted;

  const runMarkPrinted = async () => {
    if (!onMarkPrinted) return;
    await onMarkPrinted();
    setStatusOpen(false);
  };
  const runMarkNotPrinted = async () => {
    if (!onMarkNotPrinted) return;
    await onMarkNotPrinted();
    setStatusOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (confirmOpen === 'delete' && onDelete) await onDelete();
    if (confirmOpen === 'force' && onForceDelete) await onForceDelete();
    if (confirmOpen === 'restore' && onRestore) await onRestore();
    setConfirmOpen(null);
  };

  return (
    <>
      <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-4 flex items-center gap-3 flex-wrap shadow-lg">
        <span className="text-[12px] font-semibold">{count} {noun} selected</span>
        <div className="hidden sm:block w-px h-5 bg-white/20" />

        {!trashView && (
          <>
            <button
              onClick={() => { void onBulkPrint?.(); }}
              disabled={!onBulkPrint || isBulkPrinting}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isBulkPrinting ? (
                <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
              ) : (
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
              )}
              {isBulkPrinting ? 'Printing…' : 'Bulk print'}
            </button>

            <div className="relative" ref={statusRef}>
              <button
                onClick={() => setStatusOpen(v => !v)}
                disabled={(!onMarkPrinted && !onMarkNotPrinted) || isStatusChanging}
                className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
              >
                {isStatusChanging ? 'Updating…' : 'Change print status'}
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
              </button>
              {statusOpen && (
                <div className="absolute top-full left-0 mt-1 w-44 bg-white rounded-lg shadow-2xl border border-gray-100 overflow-hidden z-50">
                  <button
                    onClick={() => { void runMarkPrinted(); }}
                    disabled={!onMarkPrinted || isStatusChanging}
                    className="w-full px-3 py-2 text-[11px] text-left text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2 disabled:opacity-50"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Mark as printed
                  </button>
                  <button
                    onClick={() => { void runMarkNotPrinted(); }}
                    disabled={!onMarkNotPrinted || isStatusChanging}
                    className="w-full px-3 py-2 text-[11px] text-left text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2 disabled:opacity-50"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    Mark as not printed
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => setConfirmOpen('delete')}
              disabled={!onDelete || isDeleting}
              className="px-3 py-1 text-[11px] font-medium bg-rose-500/80 rounded-lg hover:bg-rose-500 transition-colors disabled:opacity-50"
            >
              {isDeleting ? 'Deleting…' : 'Delete'}
            </button>
          </>
        )}

        {trashView && (
          <>
            <button
              onClick={() => setConfirmOpen('restore')}
              disabled={!onRestore || isRestoring}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
              {isRestoring ? 'Restoring…' : 'Restore'}
            </button>
            <button
              onClick={() => setConfirmOpen('force')}
              disabled={!onForceDelete || isForceDeleting}
              className="px-3 py-1 text-[11px] font-medium bg-rose-500/80 rounded-lg hover:bg-rose-500 transition-colors disabled:opacity-50"
            >
              {isForceDeleting ? 'Deleting…' : 'Delete forever'}
            </button>
          </>
        )}

        <div className="flex-1" />
        <button
          onClick={clearSelection}
          className="rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
        >
          Clear selection
        </button>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="p-5">
              <div className="flex items-start gap-3">
                {confirmOpen === 'restore' ? (
                  <div className="w-10 h-10 rounded-full bg-blue-50 text-[#2548AB] flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>
                  </div>
                )}
                <div className="flex-1">
                  <h3 className="text-[14px] font-semibold text-gray-900">
                    {confirmOpen === 'force'
                      ? `Permanently delete ${count} ${noun}?`
                      : confirmOpen === 'restore'
                        ? `Restore ${count} ${noun}?`
                        : `Delete ${count} ${noun}?`}
                  </h3>
                  <p className="mt-1 text-[12px] text-gray-500">
                    {confirmOpen === 'force'
                      ? 'This cannot be undone.'
                      : confirmOpen === 'restore'
                        ? `${count === 1 ? `This ${artifact} moves` : `These ${artifact}s move`} out of the trash and back to the active list.`
                        : `This will move ${count === 1 ? `this ${artifact}` : `these ${artifact}s`} to the trash. You can restore ${count === 1 ? 'it' : 'them'} later if needed.`}
                  </p>
                </div>
              </div>
            </div>
            <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-end gap-2 bg-gray-50">
              <button
                onClick={() => setConfirmOpen(null)}
                disabled={isDeleting || isForceDeleting || isRestoring}
                className="px-4 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-white transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => { void handleConfirmDelete(); }}
                disabled={isDeleting || isForceDeleting || isRestoring}
                className={`px-4 py-2 text-[12px] font-semibold text-white rounded-lg transition-all shadow-sm disabled:opacity-50 ${
                  confirmOpen === 'restore' ? 'bg-[#2548AB] hover:bg-[#1e3d8f]' : 'bg-rose-500 hover:bg-rose-600'
                }`}
              >
                {confirmOpen === 'restore'
                  ? (isRestoring ? 'Restoring…' : 'Restore')
                  : (isDeleting || isForceDeleting) ? 'Deleting…' : confirmOpen === 'force' ? 'Delete forever' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
