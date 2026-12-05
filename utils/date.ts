import { getUtcOffsetMinutes } from './regional';
import { getAuthSession } from '../services/auth';
import { getCachedMerchantBrand } from '../services/merchantBrand';

/**
 * Local calendar date as `YYYY-MM-DD`.
 *
 * Never use `toISOString().split('T')[0]` for day boundaries — it returns the
 * UTC day, which is *yesterday* for part of the local day in any UTC+ zone.
 * That skew made the deliveries board's default date window silently hide
 * orders created after UTC midnight (they exist, the counts included them,
 * the list didn't show them).
 */
export const localYmd = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Backend default when a tenant has never set a timezone (mirrors the API). */
export const DEFAULT_MERCHANT_TIMEZONE = 'America/New_York';

/**
 * The merchant's IANA timezone — the single clock every app renders in.
 * Reads the session tenant first (present after login for merchant, driver,
 * and customer actors), then the cached merchant brand (merchant surfaces
 * before the session refresh), then the backend default. Never throws.
 */
export function getMerchantTimezone(): string {
  const fromSession = getAuthSession()?.tenant?.timezone;
  if (fromSession) return fromSession;
  const fromBrand = getCachedMerchantBrand().timezone;
  if (fromBrand) return fromBrand;
  return DEFAULT_MERCHANT_TIMEZONE;
}

/**
 * The hour (0–23) on the merchant's clock at `at`. Anything that depends on
 * the time of day — a greeting, "open now" — reads this, never
 * `new Date().getHours()`, which is the viewer's own clock.
 */
export function merchantHour(at: Date = new Date(), tz: string = getMerchantTimezone()): number {
  try {
    const hour = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false }).format(at);
    const parsed = Number.parseInt(hour, 10);
    // Some engines print midnight as 24.
    return Number.isFinite(parsed) ? parsed % 24 : at.getHours();
  } catch {
    return at.getHours();
  }
}

/** "Good morning" / "Good afternoon" / "Good evening", by the merchant's clock. */
export function merchantGreeting(at: Date = new Date(), tz: string = getMerchantTimezone()): string {
  const hour = merchantHour(at, tz);
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Convert a wall-clock date + time ENTERED IN `timezone` to the exact UTC
 * instant it denotes, as an ISO string with a trailing `Z`.
 *
 * There is no native "parse this wall time as if in zone X", so: treat the
 * wall time as UTC to get a first guess, read the zone's real offset at that
 * guess (DST-aware), subtract it, then re-read once at the corrected instant
 * to settle DST-boundary cases. Built only from numeric `Date.UTC(...)` — it
 * never touches `new Date("YYYY-MM-DD HH:mm")` (unreliable space-separator on
 * Safari/JSC) or `new Date(localString)` (browser-zone anchored).
 *
 * `date` is `YYYY-MM-DD`, `time` is `HH:MM` (24h). Returns '' when either part
 * is missing/malformed so callers can gate exactly as before.
 */
export function wallTimeToUtcIso(date: string, time: string, timezone: string): string {
  if (!date || !time) return '';
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!dm || !tm) return '';
  const y = +dm[1], mo = +dm[2], d = +dm[3], hh = +tm[1], mi = +tm[2];
  const guess = Date.UTC(y, mo - 1, d, hh, mi, 0);
  const off1 = getUtcOffsetMinutes(timezone, new Date(guess));
  if (off1 === null) return new Date(guess).toISOString();
  let utc = guess - off1 * 60_000;
  const off2 = getUtcOffsetMinutes(timezone, new Date(utc));
  if (off2 !== null && off2 !== off1) utc = guess - off2 * 60_000;
  return new Date(utc).toISOString();
}

/**
 * Inverse of {@link wallTimeToUtcIso}: read a stored UTC instant back as the
 * `{ date: 'YYYY-MM-DD', time: 'HH:MM' }` wall clock IN `timezone`, so an
 * edit form re-presents the same merchant-local time it was saved as (rather
 * than the browser's). Returns null on an unparseable/invalid instant.
 */
export function utcIsoToMerchantWallParts(
  iso: string | null | undefined,
  timezone: string,
): { date: string; time: string } | null {
  if (!iso) return null;
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(instant);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    let hour = get('hour');
    if (hour === '24') hour = '00'; // some engines emit 24 for midnight
    const date = `${get('year')}-${get('month')}-${get('day')}`;
    const time = `${hour}:${get('minute')}`;
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time) ? { date, time } : null;
  } catch {
    return null;
  }
}

