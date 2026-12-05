import React, { useCallback, useMemo, useState } from 'react';
import type { DeliveryReviewRecord } from '../../../services/driverApp';
import { useTranslator } from '../../../services/i18n';
import { normalizeOrderNumber } from '../../../services/orders';
import { formatInMerchantTz } from '../../../utils/date';
import { downloadCsv } from '../../../utils/exportCsv';
import DataTable, { type DataTableApi } from '../../../components/common/DataTable';
import { FilterButton } from '../../../components/common/FilterDropdown';
import { DateRangePicker } from '../../dashboard/orders/components/DateRangePicker';
import EmptyState from '../../../components/common/EmptyState';
import InlineLoader from '../../../components/common/InlineLoader';
import { useDriverReviews } from './reviews/useDriverReviews';
import { EMPTY_REVIEW_FILTERS } from './reviews/constants';
import ReviewStars from './reviews/components/ReviewStars';
import RatingChips from './reviews/components/RatingChips';
import ReviewsFilterPanel from './reviews/components/ReviewsFilterPanel';
import ReviewsBulkBar from './reviews/components/ReviewsBulkBar';
import { buildReviewColumns } from './reviews/components/reviewColumns';

/*
 * Driver Reviews — list-first redesign. The old page spent half the viewport
 * on four stat cards plus a full-width histogram before the first review was
 * visible. The list is what a driver acts on, so the summary collapsed into
 * the title row (average + count + negative alert) and the histogram now
 * lives INSIDE the filter bar: each rating chip carries its count and a
 * micro-bar, and clicking it filters the table. Filters (rating / tags /
 * comment presence / date range), column sorting, text search, multi-select
 * with bulk CSV export, and per-view CSV export all follow the driver
 * Earnings table idiom.
 */

const DriverReviewsView: React.FC = () => {
  const { t } = useTranslator();
  const {
    reviews,
    summary,
    filtered,
    isLoading,
    error,
    reload,
    tz,
    filters,
    setFilters,
    toggleRating,
    activeFilterCount,
    ratingCounts,
    tagOptions,
  } = useDriverReviews();

  const [showFilters, setShowFilters] = useState(false);
  const [selectedRows, setSelectedRows] = useState<DeliveryReviewRecord[]>([]);
  const [gridApi, setGridApi] = useState<DataTableApi | null>(null);

  const columns = useMemo(() => buildReviewColumns(tz), [tz]);

  const total = summary?.total ?? 0;
  const average = summary?.average ?? 0;
  const negativeCount = (summary?.distribution?.['1'] ?? 0) + (summary?.distribution?.['2'] ?? 0);

  // The list is fetched capped (most recent first) while the title-row summary
  // reports the true totals — when they diverge, the table labels itself
  // honestly so the numbers can't silently contradict each other.
  const isPartialTable = total > reviews.length;
  const csvFileName = isPartialTable
    ? `driver-reviews-recent-${reviews.length}-of-${total}`
    : 'driver-reviews';

  const clearSelection = useCallback(() => {
    gridApi?.deselectAll();
    setSelectedRows([]);
  }, [gridApi]);

  const exportSelected = useCallback(() => {
    const headers = ['Date', 'Customer', 'Rating', 'Comment', 'Tags', 'Order'];
    const rows = selectedRows.map((r) => [
      r.created_at ? formatInMerchantTz(r.created_at, { year: 'numeric', month: 'numeric', day: 'numeric' }, tz) : '',
      r.customer_name ?? '',
      r.rating,
      (r.comment ?? '').trim(),
      r.tags.join('; '),
      normalizeOrderNumber(r.order_number) || `#${r.order_id}`,
    ]);
    downloadCsv(headers, rows, `driver-reviews-selected-${rows.length}.csv`);
  }, [selectedRows, tz]);

  return (
    <div className="dashboard-page">
      {/* Title row doubles as the summary — the four stat cards it replaces. */}
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <h1 className="text-[20px] font-bold text-gray-900 dark:text-slate-100">Customer reviews</h1>
          <p className="text-[12px] text-gray-500 dark:text-slate-400 mt-0.5">See what customers are saying about your deliveries.</p>
        </div>
        {total > 0 && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[18px] font-bold leading-none text-gray-900 dark:text-slate-100 tabular-nums">{average.toFixed(1)}</span>
              <ReviewStars rating={Math.round(average)} size="md" />
              <span className="text-[12px] text-gray-500 dark:text-slate-400">
                {total} review{total !== 1 ? 's' : ''}
              </span>
            </div>
            {negativeCount > 0 && (
              <button
                type="button"
                onClick={() => setFilters({ ...filters, ratings: ['1', '2'] })}
                title="Show only 1-2 star reviews"
                className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600 transition-colors hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
              >
                {negativeCount} negative
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 dark:bg-rose-950/40 dark:border-rose-900">
          <span className="text-[12px] font-medium text-rose-700 dark:text-rose-300">{error}</span>
          <button type="button" onClick={() => void reload()} className="text-[11px] font-semibold text-rose-700 underline hover:text-rose-900 dark:text-rose-300 dark:hover:text-rose-100">
            Retry
          </button>
        </div>
      )}

      {isLoading && reviews.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <InlineLoader message={t('common.loading')} />
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <EmptyState
            message="No reviews yet"
            hint="Customer ratings land here after you complete deliveries."
          />
        </div>
      ) : (
        <>
          {/* Distribution-as-filter: the chips ARE the histogram. */}
          <div className="mb-3">
            <RatingChips
              counts={ratingCounts}
              total={reviews.length}
              selected={filters.ratings}
              onToggle={toggleRating}
              onClearRatings={() => setFilters({ ...filters, ratings: [] })}
            />
          </div>

          <ReviewsBulkBar
            count={selectedRows.length}
            onExport={exportSelected}
            onClearSelection={clearSelection}
          />

          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:bg-slate-900 dark:border-slate-800">
            {isPartialTable && (
              <div className="border-b border-gray-100 px-5 py-2 dark:border-slate-800">
                <p className="text-[12px] text-gray-500 dark:text-slate-400">
                  Showing {reviews.length} most recent of {total}
                </p>
              </div>
            )}
            <DataTable<DeliveryReviewRecord>
              rows={filtered}
              columns={columns}
              rowIdField="id"
              density="compact"
              pagination
              paginationPageSize={10}
              paginationPageSizeOptions={[10, 25, 50, 100]}
              rowSelection="multiple"
              selectedRowIds={selectedRows.map((r) => String(r.id))}
              onSelectionChanged={setSelectedRows}
              onGridReady={setGridApi}
              searchPlaceholder="Search reviews…"
              showColumnToggle
              noRowsMessage="No reviews match your filters"
              csvFileName={csvFileName}
              enableCsvExport
              filterPanel={
                showFilters ? (
                  <ReviewsFilterPanel
                    filters={filters}
                    onChange={setFilters}
                    onClear={() => setFilters({ ...EMPTY_REVIEW_FILTERS, dateFrom: filters.dateFrom, dateTo: filters.dateTo })}
                    tagOptions={tagOptions}
                  />
                ) : undefined
              }
              toolbarStart={
                <FilterButton
                  showFilters={showFilters}
                  onToggle={() => setShowFilters((v) => !v)}
                  activeCount={activeFilterCount}
                />
              }
              toolbarCenter={
                <DateRangePicker
                  dateFrom={filters.dateFrom}
                  dateTo={filters.dateTo}
                  onApply={(from, to) => setFilters({ ...filters, dateFrom: from, dateTo: to })}
                />
              }
            />
          </div>
        </>
      )}
    </div>
  );
};

export default DriverReviewsView;
