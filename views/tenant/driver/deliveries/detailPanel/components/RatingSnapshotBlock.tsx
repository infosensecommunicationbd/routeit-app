import React from 'react';
import type { DriverOrderRatingSnapshot } from '../../../../../../services/driverApp';
import ReviewStars from '../../../reviews/components/ReviewStars';
import { formatInMerchantTz } from '../../../../../../utils/date';

interface RatingSnapshotBlockProps {
  /** Caption above the stars — "Your rating" / "Customer's review". */
  label: string;
  snapshot: DriverOrderRatingSnapshot;
  className?: string;
}

/**
 * Read-only star rating with its comment and tag chips — the one way a
 * submitted rating is shown back inside the driver delivery detail. Used for
 * both directions of the rating system on a finished run: the rating this
 * driver left for the customer (CustomerCard's rated state) and the review
 * the customer left for this delivery (CustomerReviewSection). Same star
 * glyph the driver Reviews page draws, so a score reads identically there.
 */
const RatingSnapshotBlock: React.FC<RatingSnapshotBlockProps> = ({ label, snapshot, className = '' }) => {
  const stamp = snapshot.created_at
    ? formatInMerchantTz(snapshot.created_at, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : null;
  const comment = snapshot.comment?.trim();
  const tags = Array.isArray(snapshot.tags) ? snapshot.tags.filter((t) => t && t.trim()) : [];
  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">{label}</p>
        <div className="flex items-center gap-1.5">
          <ReviewStars rating={snapshot.rating} />
          <span className="text-[11px] font-bold text-gray-900 dark:text-slate-100 tabular-nums">{snapshot.rating}/5</span>
        </div>
      </div>
      {comment && (
        <p className="mt-1 text-[11px] leading-relaxed text-gray-700 dark:text-gray-200 whitespace-pre-wrap">{comment}</p>
      )}
      {tags.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-medium text-gray-600 ring-1 ring-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
      {stamp && (
        <p className="mt-1 text-[10px] text-gray-400 dark:text-gray-500">{stamp}</p>
      )}
    </div>
  );
};

export default RatingSnapshotBlock;
