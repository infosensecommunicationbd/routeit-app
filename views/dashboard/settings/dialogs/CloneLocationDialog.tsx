import React, { useEffect, useRef } from 'react';
import type { UiLocation } from '../types';

interface Props {
  cloneSource: UiLocation | null;
  cloneName: string;
  setCloneSource: (loc: UiLocation | null) => void;
  setCloneName: (name: string) => void;
  handleCloneLocation: () => void;
  isCloning: boolean;
  cloneError: string;
}

export const CloneLocationDialog: React.FC<Props> = ({
  cloneSource,
  cloneName,
  setCloneSource,
  setCloneName,
  handleCloneLocation,
  isCloning,
  cloneError,
}) => {
  const nameInputRef = useRef<HTMLInputElement>(null);

  const open = !!cloneSource;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Don't let Escape dismiss the dialog while a clone request is in flight —
      // the error (if any) needs to stay visible inside the dialog.
      if (e.key === 'Escape' && !isCloning) setCloneSource(null);
    };
    document.addEventListener('keydown', onKey);
    nameInputRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setCloneSource, isCloning]);

  if (!cloneSource) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={() => { if (!isCloning) setCloneSource(null); }}
      role="dialog"
      aria-modal="true"
      aria-label="Clone location"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-[15px] font-semibold text-gray-900">Clone location</h3>
        <p className="mt-1 text-[12px] text-gray-500">
          Create a new location with the same operating hours and settings as <span className="font-medium text-gray-700">{cloneSource.name}</span>.
        </p>
        <div className="mt-4">
          <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">New location name</label>
          <input
            ref={nameInputRef}
            type="text"
            value={cloneName}
            onChange={(e) => setCloneName(e.target.value)}
            autoFocus
            className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-900 focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
            placeholder="e.g. Uptown branch"
            onKeyDown={(e) => { if (e.key === 'Enter' && cloneName.trim() && !isCloning) handleCloneLocation(); }}
          />
        </div>
        {cloneError && (
          <p className="mt-3 text-[12px] font-medium text-red-600">{cloneError}</p>
        )}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={() => setCloneSource(null)}
            disabled={isCloning}
            className="rounded-lg border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-900 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={handleCloneLocation}
            disabled={!cloneName.trim() || isCloning}
            className="rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-medium text-white transition-colors hover:bg-[#1a3278] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCloning ? 'Cloning…' : 'Clone location'}
          </button>
        </div>
      </div>
    </div>
  );
};
