export type Tab = 'all' | 'pending' | 'paid' | 'requests';

export interface PayoutFilterState {
  status: string[];
  source: string[];
  dateFrom: string;
  dateTo: string;
}

export interface RequestFilterState {
  status: string[];
  dateFrom: string;
  dateTo: string;
}

/** Compact, auto-dismissing toast that mirrors the pattern used by the
 *  customer wallet view (no global toast context lives in the codebase).
 *  Surfaces server messages from 422 responses inline so the driver can
 *  read what went wrong without opening dev tools. */
export type ToastTone = 'success' | 'error';

export interface ToastShape {
  tone: ToastTone;
  message: string;
}
