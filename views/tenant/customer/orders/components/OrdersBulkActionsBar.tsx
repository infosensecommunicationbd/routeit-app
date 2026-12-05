import React from 'react';

interface OrdersBulkActionsBarProps {
  count: number;
  /** Trash view → the only action is Restore; active view → Archive. */
  trashView: boolean;
  onMoveToTrash: () => void;
  onRestore: () => void;
  onClear: () => void;
}

const archiveIcon = (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8M10 12h4" />
  </svg>
);

const restoreIcon = (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
  </svg>
);

/**
 * Selection bulk-actions bar for the customer Orders surface — styled to
 * match the merchant bulk bars (`bg-[#2548AB]` pill, count on the left,
 * actions, then "Clear selection" flush right). Shared by the list and
 * grid views so both read identically.
 */
export const OrdersBulkActionsBar: React.FC<OrdersBulkActionsBarProps> = ({
  count,
  trashView,
  onMoveToTrash,
  onRestore,
  onClear,
}) => (
  <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-3 flex items-center gap-3 flex-wrap shadow-lg">
    <span className="text-[12px] font-semibold" data-no-sentence-case="true">
      {count} order{count !== 1 ? 's' : ''} selected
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
        className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors"
      >
        {archiveIcon}
        Archive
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
