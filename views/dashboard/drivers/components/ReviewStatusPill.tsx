import React from 'react';

/*
 * The one pill for a reviewable item's state — documents, vehicle photos and
 * the vehicle itself all read from this map, so "Verified" is the same green
 * everywhere the merchant looks.
 */

export type ReviewStatus = 'pending' | 'verified' | 'rejected';
export type ReviewSlotStatus = ReviewStatus | 'not_uploaded';

const STYLES: Record<ReviewSlotStatus, { cls: string; dot?: string; label: string }> = {
  not_uploaded: {
    cls: 'bg-gray-50 text-gray-600 border-gray-200 dark:bg-slate-700/60 dark:text-slate-200 dark:border-slate-600',
    label: 'Not uploaded',
  },
  pending: {
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/30',
    dot: 'bg-amber-500 animate-pulse motion-reduce:animate-none',
    label: 'Pending review',
  },
  verified: {
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/30',
    label: 'Verified',
  },
  rejected: {
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:border-rose-500/30',
    label: 'Rejected',
  },
};

export const reviewStatusLabel = (status: ReviewSlotStatus): string => STYLES[status].label;

const ReviewStatusPill: React.FC<{
  status: ReviewSlotStatus;
  /** `xs` is the overlay badge on a photo tile; `sm` the inline row pill. */
  size?: 'xs' | 'sm';
  label?: string;
  className?: string;
}> = ({ status, size = 'sm', label, className = '' }) => {
  const style = STYLES[status];
  const sizing = size === 'xs' ? 'text-[9px] px-1.5 py-0.5' : 'text-[10px] px-2 py-0.5 gap-1.5';
  return (
    <span className={`inline-flex items-center rounded-full border font-semibold ${sizing} ${style.cls} ${className}`}>
      {style.dot && size === 'sm' && <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />}
      {label ?? style.label}
    </span>
  );
};

export default ReviewStatusPill;
