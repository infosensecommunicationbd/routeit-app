import React from 'react';

interface DriverBulkActionsBarProps {
  count: number;
  /** When true, the bar is being shown over a Trash list - only the
   *  destructive "Delete forever" action is available, the active-list
   *  actions (Assign / Message / Block) are hidden, and the
   *  primary destructive button labels itself "Delete forever" to make
   *  the irreversibility obvious. Matches Orders / Print pages. */
  trashView?: boolean;
  /* Omitted when the role cannot perform them — the buttons are hidden. */
  onAssign?: () => void;
  onMessage: () => void;
  onBlock?: () => void;
  onDelete?: () => void;
  onClear: () => void;
}

export const DriverBulkActionsBar: React.FC<DriverBulkActionsBarProps> = ({ count, trashView, onAssign, onMessage, onBlock, onDelete, onClear }) => (
  <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-3 flex items-center gap-3 flex-wrap shadow-lg">
    <span className="text-[12px] font-semibold">{count} driver{count !== 1 ? 's' : ''} selected</span>
    <div className="hidden sm:block w-px h-5 bg-white/20" />
    {!trashView && (
      <>
        {onAssign && <button onClick={onAssign} className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors">Assign order</button>}
        <button onClick={onMessage} className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors">Message</button>
        {onBlock && <button onClick={onBlock} className="px-3 py-1 text-[11px] font-medium bg-rose-500/80 rounded-lg hover:bg-rose-500 transition-colors">Block</button>}
      </>
    )}
    {onDelete && (
    <button onClick={onDelete} className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold bg-red-600 rounded-lg hover:bg-red-700 transition-colors">
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" />
      </svg>
      {trashView ? 'Delete forever' : 'Delete'}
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
