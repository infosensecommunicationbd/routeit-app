import React from 'react';

/**
 * Blue bulk-actions bar shown above the reviews table when rows are selected —
 * mirrors the driver Earnings bulk bar so the module feels consistent.
 * Reviews are read-only customer records the driver can't mutate, so the only
 * bulk action is "Export selected".
 */
const ReviewsBulkBar: React.FC<{
  count: number;
  onExport: () => void;
  onClearSelection: () => void;
}> = ({ count, onExport, onClearSelection }) => {
  if (count === 0) return null;
  return (
    <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-3 flex items-center gap-3 flex-wrap shadow-lg">
      <span className="text-[12px] font-semibold whitespace-nowrap">
        {count} review{count !== 1 ? 's' : ''} selected
      </span>
      <div className="hidden sm:block w-px h-5 bg-white/20 shrink-0" />
      <button
        type="button"
        onClick={onExport}
        className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a2 2 0 002 2h14a2 2 0 002-2v-3" />
        </svg>
        Export selected
      </button>
      <div className="flex-1" />
      <button
        type="button"
        onClick={onClearSelection}
        className="rounded-lg border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap"
      >
        Clear selection
      </button>
    </div>
  );
};

export default ReviewsBulkBar;
