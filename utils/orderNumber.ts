/** Prefix an order reference with exactly one "#". Stored order numbers can
 *  already carry their hash ("#mdd-0006"), so a bare `#${value}` prints
 *  "##mdd-0006". Returns '' for an empty value. */
export function withSingleHash(value: string | number | null | undefined): string {
  const raw = String(value ?? '').trim().replace(/^#+/, '');
  return raw ? `#${raw}` : '';
}
