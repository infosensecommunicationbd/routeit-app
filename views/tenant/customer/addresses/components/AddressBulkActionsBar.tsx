import React from 'react';

interface AddressBulkActionsBarProps {
  count: number;
  /** Trash view → the only action is Restore; active view → Move to trash. */
  trashView: boolean;
  onMoveToTrash: () => void;
  onRestore: () => void;
  onClear: () => void;
}

const trashIcon = (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" />
  </svg>
);

const restoreIcon = (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
  </svg>
);

/**
 * Selection bulk-actions bar for the customer Addresses surface — same
 * chrome as the customer Orders bar (`bg-[#2548AB]` pill, count on the
 * left, action, then "Clear selection" flush right) so the two tables
 * read identically.
 */
export const AddressBulkActionsBar: React.FC<AddressBulkActionsBarProps> = ({
  count,
  trashView,
  onMoveToTrash,
  onRestore,
  onClear,
}) => (
  <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-3 flex items-center gap-3 flex-wrap shadow-lg">
    <span className="text-[12px] font-semibold" data-no-sentence-case="true">
      {count} address{count !== 1 ? 'es' : ''} selected
    </span>
    <div className="hidden sm:block w-px h-5 bg-white/20" />
    {trashView ? (
      <button
        onClick={onRestore}
        className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors"
      >
        {restoreIcon}
        Restore
      </button>
    ) : (
      <button
        onClick={onMoveToTrash}
        className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
      >
        {trashIcon}
        Move to trash
      </button>
    )}
    <div className="flex-1" />
    <button
      onClick={onClear}
      className="rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
    >
      Clear selection
    </button>
  </div>
);
