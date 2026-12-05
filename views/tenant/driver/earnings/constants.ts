import type { PayoutFilterState, RequestFilterState } from './types';

export const EMPTY_PAYOUT_FILTERS: PayoutFilterState = { status: [], source: [], dateFrom: '', dateTo: '' };
export const EMPTY_REQUEST_FILTERS: RequestFilterState = { status: [], dateFrom: '', dateTo: '' };

// Only 'manual_request' payouts are ever created today (no auto-weekly
// generator exists), so the 'Auto weekly' source filter matched nothing.
export const PAYOUT_SOURCE_OPTIONS = [
  { value: 'manual_request', label: 'Manual request' },
];

/** Lower bound on a payout request - kept client-side as guardrail so the
 *  driver gets immediate feedback before we round-trip to the API. The
 *  backend still has the canonical floor and will 422 if mismatched. */
export const MIN_PAYOUT_AMOUNT = 50;
