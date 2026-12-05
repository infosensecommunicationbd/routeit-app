import { getMerchantTimezone, utcIsoToMerchantWallParts } from './date';

/**
 * "Now" on the merchant's clock, as a Date whose LOCAL fields (getFullYear,
 * getMonth, getDate, getHours, getMinutes) read the merchant's wall time.
 *
 * Calendar / slot pickers hold wall-clock strings ("2026-12-05", "14:00") that
 * are later converted to a UTC instant with `wallTimeToUtcIso`. Comparing those
 * against the browser's own `new Date()` marks the wrong day and hours as past
 * whenever the viewer is in another timezone, so they compare against this.
 * The returned Date is only for reading those fields — it is not the real
 * instant, so never send it to the server.
 */
export function merchantNowWall(
  at: Date = new Date(),
  tz: string = getMerchantTimezone(),
): Date {
  const parts = utcIsoToMerchantWallParts(at.toISOString(), tz);
  if (!parts) return at;
  const [y, mo, d] = parts.date.split('-').map(Number);
  const [h, mi] = parts.time.split(':').map(Number);
  return new Date(y, mo - 1, d, h, mi, at.getSeconds());
}
