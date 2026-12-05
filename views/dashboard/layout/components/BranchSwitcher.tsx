import React, { useEffect, useRef, useState } from 'react';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';

/**
 * Topbar branch switcher. Lets a merchant flip the dashboard between the
 * all-branches aggregate view and a single branch. Hidden when the
 * merchant has fewer than two branches (nothing to switch between).
 *
 * Self-contained open/close + click-outside so it doesn't add state to
 * DashboardLayout. Reads/writes the active branch through
 * {@link useActiveBranch}.
 */
export const BranchSwitcher: React.FC = () => {
  const { locations, activeLocationId, setActiveLocationId, activeLocation } = useActiveBranch();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  // Nothing meaningful to switch between with 0–1 branches.
  if (locations.length < 2) return null;

  const label = activeLocation ? activeLocation.name : 'All branches';

  const choose = (id: number | null) => {
    setActiveLocationId(id);
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex max-w-[11rem] items-center gap-1.5 rounded-xl border border-gray-200 px-2.5 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-gray-100"
        title="Switch branch"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <svg className="h-4 w-4 shrink-0 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <span className="hidden truncate md:inline">{label}</span>
        <svg className="h-4 w-4 shrink-0 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-1 w-60 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl" role="listbox">
          <div className="border-b border-gray-100 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Branch
          </div>
          <div className="max-h-72 overflow-y-auto py-1">
            <button
              onClick={() => choose(null)}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50"
              role="option"
              aria-selected={activeLocationId == null}
            >
              <span className="font-medium">All branches</span>
              {activeLocationId == null && <CheckIcon />}
            </button>
            {locations.map((loc) => (
              <button
                key={loc.id}
                onClick={() => choose(loc.id)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50"
                role="option"
                aria-selected={activeLocationId === loc.id}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{loc.name}</span>
                  {loc.is_default && <span className="block text-[11px] text-gray-400">Default</span>}
                </span>
                {activeLocationId === loc.id && <CheckIcon />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const CheckIcon: React.FC = () => (
  <svg className="h-4 w-4 shrink-0 text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.25} d="M5 13l4 4L19 7" />
  </svg>
);