/** Coerce an ISO string / epoch ms / Date to a valid Date, or null. */
function toDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Format an absolute instant in the merchant's timezone. `tz` defaults to
 * {@link getMerchantTimezone} — pass a resolved value in hot list/table paths
 * to avoid re-reading the session per row. Returns '' for missing/invalid
 * input so callers keep their own placeholder ('-', '') behavior.
 */
export function formatInMerchantTz(
  value: string | number | Date | null | undefined,
  opts: Intl.DateTimeFormatOptions,
  tz: string = getMerchantTimezone(),
): string {
  const d = toDate(value);
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat('en-US', { ...opts, timeZone: tz }).format(d);
  } catch {
    return new Intl.DateTimeFormat('en-US', opts).format(d);
  }
}

/**
 * Parse a backend datetime string into a Date, treating a zone-less value as
 * UTC — never the browser's local zone.
 *
 * The API emits ISO-8601 with a trailing `Z` (`2026-07-15T03:05:00.000000Z`),
 * which `new Date` reads correctly. But a naive `YYYY-MM-DD HH:mm[:ss]` value
 * (e.g. the trimmed list `date` field) is parsed by `new Date` as *browser-
 * local* time, so once run through {@link formatInMerchantTz} it renders hours
 * off. When one surface reads an instant as ISO and another reads the same
 * instant as a naive string, their times disagree — exactly how the order
 * Time-tracking "Created" row could differ from the "Placed" field. This
 * normalizes both: a `Z`/offset-bearing string is parsed as-is; a bare
 * wall-clock string is anchored to UTC by inserting `T` and appending `Z`.
 * Returns null for missing/unparseable input so callers keep their placeholders.
 */
export function parseServerDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  let s = value.trim();
  // Already carries a zone (trailing Z, or a ±HH:MM / ±HHMM offset) → trust it.
  const hasZone = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(s);
  if (!hasZone) {
    const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/.exec(s);
    if (m) s = `${m[1]}T${m[2]}Z`;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Convenience presets matching the shapes used across the apps. Each accepts an
// optional pre-resolved `tz` for hot paths.
export const formatMerchantDate = (v: string | number | Date | null | undefined, tz?: string) =>
  formatInMerchantTz(v, { month: 'short', day: 'numeric', year: 'numeric' }, tz);

export const formatMerchantShortDate = (v: string | number | Date | null | undefined, tz?: string) =>
  formatInMerchantTz(v, { month: 'short', day: 'numeric' }, tz);

export const formatMerchantTime = (v: string | number | Date | null | undefined, tz?: string) =>
  formatInMerchantTz(v, { hour: 'numeric', minute: '2-digit' }, tz);

export const formatMerchantDateTime = (v: string | number | Date | null | undefined, tz?: string) =>
  formatInMerchantTz(v, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }, tz);

/**
 * THE order-timestamp format — "Jul 22, 03:05 PM" in the merchant timezone.
 *
 * Every order-detail stamp (Created, Last updated, Delivered at, Est.
 * delivery, cancelled at, recent events) goes through this one function so the
 * merchant and customer order pages can never print the same instant two
 * different ways. It is the merchant option set (no year, 2-digit hour) — the
 * customer page previously added a year and used `hour: 'numeric'`.
 *
 * Accepts a Date (merchant call sites hold parsed Dates) or a raw backend
 * string, which is run through {@link parseServerDate} so a zone-less
 * `YYYY-MM-DD HH:mm` value is read as UTC rather than browser-local. Returns
 * '' for missing/unparseable input so callers keep their own placeholder.
 */
export const formatOrderStamp = (v: string | number | Date | null | undefined, tz?: string) =>
  formatInMerchantTz(parseServerDate(v), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }, tz);

/**
 * A billing campaign's window date (`starts_at` / `ends_at`), as the calendar
 * day the admin set.
 *
 * Campaign windows are whole days in UTC on the server (an end date is
 * 23:59:59 UTC), so they are shown in UTC: formatted in the viewer's zone, an
 * offer ending 30 November read "1 December" anywhere east of London.
 */
export const formatCampaignDate = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString(undefined, { timeZone: 'UTC' });
};
