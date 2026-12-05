import { ORDER_STATUS_LABELS } from '../../../../services/orderStatus';
import { translate } from '../../../../services/i18n';

/**
 * Driver-facing status labels. Identical to the canonical vocabulary
 * (`ORDER_STATUS_LABELS`) except `assigned` reads the shorter "Assigned" —
 * inside the driver's own app "Driver assigned" is redundant. Centralized here
 * so the driver pane, table, and detail panel all read the same word and can't
 * drift apart. Comparison keys stay the lowercase snake_case status values;
 * only the display label is overridden.
 */
export const DRIVER_STATUS_LABELS: Record<string, string> = {
  ...ORDER_STATUS_LABELS,
  assigned: 'Assigned',
};

/** Display label for a driver-facing status, with a humanised fallback for any
 *  unexpected value so the UI never shows a raw snake_case token. */
export const driverStatusLabel = (status: string | null | undefined): string => {
  if (!status) return '';
  // Shown in the driver's language: the `driver.orderStatus.*` keys carry the
  // same English words as DRIVER_STATUS_LABELS (a test keeps the two equal).
  // Callers re-render on a language change because they use `useTranslator`.
  const key = `driver.orderStatus.${status}`;
  const localised = translate(key);
  if (localised !== key) return localised;
  if (status in DRIVER_STATUS_LABELS) return DRIVER_STATUS_LABELS[status];
  const s = status.replace(/[_-]+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '';
};

/** The canonical (merchant-facing) wording, translated: identical to
 *  `driverStatusLabel` except `assigned` reads "Driver assigned". */
export const canonicalStatusLabel = (status: string | null | undefined): string =>
  status === 'assigned' ? translate('driver.orderStatus.assignedFull') : driverStatusLabel(status);
