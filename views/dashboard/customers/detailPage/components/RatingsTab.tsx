import React from 'react';
import { normalizeOrderNumber } from '../../../../../services/orders';
import RatingsPanel, { type RatingsPanelItem } from '../../../../../components/common/RatingsPanel';
import type { RatingsTabProps } from '../types';

/**
 * Reputation ratings the customer has RECEIVED — the mirror of the driver
 * reviews view, but for the customer. Ratings come from drivers who delivered
 * to them and from the store (merchant). Distinct from the Feedback tab, which
 * shows the customer's own reviews of their deliveries.
 *
 * Presentation is the shared {@link RatingsPanel} (identical to the driver
 * Reviews tab); this tab only maps the data + adds the per-row rater badge and
 * merchant-only Edit control.
 */
const RaterBadge: React.FC<{ raterType: 'driver' | 'merchant' }> = ({ raterType }) => {
  const isDriver = raterType === 'driver';
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${
        isDriver
          ? 'text-sky-700 bg-sky-50 border-sky-200 dark:text-sky-100 dark:bg-sky-500/20 dark:border-sky-400/40'
          : 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:text-indigo-100 dark:bg-indigo-500/20 dark:border-indigo-400/40'
      }`}
    >
      {isDriver ? (
        <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 13l1.5-4a2 2 0 011.9-1.4h11.2a2 2 0 011.9 1.4L21 13v4a1 1 0 01-1 1h-1.5M5.5 18H4a1 1 0 01-1-1v-4M3 13h18" /></svg>
      ) : (
        <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 7v14m18-14v14M5 21V7l7-4 9 4v14M9 9h1m-1 4h1m-1 4h1m4-8h1m-1 4h1m-1 4h1" /></svg>
      )}
      {isDriver ? 'Driver' : 'Store'}
    </span>
  );
};

const RatingsTab: React.FC<RatingsTabProps> = ({ ratings, summary, isLoading, onEditRating }) => {
  if (isLoading) return <p className="text-[12px] text-gray-400 italic">Loading ratings…</p>;

  const total = summary?.total ?? ratings.length;
  const average = summary?.average ?? 0;
  const distribution = summary?.distribution ?? { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  const items: RatingsPanelItem[] = ratings.map((r) => ({
    key: `${r.rater_type}-${r.id}`,
    rating: r.rating,
    comment: r.comment,
    tags: r.tags,
    createdAt: r.created_at,
    orderNumber: r.order_number ? normalizeOrderNumber(r.order_number) : null,
    personLabel: r.rater_name,
    badge: <RaterBadge raterType={r.rater_type} />,
    action: (
      <button
        type="button"
        onClick={() => onEditRating(r)}
        className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-gray-600 transition hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
        Edit
      </button>
    ),
  }));

  return (
    <RatingsPanel
      average={average}
      total={total}
      distribution={distribution}
      items={items}
      emptyTitle="No ratings yet"
      emptySubtitle="Ratings from drivers and the store appear here after completed orders"
    />
  );
};

export default RatingsTab;
