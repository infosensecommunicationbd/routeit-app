import type { ReviewFilterState } from './types';

export const EMPTY_REVIEW_FILTERS: ReviewFilterState = {
  ratings: [],
  tags: [],
  comment: 'all',
  dateFrom: '',
  dateTo: '',
};
