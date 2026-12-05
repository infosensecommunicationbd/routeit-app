import React, { useEffect, useRef } from 'react';

/**
 * Accessible overlay for dialogs that keep their own panel markup (wide forms
 * with a custom header/footer): backdrop, `role="dialog"` + `aria-modal`, a
 * name for screen readers, Escape to close, focus moved into the dialog on
 * open and restored to the opener on close, and Tab / Shift+Tab kept inside it.
 *
 * Render it only while the dialog is open and pass the panel as `children`.
 * Dialogs that fit the standard titled card + footer should use `ModalShell`
 * instead; this exists for the ones that don't, and carries the keyboard
 * behaviour `ModalShell` does not yet have (focus trap + focus restore).
 *
 * `busy` blocks Escape / backdrop dismissal while a request is in flight.
 * Backdrop clicks do not close by default: these dialogs hold half-filled forms.
 */
export interface ModalOverlayProps {
  /** Accessible name of the dialog — the visible title text. */
  title: string;
  onClose: () => void;
  busy?: boolean;
  closeOnBackdrop?: boolean;
  /** Stacking + backdrop classes; defaults match the dashboard dialogs. */
  className?: string;
  children: React.ReactNode;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

const ModalOverlay: React.FC<ModalOverlayProps> = ({
  title,
  onClose,
  busy = false,
  closeOnBackdrop = false,
  className = 'fixed inset-0 z-[2100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm',
  children,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Move focus in on open, give it back on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const root = rootRef.current;
    if (root && !root.contains(document.activeElement)) {
      const first = root.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? root).focus();
    }
    return () => {
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus();
    };
  }, []);

  // A submit button that disables itself while the request runs takes focus
  // with it, leaving it on <body> — outside the dialog, so its Escape handler
  // never fires, even after the request fails and the form is usable again.
  // Hand focus back as soon as the dialog stops being busy.
  useEffect(() => {
    if (busy) return;
    const root = rootRef.current;
    const active = document.activeElement;
    if (root && (!active || active === document.body)) root.focus({ preventScroll: true });
  }, [busy]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      if (e.defaultPrevented || busy) return;
      e.stopPropagation();
      onCloseRef.current();
      return;
    }
    if (e.key !== 'Tab') return;
    const root = rootRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
    if (items.length === 0) { e.preventDefault(); root.focus(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === root)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  };

  return (
    <div
      ref={rootRef}
      className={className}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      onMouseDown={(e) => { if (closeOnBackdrop && !busy && e.target === e.currentTarget) onCloseRef.current(); }}
    >
      {children}
    </div>
  );
};

export default ModalOverlay;
