import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/* ------------------------------------------------------------------ */
/*  Inline edit pill — a status/type badge that doubles as a dropdown  */
/* ------------------------------------------------------------------ */

export interface InlineEditOption {
  value: string;
  label: string;
  dot?: string;
  icon?: React.ReactNode;
}

/**
 * A status/type pill that doubles as an inline dropdown. The menu is rendered
 * in a `document.body` portal with `fixed` coordinates (same technique as
 * KebabMenu) so it is never clipped by the table row/scroll container, and it
 * flips above the trigger when there isn't room below. Selecting a value that
 * differs from the current one calls `onSelect`; picking the current value is a
 * no-op. `stopPropagation` throughout so opening the menu or choosing an option
 * never triggers the row's navigate-to-detail click.
 *
 * Shared by the Customers list Status/Type cells and the Orders list Status
 * cell — the single source of truth for the inline-dropdown look and behaviour.
 */
export const InlineEditPill: React.FC<{
  title: string;
  triggerClass: string;
  triggerContent: React.ReactNode;
  options: InlineEditOption[];
  currentValue: string;
  onSelect: (value: string) => void;
}> = ({ title, triggerClass, triggerContent, options, currentValue, onSelect }) => {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const WIDTH = 168;

  const place = () => {
    const b = btnRef.current?.getBoundingClientRect();
    if (!b) return;
    const estH = options.length * 34 + 8;
    const spaceBelow = window.innerHeight - b.bottom;
    const openUp = spaceBelow < estH + 8 && b.top > estH + 8;
    const top = openUp ? b.top - estH - 4 : b.bottom + 4;
    const left = Math.max(8, Math.min(b.left, window.innerWidth - WIDTH - 8));
    setCoords({ top, left });
  };

  useLayoutEffect(() => {
    if (open) place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false);
    };
    const onMove = () => setOpen(false);
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        title={title}
        onClick={(e) => { e.stopPropagation(); setOpen(v => !v); }}
        className={`${triggerClass} cursor-pointer transition-shadow hover:shadow-sm`}
      >
        {triggerContent}
        <svg className="w-2.5 h-2.5 opacity-50" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          style={{ position: 'fixed', top: coords.top, left: coords.left, width: WIDTH, zIndex: 3000 }}
          className="overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
          onClick={(e) => e.stopPropagation()}
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={(e) => { e.stopPropagation(); setOpen(false); if (o.value !== currentValue) onSelect(o.value); }}
              className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] font-medium transition-colors hover:bg-gray-50 dark:hover:bg-slate-700 ${
                o.value === currentValue ? 'text-[#2548AB] dark:text-blue-300' : 'text-gray-700 dark:text-slate-200'
              }`}
            >
              {o.dot && <span className={`w-1.5 h-1.5 rounded-full ${o.dot}`} />}
              {o.icon}
              <span className="flex-1">{o.label}</span>
              {o.value === currentValue && (
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              )}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
};
