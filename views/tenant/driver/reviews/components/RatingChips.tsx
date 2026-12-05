import React from 'react';

/**
 * The rating distribution, worn as the filter bar. Each chip is one star
 * bucket with its count and a micro-bar proportional to its share of loaded
 * reviews — so the row IS the histogram, and clicking a chip toggles that
 * rating in the filter (multi-select: 1★ + 2★ together shows all negatives).
 */
const RatingChips: React.FC<{
  counts: Record<string, number>;
  total: number;
  selected: string[];
  onToggle: (value: string) => void;
  onClearRatings: () => void;
}> = ({ counts, total, selected, onToggle, onClearRatings }) => {
  const allActive = selected.length === 0;
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-gray-200 bg-white p-1 shadow-sm dark:bg-slate-900 dark:border-slate-800">
      <button
        type="button"
        onClick={onClearRatings}
        aria-pressed={allActive}
        className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
          allActive
            ? 'bg-[#2548AB] text-white shadow-sm'
            : 'text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-800'
        }`}
      >
        All
        <span className={`ml-1.5 tabular-nums ${allActive ? 'text-white/80' : 'text-gray-400 dark:text-slate-500'}`}>{total}</span>
      </button>

      {['5', '4', '3', '2', '1'].map((value) => {
        const count = counts[value] ?? 0;
        const active = selected.includes(value);
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        // Negative buckets carry a rose bar so trouble is visible at a glance.
        const barColor = Number(value) <= 2 ? 'bg-rose-400' : 'bg-amber-400';
        return (
          <button
            key={value}
            type="button"
            onClick={() => onToggle(value)}
            aria-pressed={active}
            aria-label={`${value} star reviews (${count})`}
            className={`rounded-md px-3 py-1 text-[12px] font-semibold transition-colors ${
              active
                ? 'bg-[#2548AB] text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-1">
              {value}
              <svg aria-hidden="true" className={`h-3 w-3 ${active ? 'text-white/90' : 'text-amber-400'}`} fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z" />
              </svg>
              <span className={`tabular-nums ${active ? 'text-white/80' : 'text-gray-400 dark:text-slate-500'}`}>{count}</span>
            </span>
            <span className={`mt-0.5 block h-0.5 w-full overflow-hidden rounded-full ${active ? 'bg-white/25' : 'bg-gray-100 dark:bg-slate-800'}`}>
              <span className={`block h-full ${active ? 'bg-white/80' : barColor}`} style={{ width: `${pct}%` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default RatingChips;
