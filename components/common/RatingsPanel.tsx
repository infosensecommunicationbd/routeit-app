import React from 'react';
import { formatMerchantDate } from '../../utils/date';

/**
 * One row in a {@link RatingsPanel} — a single review/rating. The consumer maps
 * its own domain shape (customer→driver reviews, driver/merchant→customer
 * ratings) onto this common shape so both surfaces render identically.
 */
export interface RatingsPanelItem {
  /** Stable React key (e.g. `driver-12` / `review-8`). */
  key: string;
  /** Whole-number 1–5 score. */
  rating: number;
  comment?: string | null;
  tags?: string[];
  /** ISO timestamp — formatted by the panel so every surface reads the same. */
  createdAt?: string | null;
  /** Already-normalised order number (e.g. `#AB-0012`). */
  orderNumber?: string | null;
  /** Secondary line — the rater name (customer side) or customer name (driver side). */
  personLabel?: string | null;
  /** Optional leading badge (e.g. a Driver / Store rater chip). */
  badge?: React.ReactNode;
  /** Optional row click — makes the row a keyboard-focusable button (used to
   *  open the order on the driver Reviews tab). */
  onOpen?: () => void;
  /** Optional trailing action (e.g. the merchant Edit control). */
  action?: React.ReactNode;
}

export interface RatingsPanelProps {
  average: number;
  total: number;
  /** Count of ratings at each whole-star bucket, keyed `'5'`…`'1'`. */
  distribution: Record<string, number>;
  items: RatingsPanelItem[];
  /** Empty-state heading + hint shown when there are no ratings yet. */
  emptyTitle: string;
  emptySubtitle: string;
}

/** Five stars, filled up to `rating`. */
const Stars: React.FC<{ rating: number; size?: number }> = ({ rating, size = 14 }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <svg
        key={n}
        width={size}
        height={size}
        viewBox="0 0 20 20"
        className={n <= Math.round(rating) ? 'text-amber-400' : 'text-gray-200 dark:text-slate-600'}
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M10 1.5l2.6 5.27 5.82.85-4.21 4.1.99 5.79L10 14.77l-5.2 2.73.99-5.79L1.58 7.62l5.82-.85L10 1.5z" />
      </svg>
    ))}
  </span>
);

/**
 * Shared reputation ratings panel — the single presentation for both the
 * customer detail "Ratings" tab (driver/merchant → customer) and the driver
 * detail "Reviews" tab (customer → driver). A big average + 5→1 star
 * distribution summary on top, then one row per rating. Each consumer keeps its
 * own data fetching + empty copy; only the rendering lives here so the two tabs
 * look identical.
 */
const RatingsPanel: React.FC<RatingsPanelProps> = ({
  average,
  total,
  distribution,
  items,
  emptyTitle,
  emptySubtitle,
}) => {
  if (total === 0 && items.length === 0) {
    return (
      <div className="text-center py-12">
        <svg className="w-10 h-10 text-gray-300 dark:text-slate-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118L2.05 10.8c-.783-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
        <p className="text-[12px] text-gray-500 font-medium">{emptyTitle}</p>
        <p className="text-[11px] text-gray-400 mt-0.5">{emptySubtitle}</p>
      </div>
    );
  }

  const maxCount = Math.max(1, ...[5, 4, 3, 2, 1].map((s) => distribution[String(s)] ?? 0));

  return (
    <div className="space-y-5">
      {/* Rating summary — average + per-star distribution */}
      <div className="flex flex-col gap-5 rounded-xl border border-gray-100 bg-gray-50/60 p-4 dark:border-slate-700 dark:bg-slate-900/40 sm:flex-row sm:items-center">
        <div className="flex flex-col items-center justify-center sm:w-32">
          <span className="text-3xl font-bold text-gray-900 dark:text-slate-100">{average > 0 ? average.toFixed(1) : '0.0'}</span>
          <Stars rating={average} />
          <span className="mt-1 text-[11px] text-gray-500">{total} rating{total === 1 ? '' : 's'}</span>
        </div>
        <div className="flex-1 space-y-1.5">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = distribution[String(star)] ?? 0;
            return (
              <div key={star} className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-[11px] font-medium text-gray-500">{star}★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700">
                  <div className="h-full rounded-full bg-amber-400 transition-all duration-500" style={{ width: `${(count / maxCount) * 100}%` }} />
                </div>
                <span className="w-6 shrink-0 text-right text-[11px] text-gray-500">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Per-rating rows */}
      <div className="space-y-2">
        {items.map((item) => {
          const when = item.createdAt ? new Date(item.createdAt) : null;
          const interactive = typeof item.onOpen === 'function';
          return (
            <div
              key={item.key}
              {...(interactive
                ? {
                    role: 'button',
                    tabIndex: 0,
                    onClick: item.onOpen,
                    onKeyDown: (e: React.KeyboardEvent) => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); item.onOpen?.(); }
                    },
                  }
                : {})}
              className={`rounded-xl border border-gray-100 bg-white px-3.5 py-3 dark:border-slate-700 dark:bg-slate-900/40 ${
                interactive
                  ? 'cursor-pointer transition-all hover:border-gray-200 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-[#2548AB]/30'
                  : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Stars rating={item.rating} />
                  {item.badge}
                  {item.orderNumber && (
                    <span className="font-mono text-[11px] font-semibold text-gray-500">{item.orderNumber}</span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {when && <span className="text-[10px] text-gray-400">{formatMerchantDate(when)}</span>}
                  {item.action}
                </div>
              </div>
              {item.personLabel && <p className="mt-1 text-[11px] text-gray-500">{item.personLabel}</p>}
              {item.comment && <p className="mt-1.5 text-[12px] text-gray-800 dark:text-slate-200">{item.comment}</p>}
              {item.tags && item.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-slate-800 dark:text-slate-300">{tag}</span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RatingsPanel;
