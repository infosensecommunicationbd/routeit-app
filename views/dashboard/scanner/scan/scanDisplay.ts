import type { ScanFormat, ScanRecord, ScanStage } from '../../../../services/scanning';
import { formatOrderStamp } from '../../../../utils/date';

/**
 * How a scan is worded and coloured, in one place, so the Scan tab and the
 * Scan log can never describe the same scan two different ways.
 */

export const SCAN_STAGES: ReadonlyArray<{ key: ScanStage; label: string; hint: string }> = [
  { key: 'pickup', label: 'Pickup', hint: 'Parcels leaving your store or warehouse.' },
  { key: 'checkpoint', label: 'Checkpoint', hint: 'Sorting, or a handover along the way.' },
  { key: 'delivery', label: 'Delivery', hint: "At the customer's door, before handing over." },
];

export function scanStageLabel(stage: string): string {
  return SCAN_STAGES.find((s) => s.key === stage)?.label ?? stage;
}

/**
 * How the code was entered: which of the label's two codes was read (by a
 * handheld scanner or by the camera — both read the same thing), or that
 * somebody typed it, which is the weaker claim.
 */
export const SCAN_FORMAT_LABELS: Record<ScanFormat, string> = {
  qr: 'QR code',
  barcode: 'Barcode',
  manual: 'Typed',
};

/**
 * The three answers a scan can give.
 *
 *  - `ok`   the parcel belongs to an open order (or is a label made by hand);
 *  - `warn` the parcel is real, but something about it needs a look;
 *  - `miss` the code is not on this account.
 */
export type ScanTone = 'ok' | 'warn' | 'miss';

export function scanTone(scan: Pick<ScanRecord, 'matched' | 'result'>): ScanTone {
  if (!scan.matched) return 'miss';
  return scan.result === 'ok' || scan.result === 'label_only' ? 'ok' : 'warn';
}

export const SCAN_TONES: Record<ScanTone, { label: string; dot: string; chip: string; card: string }> = {
  ok: {
    label: 'Verified',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-100 text-emerald-700',
    card: 'border-emerald-200 bg-emerald-50',
  },
  warn: {
    label: 'Check this',
    dot: 'bg-amber-500',
    chip: 'bg-amber-100 text-amber-800',
    card: 'border-amber-200 bg-amber-50',
  },
  miss: {
    label: 'No match',
    dot: 'bg-rose-500',
    chip: 'bg-rose-100 text-rose-700',
    card: 'border-rose-200 bg-rose-50',
  },
};

/** "Dec 4, 08:31 AM" in the store's timezone — the order pages' own stamp. */
export function scanTime(iso: string | null | undefined): string {
  return formatOrderStamp(iso) || '-';
}

/**
 * What to show as the name of a scanned thing: its order number, else its
 * label number, else the code as it was read (shortened — a QR code holds
 * three numbers in one long string).
 */
export function scanSubject(scan: Pick<ScanRecord, 'code' | 'order_number' | 'label_number'>): string {
  if (scan.order_number) return scan.order_number;
  if (scan.label_number) return scan.label_number;
  return scan.code.length > 28 ? `${scan.code.slice(0, 27)}…` : scan.code;
}
