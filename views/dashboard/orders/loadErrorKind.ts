/**
 * What kind of failure a single-order load was, so the order page can word it
 * properly instead of calling every failure "Order not found".
 *
 * `OrderApiError` carries the API's message and `error_code` but not the HTTP
 * status, so the kind is read from the error's name and message. When the
 * error type gains a `status`, switch on that instead and delete the regexes.
 */
export type OrderLoadErrorKind = 'not_found' | 'forbidden' | 'failed';

const NOT_FOUND = /\bnot found\b|no query results|does not exist|http 404/i;
const FORBIDDEN = /\bforbidden\b|\bpermission\b|not authori[sz]ed|do(?:es)? not have access|don't have access|http 403|unauthori[sz]ed to/i;

export function classifyOrderLoadError(err: unknown): OrderLoadErrorKind {
  if (err instanceof Error) {
    // A timeout / dropped connection says nothing about the order itself.
    if (err.name === 'TimeoutError' || err.name === 'TypeError') return 'failed';
    if (FORBIDDEN.test(err.message)) return 'forbidden';
    if (NOT_FOUND.test(err.message)) return 'not_found';
  }
  return 'failed';
}
