export interface ReviewFilterState {
  /** Star values as strings ('1'..'5'); empty = all ratings. Shared by the
   *  distribution chips and the advanced-filter dropdown. */
  ratings: string[];
  /** Quick-feedback tags; a review matches when it carries ANY selected tag. */
  tags: string[];
  /** Written-comment presence: 'with' = has text, 'without' = stars/tags only. */
  comment: 'all' | 'with' | 'without';
  dateFrom: string;
  dateTo: string;
}
