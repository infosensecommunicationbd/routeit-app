import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface KebabMenuItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: 'default' | 'danger';
  count?: number;
}

/**
 * Three-dot actions menu. The dropdown is rendered in a `document.body` portal
 * and positioned with `fixed` coordinates computed from the trigger button, so
 * it is never clipped by an ancestor's `overflow` (card grids, scroll
 * containers) — the bug where the card-view menu only showed its first item.
 * It flips above the button when there isn't room below.
 */
export const KebabMenu: React.FC<{ items: KebabMenuItem[]; title?: string }> = ({ items, title = 'More actions' }) => {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 184 });

  const MENU_WIDTH = 184;

  // Position the menu relative to the button in viewport (fixed) space. Flip it
  // above the trigger when the estimated height wouldn't fit below.
  const place = () => {
    const b = btnRef.current?.getBoundingClientRect();
    if (!b) return;
    const estHeight = items.length * 36 + 8;
    const spaceBelow = window.innerHeight - b.bottom;
    const openUp = spaceBelow < estHeight + 8 && b.top > estHeight + 8;
    const top = openUp ? b.top - estHeight - 6 : b.bottom + 6;
    const left = Math.max(8, Math.min(b.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    setCoords({ top, left, width: MENU_WIDTH });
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
    // Any scroll/resize invalidates the fixed coords — simplest correct
    // behaviour is to close (matches a native <select>/popover feel).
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
        onClick={(e) => { e.stopPropagation(); setOpen(v => !v); }}
        title={title}
        className={`inline-flex h-[32px] w-[32px] items-center justify-center rounded-lg border transition-all ${
          open ? 'bg-[#2548AB] border-[#2548AB] text-white' : 'text-gray-500 border-gray-200 bg-white hover:bg-gray-50 hover:text-gray-700'
        }`}
      >
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
          <circle cx="12" cy="5" r="1.75" />
          <circle cx="12" cy="12" r="1.75" />
          <circle cx="12" cy="19" r="1.75" />
        </svg>
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          style={{ position: 'fixed', top: coords.top, left: coords.left, width: coords.width, zIndex: 3000 }}
          className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={(e) => { e.stopPropagation(); item.onClick(); setOpen(false); }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] font-medium transition-colors ${
                item.variant === 'danger' ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10' : 'text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {item.icon && <span className="flex h-4 w-4 items-center justify-center">{item.icon}</span>}
              <span className="flex-1">{item.label}</span>
              {item.count !== undefined && item.count > 0 && (
                <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600">{item.count}</span>
              )}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
};

export default KebabMenu;
