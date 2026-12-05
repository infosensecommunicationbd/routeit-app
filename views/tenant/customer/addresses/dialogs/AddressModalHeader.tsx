import React from 'react';
import type { SavedAddress } from '../types';

interface AddressModalHeaderProps {
  amberActive: boolean;
  isAddMode: boolean;
  isSubmitting: boolean;
  selectedLocal: SavedAddress | null;
  canSave: boolean;
  onDiscard: () => void;
  onSave: () => void;
  onEnterEditMode: () => void;
}

export const AddressModalHeader: React.FC<AddressModalHeaderProps> = ({
  amberActive,
  isAddMode,
  isSubmitting,
  selectedLocal,
  canSave,
  onDiscard,
  onSave,
  onEnterEditMode,
}) => {
  return (
    <div className={`flex shrink-0 items-center justify-between border-b px-6 py-4 transition-colors ${
      amberActive
        ? 'border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-950/20'
        : 'border-gray-100 bg-white dark:border-slate-800 dark:bg-slate-900'
    }`}>
      <div className="flex items-center gap-3">
        <div className="dash-accent-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
          <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
          </svg>
        </div>
        <div>
          <div className="flex items-center gap-2.5">
            {amberActive ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-800">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                {isAddMode ? 'New' : 'Editing'}
              </span>
            ) : (
              <>
                <h2 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">{selectedLocal?.label || 'Address'}</h2>
                {selectedLocal?.isDefault && (
                  <span className="dash-accent-chip rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                    Default
                  </span>
                )}
              </>
            )}
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-gray-500 dark:text-slate-400">
            {isAddMode ? 'Add a new delivery address' : amberActive ? 'Editing - unsaved changes' : 'Saved delivery address'}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {amberActive ? (
          <>
            <button
              onClick={onDiscard}
              disabled={isSubmitting}
              className="flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-[11px] font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              {isAddMode ? 'Cancel' : 'Discard'}
            </button>
            <button
              onClick={onSave}
              disabled={!canSave || isSubmitting}
              className="flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d8f] disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <svg className="h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
                  Saving…
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  {isAddMode ? 'Save address' : 'Save changes'}
                </>
              )}
            </button>
          </>
        ) : (
          <button
            onClick={onEnterEditMode}
            className="flex items-center gap-1.5 rounded-lg border border-[#2548AB] bg-[#2548AB] px-3 py-1.5 text-[11px] font-medium text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
            Edit
          </button>
        )}
      </div>
    </div>
  );
};
