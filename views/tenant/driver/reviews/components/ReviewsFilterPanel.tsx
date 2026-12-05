import React from 'react';
import {
  FILTER_STYLES,
  MultiSelectDropdown,
  SingleSelect,
  ClearAllButton,
  type MultiSelectOption,
} from '../../../../../components/common/FilterDropdown';
import type { ReviewFilterState } from '../types';

/** Advanced filters for the reviews table — rating, quick-feedback tags and
 *  written-comment presence. Dates live in the toolbar's DateRangePicker. */
const ReviewsFilterPanel: React.FC<{
  filters: ReviewFilterState;
  onChange: (f: ReviewFilterState) => void;
  onClear: () => void;
  tagOptions: MultiSelectOption[];
}> = ({ filters, onChange, onClear, tagOptions }) => {
  const activeCount = [
    filters.ratings.length > 0,
    filters.tags.length > 0,
    filters.comment !== 'all',
  ].filter(Boolean).length;

  return (
    <div className={FILTER_STYLES.panel}>
      {activeCount > 0 && (
        <div className="flex justify-end mb-2.5">
          <ClearAllButton count={activeCount} onClear={onClear} />
        </div>
      )}
      <div className={`${FILTER_STYLES.grid} grid-cols-2 sm:grid-cols-3`}>
        <MultiSelectDropdown
          label="Rating"
          selected={filters.ratings}
          options={[
            { value: '5', label: '5 stars', dotColor: 'bg-emerald-500' },
            { value: '4', label: '4 stars', dotColor: 'bg-emerald-400' },
            { value: '3', label: '3 stars', dotColor: 'bg-amber-400' },
            { value: '2', label: '2 stars', dotColor: 'bg-rose-400' },
            { value: '1', label: '1 star', dotColor: 'bg-rose-500' },
          ]}
          onChange={(v) => onChange({ ...filters, ratings: v })}
          placeholder="All ratings"
          allLabel="All ratings"
        />
        <MultiSelectDropdown
          label="Feedback tags"
          selected={filters.tags}
          options={tagOptions}
          onChange={(v) => onChange({ ...filters, tags: v })}
          placeholder="All tags"
          allLabel="All tags"
          searchable
        />
        <SingleSelect
          label="Comment"
          value={filters.comment}
          options={[
            { value: 'with', label: 'With a written comment' },
            { value: 'without', label: 'Stars or tags only' },
          ]}
          onChange={(v) => onChange({ ...filters, comment: (v as ReviewFilterState['comment']) })}
          placeholder="All reviews"
        />
      </div>
    </div>
  );
};

export default ReviewsFilterPanel;
