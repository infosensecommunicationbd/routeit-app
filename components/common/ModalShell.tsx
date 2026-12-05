import React, { useEffect, useRef } from 'react';

/**
 * Shared modal chrome for dashboard dialogs: dimmed backdrop, rounded card,
 * titled header with a close X, scrollable body, and an optional footer row.
 * Mirrors ConfirmDialog's look (dark-mode aware, z-[200], backdrop blur) so
 * modals and confirms read as one family. ESC and backdrop-click close unless
 * `isBusy` (a mutation in flight) locks the dialog open.
 *
 * Per the project convention, new modals should use this shell instead of
 * hand-rolling `fixed inset-0` overlays.
 */
export interface ModalShellProps {
  open: boolean;
  title: string;
  subtitle?: string;
  /** Tailwind max-width class for the dialog card (default `max-w-lg`). */
  maxWidthClass?: string;
  /** When true, ESC / backdrop / X are disabled while a mutation runs. */
  isBusy?: boolean;
  footer?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({
  open,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  isBusy = false,
  footer,
  onClose,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, isBusy, onClose]);

  // The page behind a dialog stays still. A wheel turn is allowed only where
  // something inside the dialog can actually scroll that way; anywhere else
  // (the dimmed page, the header, a list already at its end) it is dropped,
  // so it can never be passed on to the dashboard underneath.
  const overlayRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!open || !overlay) return;
    const onWheel = (event: WheelEvent) => {
      let node = event.target instanceof HTMLElement ? event.target : null;
      while (node && node !== overlay) {
        const { overflowY } = window.getComputedStyle(node);
        const scrollable = (overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight;
        if (scrollable) {
          const atTop = node.scrollTop <= 0;
          const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
          if ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom)) return;
        }
        node = node.parentElement;
      }
      event.preventDefault();
    };
    overlay.addEventListener('wheel', onWheel, { passive: false });
    return () => overlay.removeEventListener('wheel', onWheel);
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[200] flex items-center justify-center overscroll-contain bg-black/50 p-4 backdrop-blur-sm"
      onClick={() => { if (!isBusy) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`flex max-h-[90vh] w-full ${maxWidthClass} flex-col rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Close"
            className="shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-5 py-3 dark:border-slate-700">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default ModalShell;
