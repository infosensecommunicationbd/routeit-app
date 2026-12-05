/**
 * The one date-time shape for admin list/table cells: "Dec 4, 2026, 3:53 am",
 * in the viewer's local time zone. Pages where times matter (audit log,
 * support tickets, invoices) state the zone once with ADMIN_TIMES_CAPTION.
 */
export const ADMIN_TIMES_CAPTION = 'Times shown in your local time';

const dateTimeFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** Formats an ISO timestamp; returns `fallback` for empty or unparseable input. */
export function formatAdminDateTime(iso: string | null | undefined, fallback = '-'): string {
  if (!iso) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  return dateTimeFormat.format(date).replace(/\s?([AP]M)$/, (_, m: string) => ` ${m.toLowerCase()}`);
}
