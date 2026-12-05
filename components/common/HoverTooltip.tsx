import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface HoverTooltipProps {
  /** Anchor — the chip / icon the tooltip explains. */
  children: React.ReactNode;
  /** Panel contents. Any node, so a caller can bold a heading line. */
  content: React.ReactNode;
  /** Panel width in px. Defaults to a comfortable two-line measure. */
  width?: number;
  /** Accessible description on the anchor, for readers that never hover. */
  label?: string;
  className?: string;
}

const GAP = 8;
const MARGIN = 8;

/**
 * Tooltip that escapes its container.
 *
 * An absolutely-positioned tooltip is clipped the moment an ancestor scrolls
 * or hides its overflow — which every data-table cell does, so tooltips on
 * table rows were being cut off at the row edge. This one renders into a
 * portal at fixed coordinates measured off the anchor, so nothing upstream
 * can crop it, and flips above the anchor when there isn't room below.
 *
 * Hover *and* focus open it, so it stays reachable from the keyboard.
 */
export const HoverTooltip: React.FC<HoverTooltipProps> = ({
  children,
  content,
  width = 232,
  label,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; above: boolean } | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLSpanElement>(null);

  const place = () => {
    const a = anchorRef.current?.getBoundingClientRect();
    if (!a) return;
    // Measure the panel once it exists; before that, assume a two-line box so
    // the first paint doesn't land off-screen and then jump.
    const h = panelRef.current?.getBoundingClientRect().height ?? 72;
    const above = window.innerHeight - a.bottom < h + GAP && a.top > h + GAP;
    setCoords({
      top: above ? a.top - h - GAP : a.bottom + GAP,
      // Centre on the anchor, then clamp so neither edge leaves the viewport.
      left: Math.max(
        MARGIN,
        Math.min(a.left + a.width / 2 - width / 2, window.innerWidth - width - MARGIN),
      ),
      above,
    });
  };

  useLayoutEffect(() => {
    if (open) place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Re-measure once the panel has rendered, so the flip decision uses its
  // real height rather than the estimate.
  useLayoutEffect(() => {
    if (open && coords && panelRef.current) place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, panelRef.current]);

  useEffect(() => {
    if (!open) return;
    // Fixed coordinates go stale the moment anything moves, and a tooltip
    // stranded mid-page is worse than no tooltip.
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <span
        ref={anchorRef}
        className={`inline-flex shrink-0 ${className}`}
        aria-label={label}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        {children}
      </span>
      {open && createPortal(
        <span
          ref={panelRef}
          role="tooltip"
          style={{
            position: 'fixed',
            top: coords?.top ?? -9999,
            left: coords?.left ?? -9999,
            width,
            zIndex: 3000,
            // Hidden until measured, so it never flashes in the wrong place.
            visibility: coords ? 'visible' : 'hidden',
          }}
          className="pointer-events-none block whitespace-normal break-words rounded-lg border border-gray-200 bg-white px-3 py-2 text-[11px] leading-relaxed text-gray-700 shadow-lg dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          {content}
        </span>,
        document.body,
      )}
    </>
  );
};

export default HoverTooltip;
