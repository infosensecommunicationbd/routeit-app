import React, { useMemo } from 'react';

export interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  /** Total rows across ALL pages — what "of N" reports. */
  totalRows: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  /** Narrow panes (dispatch board, support ticket rail): smaller type, tighter
   *  controls and a shorter page strip. */
  compact?: boolean;
  /** Server-paged lists: inline hint while the next page is in flight. */
  loading?: boolean;
  /** Accessible name for the rows-per-page select (e.g. "Deliveries per page"). */
  pageSizeLabel?: string;
  className?: string;
}

/**
 * The dashboard's single pagination footer — "Showing 1–10 of 74 · Rows: [10]"
 * on the left, a condensed page strip on the right.
 *
 * Used by both paging models:
 *   • client-side (DataTable, deliveries board, support rail) — the caller
 *     slices its own array,
 *   • server-side (Customers, Inventory) — the caller maps the API's
 *     current_page/last_page/total onto these props and refetches on change.
 *
 * Rendered whenever there is at least one row, even on a single page, so the
 * row count is always visible; only a genuinely empty list hides it.
 */
const TablePagination: React.FC<TablePaginationProps> = ({
  currentPage,
  totalPages,
  pageSize,
  totalRows,
  pageSizeOptions = [10, 25, 50, 100],
  onPageChange,
  onPageSizeChange,
  compact = false,
  loading = false,
  pageSizeLabel = 'Rows per page',
  className = '',
}) => {
  const from = totalRows === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, totalRows);

  // Condensed strip: 1 … current-1 current current+1 … last. Compact panes are
  // too narrow for the full seven slots.
  const maxSlots = compact ? 5 : 7;
  const pageNumbers = useMemo(() => {
    const pages: (number | '...')[] = [];
    if (totalPages <= maxSlots) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  }, [currentPage, totalPages, maxSlots]);

  if (totalRows === 0) return null;

  const text = compact ? 'text-[11px]' : 'text-[13px]';
  const slot = compact ? 'w-6 h-6' : 'w-7 h-7';
  const arrow = compact ? 'w-3 h-3' : 'w-3.5 h-3.5';

  return (
    <div className={`flex items-center justify-between gap-2 bg-gray-50/30 ${compact ? 'px-3 py-2' : 'px-5 py-3'} ${className}`}>
      <div className={`flex items-center ${compact ? 'gap-2' : 'gap-3'} min-w-0`}>
        <span className={`${text} text-gray-500 whitespace-nowrap`}>
          Showing <span className="font-semibold text-gray-900">{from}&ndash;{to}</span> of <span className="font-semibold text-gray-900">{totalRows}</span>
          {loading && <span className="ml-2 text-[#2548AB]">Loading…</span>}
        </span>
        <div className={`flex items-center ${compact ? 'gap-1' : 'gap-1.5'}`}>
          <span className={`${text} text-gray-500`}>Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label={pageSizeLabel}
            className={`${text} font-medium text-gray-700 bg-white border border-gray-200 rounded-md px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#2548AB]/30 cursor-pointer`}
          >
            {pageSizeOptions.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div className={`flex items-center ${compact ? 'gap-0.5' : 'gap-1'} shrink-0`}>
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          className={`${slot} flex items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors`}
        >
          <svg className={arrow} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        {pageNumbers.map((p, i) =>
          p === '...' ? (
            <span key={`dots-${i}`} className={`${slot} flex items-center justify-center ${text} text-gray-500`}>...</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === currentPage ? 'page' : undefined}
              className={`${slot} flex items-center justify-center rounded-md ${text} font-semibold transition-all ${
                p === currentPage ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
              }`}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
          className={`${slot} flex items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors`}
        >
          <svg className={arrow} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default TablePagination;
