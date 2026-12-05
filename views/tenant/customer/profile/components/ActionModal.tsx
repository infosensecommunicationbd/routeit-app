import React, { useEffect, useId, useRef } from 'react';

/** Selector for the focusable elements we cycle through inside the focus trap. */
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Shared dialog chrome. Now a proper accessible dialog: it carries
 *  role="dialog" + aria-modal, labels itself from the heading, moves
 *  focus inside on open (restoring it to the trigger on close), traps
 *  Tab within the dialog, and closes on Escape or backdrop click. The
 *  visual chrome (gradient header, close button, copy) is unchanged. */
const ActionModal: React.FC<{ title: string; description: string; accent?: 'blue' | 'red'; fullScreen?: boolean; size?: 'xs' | 'sm' | 'md' | 'lg'; onClose: () => void; children: React.ReactNode; }> = ({ title, description, accent = 'blue', fullScreen = false, size = 'md', onClose, children }) => {
  const titleId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Move focus into the dialog on open and restore it to the trigger on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const node = containerRef.current;
    const firstFocusable = node?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    (firstFocusable ?? node)?.focus();
    return () => { previouslyFocused?.focus?.(); };
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const node = containerRef.current;
    if (!node) return;
    const focusables = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => el.offsetParent !== null);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      onClick={onClose}
      onKeyDown={handleKeyDown}
      className={`fixed inset-0 z-50 bg-slate-950/45 ${fullScreen ? 'overflow-y-auto' : 'flex items-center justify-center p-4 backdrop-blur-sm'}`}
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`${fullScreen ? 'min-h-screen w-full bg-white dark:bg-slate-900' : `w-full ${size === 'xs' ? 'max-w-xs' : size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg'} overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_24px_90px_rgba(15,23,42,0.25)] dark:border-slate-800 dark:bg-slate-900`} outline-none`}
      >
        <div className={`relative overflow-hidden ${fullScreen ? 'px-6 pb-4 pt-5' : 'px-5 pb-4 pt-5'} ${accent === 'red' ? 'bg-linear-to-br from-red-50 via-white to-rose-50 dark:from-red-950/40 dark:via-slate-900 dark:to-rose-950/30' : 'bg-linear-to-br from-[#eef4ff] via-white to-[#f7f9ff] dark:from-slate-800 dark:via-slate-900 dark:to-slate-800'}`}>
          <div className="absolute right-4 top-4">
            <button type="button" onClick={onClose} className="rounded-full border border-gray-200 bg-white/90 p-1.5 text-gray-500 transition hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/40 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-300 dark:hover:text-white" aria-label="Close dialog">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <p className={`text-[10px] font-black uppercase tracking-[0.22em] ${accent === 'red' ? 'text-red-500' : 'text-[#2548AB]'}`}>Account action</p>
          <h3 id={titleId} className={`mt-1 font-black tracking-tight text-slate-900 dark:text-slate-100 ${fullScreen ? 'text-xl' : 'text-lg'}`}>{title}</h3>
          <p className="mt-1 max-w-xl text-[12px] leading-5 text-slate-600 dark:text-slate-400">{description}</p>
        </div>
        <div className={fullScreen ? 'px-6 pb-10 pt-5' : 'px-5 pb-5 pt-4'}>{children}</div>
      </div>
    </div>
  );
};

export default ActionModal;
