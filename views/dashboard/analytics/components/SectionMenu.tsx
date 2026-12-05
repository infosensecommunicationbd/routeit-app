import React, { useEffect, useRef, useState } from 'react';
import type { AnalyticsSection } from '../types';

export interface SectionDef {
  id: AnalyticsSection;
  label: string;
  hint: string;
  icon: React.ReactNode;
}

interface SectionMenuProps {
  sections: SectionDef[];
  active: AnalyticsSection;
  onChange: (s: AnalyticsSection) => void;
}

/** Compact section switcher — replaces the 5-pill tab row with a single
 *  dropdown so the header keeps its width for the date range + export.
 *  Same click-outside / keyboard pattern as the other menus. */
export const SectionMenu: React.FC<SectionMenuProps> = ({ sections, active, onChange }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = sections.find(s => s.id === active) ?? sections[0];

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`group inline-flex items-center gap-2 h-9 pl-2.5 pr-2 rounded-xl border bg-white transition-all ${
          open ? 'border-[#2548AB] ring-2 ring-[#2548AB]/15' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
        }`}
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#2548AB]/10 text-[#2548AB]">
          {current.icon}
        </span>
        <span className="text-[13px] font-semibold text-gray-900">{current.label}</span>
        <svg className={`w-4 h-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div role="menu" className="absolute left-0 top-full mt-1.5 z-50 w-[264px] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl p-1.5">
          {sections.map((s) => {
            const isActive = s.id === active;
            return (
              <button
                key={s.id}
                role="menuitem"
                onClick={() => { onChange(s.id); setOpen(false); }}
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                  isActive ? 'bg-[#2548AB]/10' : 'hover:bg-gray-50'
                }`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${isActive ? 'bg-[#2548AB] text-white' : 'bg-gray-100 text-gray-500'}`}>
                  {s.icon}
                </span>
                <span className="flex-1 min-w-0">
                  <span className={`block text-[13px] font-semibold ${isActive ? 'text-[#2548AB]' : 'text-gray-900'}`}>{s.label}</span>
                  <span className="block text-[11px] text-gray-500 truncate">{s.hint}</span>
                </span>
                {isActive && (
                  <svg className="w-4 h-4 shrink-0 text-[#2548AB]" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
