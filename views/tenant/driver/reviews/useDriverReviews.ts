import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDriverReviews, type DeliveryReviewRecord, type DriverReviewsResponse } from '../../../../services/driverApp';
import { getMerchantTimezone, utcIsoToMerchantWallParts } from '../../../../utils/date';
import type { MultiSelectOption } from '../../../../components/common/FilterDropdown';
import { EMPTY_REVIEW_FILTERS } from './constants';
import type { ReviewFilterState } from './types';

/**
 * Data + filter state for the driver Reviews page. The list is the page:
 * everything here exists to slice the loaded reviews (rating, tag, comment
 * presence, date range) before they reach the DataTable, which adds its own
 * text search and column sorting on top.
 */
export function useDriverReviews() {
  const [data, setData] = useState<DriverReviewsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ReviewFilterState>(EMPTY_REVIEW_FILTERS);

  const tz = useMemo(() => getMerchantTimezone(), []);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      // 200 most recent — enough for client-side filtering to be honest for
      // virtually every driver. When more exist, the table labels itself
      // "showing N most recent of T" (full server-side pagination deferred).
      setData(await fetchDriverReviews(200));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load reviews.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const reviews = useMemo(() => data?.reviews ?? [], [data]);
  const summary = data?.summary;

  /** Chip counts come from the LOADED rows so a chip's number always matches
   *  the rows the table can actually show (the summary strip reports the true
   *  all-time totals separately). */
  const ratingCounts = useMemo(() => {
    const counts: Record<string, number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
    for (const r of reviews) {
      const key = String(r.rating);
      if (key in counts) counts[key] += 1;
    }
    return counts;
  }, [reviews]);

  /** Every quick-feedback tag customers have used, most frequent first. */
  const tagOptions = useMemo<MultiSelectOption[]>(() => {
    const counts = new Map<string, number>();
    for (const r of reviews) {
      for (const tag of r.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, label: value, count }));
  }, [reviews]);

  const filtered = useMemo(() => {
    const { ratings, tags, comment, dateFrom, dateTo } = filters;
    return reviews.filter((r: DeliveryReviewRecord) => {
      if (ratings.length > 0 && !ratings.includes(String(r.rating))) return false;
      if (tags.length > 0 && !r.tags.some((t) => tags.includes(t))) return false;
      const hasComment = (r.comment ?? '').trim().length > 0;
      if (comment === 'with' && !hasComment) return false;
      if (comment === 'without' && hasComment) return false;
      if (dateFrom || dateTo) {
        // Compare the review's merchant-local calendar day against the picked
        // range, so "Today" means the merchant's today — not UTC's.
        const day = utcIsoToMerchantWallParts(r.created_at, tz)?.date;
        if (!day) return false;
        if (dateFrom && day < dateFrom) return false;
        if (dateTo && day > dateTo) return false;
      }
      return true;
    });
  }, [reviews, filters, tz]);

  const activeFilterCount = useMemo(() => [
    filters.ratings.length > 0,
    filters.tags.length > 0,
    filters.comment !== 'all',
  ].filter(Boolean).length, [filters]);

  const toggleRating = useCallback((value: string) => {
    setFilters((f) => ({
      ...f,
      ratings: f.ratings.includes(value) ? f.ratings.filter((v) => v !== value) : [...f.ratings, value],
    }));
  }, []);

  return {
    reviews,
    summary,
    filtered,
    isLoading,
    error,
    reload: load,
    tz,
    filters,
    setFilters,
    toggleRating,
    activeFilterCount,
    ratingCounts,
    tagOptions,
  };
}
