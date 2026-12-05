/**
 * Tiny relative-time formatter for the notification dropdown / list. Avoids
 * pulling in a dependency like date-fns just for one call site. Mirrors the
 * "5m ago / 2h ago / 3d ago" style the rest of the dashboard uses.
 */
export function formatRelativeTime(input: string | Date | null | undefined): string {
  if (!input) return '';
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';

  const now = Date.now();
  const diffSec = Math.round((now - date.getTime()) / 1000);

  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  if (diffDay < 30) return `${Math.floor(diffDay / 7)}w ago`;

  // Older than a month — show a date instead of a stretching unit count.
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * How long an order has been alive, as a compact duration ("14m", "2h 05m",
 * "3d 4h"). Distinct from {@link formatRelativeTime}: this is the elapsed-time
 * badge shown next to an order on the merchant + driver boards, where the
 * minutes matter for the first hours ("2h" hides a 2h59m order that is about
 * to breach), and it deliberately carries no "ago" so call sites can word it
 * ("Placed 2h 05m ago", "Waiting 14m").
 *
 * Returns '' for a missing / unparseable timestamp so callers can render
 * nothing rather than a placeholder. A clock skew that puts the stamp in the
 * future clamps to 0 instead of showing a negative age.
 */
export function formatElapsed(input: string | Date | null | undefined, now: number = Date.now()): string {
  if (!input) return '';
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';

  const totalMin = Math.max(0, Math.floor((now - date.getTime()) / 60000));
  if (totalMin < 1) return '<1m';
  if (totalMin < 60) return `${totalMin}m`;

  const totalHr = Math.floor(totalMin / 60);
  if (totalHr < 24) {
    const mins = totalMin % 60;
    return mins === 0 ? `${totalHr}h` : `${totalHr}h ${String(mins).padStart(2, '0')}m`;
  }

  const days = Math.floor(totalHr / 24);
  const hrs = totalHr % 24;
  if (days < 7) return hrs === 0 ? `${days}d` : `${days}d ${hrs}h`;
  return `${days}d`;
}
