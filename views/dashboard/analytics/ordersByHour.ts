import { merchantHour } from '../../../utils/date';

/** "0" → "12 am", "15" → "3 pm" — hour labels in the same 12-hour style as the rest of the app. */
export const formatHour12 = (hour: number): string => {
  const h = ((Math.trunc(hour) % 24) + 24) % 24;
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'am' : 'pm'}`;
};

/**
 * Orders per hour of day (0–23) on the MERCHANT clock. The service-level
 * bucketing reads the browser's hour, so the same data peaked at a different
 * hour for each viewer.
 */
export const bucketOrdersByMerchantHour = (
  createdAt: Array<string | number | Date>,
  tz?: string,
): Array<{ hour: number; orders: number }> => {
  const counts = Array.from({ length: 24 }, () => 0);
  for (const value of createdAt) {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) continue;
    counts[merchantHour(d, tz)] += 1;
  }
  return counts.map((orders, hour) => ({ hour, orders }));
};
