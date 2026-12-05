import React, { useEffect } from 'react';

/**
 * Lightweight confirm modal used by delete actions across the Labels /
 * Customers / Drivers surfaces. Replaces window.confirm so the prompt
 * matches the rest of the dashboard chrome (dark-mode aware, rounded
 * buttons, focus trap on the destructive action) and gives the caller
 * a chance to surface a custom message.
 *
 * Mounted controlled — pass `open`. ESC closes, clicking the backdrop
 * cancels. The destructive variant tints the confirm button rose.
 */
export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: React.ReactNode;
  /** Optional error to surface inside the dialog (e.g. a failed mutation).
   *  When set, the caller is expected to keep the dialog open so the user
   *  can read it and retry — render it as a red banner under the message. */
  error?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Optional middle action rendered between Cancel and Confirm — e.g. the
   *  order wizard's "Save draft" third choice. Only rendered when provided, so
   *  existing two-button callers are unaffected. */
  secondaryAction?: {
    label: React.ReactNode;
    onAction: () => void;
  };
  variant?: 'danger' | 'primary';
  isBusy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  error,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  secondaryAction,
  variant = 'danger',
  isBusy = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) onCancel();
      if (e.key === 'Enter' && !isBusy) onConfirm();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, isBusy, onCancel, onConfirm]);

  if (!open) return null;
  const confirmClass = variant === 'danger'
    ? 'bg-rose-600 hover:bg-rose-700 text-white'
    : 'bg-[#2548AB] hover:bg-[#1e3d8f] text-white';

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={() => { if (!isBusy) onCancel(); }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-3">
          <h2 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">{title}</h2>
          {message && (
            <p className="mt-2 text-[12px] text-gray-600 dark:text-slate-300 leading-relaxed">{message}</p>
          )}
          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
              <svg className="mt-0.5 h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-100 dark:border-slate-700">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="px-3 py-1.5 text-[12px] font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onAction}
              disabled={isBusy}
              className="px-3 py-1.5 text-[12px] font-semibold rounded-lg border border-[#2548AB]/20 bg-[#2548AB]/10 text-[#2548AB] hover:bg-[#2548AB]/15 disabled:opacity-50 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
            >
              {secondaryAction.label}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            autoFocus
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold rounded-lg shadow-sm disabled:opacity-60 ${confirmClass}`}
          >
            {isBusy ? (
              <>
                <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
                Working...
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
