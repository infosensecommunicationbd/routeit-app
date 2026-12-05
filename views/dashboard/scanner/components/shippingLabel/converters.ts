import type { ApiLabel } from '../../../../../services/labels';
import { getCachedMerchantBrand } from '../../../../../services/merchantBrand';
import { formatMerchantDateTime, formatOrderStamp } from '../../../../../utils/date';
import { formatMoney } from '../../../../../utils/money';
import type { ShippingLabelData } from './types';

/* ================================================================================
 * Field-formatting helpers (date, currency, destination zone)
 * ================================================================================ */

/**
 * The label's printed stamp, "Dec 3, 2026, 3:51 pm" — the merchant's date and
 * time in the merchant's timezone, whichever computer prints it. Spelled-out
 * month so "03/12" can't be read as March 12 or 3 December.
 */
export function formatLabelDate(value: Date | string | number = new Date()): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return formatMerchantDateTime(d).replace(/\s*([AP]M)$/i, (_, m: string) => ` ${m.toLowerCase()}`);
}

// Country names as the browser spells them, for telling "United States" apart
// from a city when it is the last address segment.
const COUNTRY_NAMES: Set<string> = (() => {
  const names = new Set<string>();
  try {
    const display = new Intl.DisplayNames(['en'], { type: 'region' });
    for (let a = 65; a <= 90; a++) {
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        const name = display.of(code);
        if (name && name !== code) names.add(name.toLowerCase());
      }
    }
  } catch {
    // No Intl.DisplayNames: only the explicit fallbacks below apply.
  }
  ['usa', 'u.s.a.', 'us', 'uk', 'u.k.', 'uae'].forEach((n) => names.add(n));
  return names;
})();

/** Trailing token(s) that contain a digit are a postcode, not part of the name. */
const stripPostcode = (segment: string): string => segment.replace(/(\s+[\w-]*\d[\w-]*)+$/, '').trim();

/**
 * The sorting hint printed large on a label: the city, plus the state when the
 * address spells it as a short code ("San Francisco, CA"). Never the country,
 * never a postcode, and never the state on its own — a hub sorts by town, and a
 * street-only address yields nothing rather than a misleading heading.
 *
 * Trailing country and postcode segments are skipped; with at least three
 * segments left the last one is the state / region and the one before it the
 * city. With fewer, the last remaining segment is the best available place.
 */
export function parseDestinationZone(address: string | null | undefined): string {
  if (!address) return '';
  const parts = address.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length > 1 && COUNTRY_NAMES.has(parts[parts.length - 1].toLowerCase())) parts.pop();
  if (parts.length < 2) return '';

  let state = '';
  const last = parts[parts.length - 1];
  const stateWithZip = last.match(/^([A-Za-z]{2,3})\s+[\w-]*\d[\w-]*$/);
  if (stateWithZip) {
    state = stateWithZip[1].toUpperCase();
    parts.pop();
  } else if (/^[\w\s-]*\d[\w\s-]*$/.test(last) && !/[A-Za-z]{4,}/.test(last)) {
    parts.pop(); // postcode only
    if (parts.length >= 3) state = parts.pop() ?? '';
  } else if (/^[A-Z]{2,3}$/.test(last)) {
    state = last;
    parts.pop();
  } else if (parts.length >= 3) {
    parts.pop(); // a spelled-out state or region
  }

  const city = stripPostcode(parts[parts.length - 1] ?? '');
  if (!city || /^\d/.test(city)) return '';
  return /^[A-Z]{2,3}$/.test(state) ? `${city}, ${state}` : city;
}

/** @deprecated Use `formatMoney` from `utils/money` directly. Kept exported so
 *  older imports continue to work — `Invoice.tsx` still references this name. */
export const formatCodAmount = formatMoney;

/**
 * apiLabelToLabelData — canonical mapping from a backend `ApiLabel` to the
 * renderer's view-model. This is the source of truth: any surface that prints
 * a label for an existing API record (Orders, Labels tab, future surfaces)
 * MUST go through here so the QR/tracking/barcode are byte-identical across
 * the app. Falls back to the cached merchant brand for pre-migration labels
 * that don't carry a merchant snapshot on the row.
 */
export function apiLabelToLabelData(label: ApiLabel): ShippingLabelData {
  const o = label.order;
  const orderNumber = o?.order_number ?? label.order_reference ?? label.label_number;
  const fallbackBrand = getCachedMerchantBrand();
  const dropoffAddress = label.dropoff_address ?? o?.customer?.address ?? '';
  // Only surface a COD amount when the order is actually cash-on-delivery —
  // card/online payments are settled separately, so a driver should not see
  // a "collect" amount.
  // A store pickup is collected, not delivered: the label heads the store
  // address "COLLECT AT" and carries no COD line. The label payload doesn't
  // carry the fulfilment type yet (read defensively if it ever does); until
  // then a pickup is recognised the way the wizard builds it — the dropoff IS
  // the pickup address.
  const extra = (o ?? {}) as { fulfillment_type?: string | null; scheduled_at?: string | null };
  const sameAddress = (a: string | null | undefined, b: string | null | undefined) =>
    !!a?.trim() && !!b?.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();
  const isStorePickup = extra.fulfillment_type === 'store_pickup'
    || (extra.fulfillment_type == null && label.source === 'order' && sameAddress(label.pickup_address, dropoffAddress));
  const codAmount = !isStorePickup && o && o.payment_method === 'cash' && Number(o.total) > 0 ? Number(o.total) : undefined;
  // Prefer the timestamp of the most recent print; fall back to the label's
  // creation date so the field is never blank on a freshly opened preview.
  const printedAtSource = label.last_printed_at ?? label.first_printed_at ?? label.created_at ?? new Date().toISOString();
  return {
    merchantName: label.merchant_name ?? fallbackBrand.name ?? '',
    merchantTagline: label.merchant_tagline ?? fallbackBrand.tagline,
    labelNumber: label.label_number,
    trackingId: label.tracking_code,
    orderNumber,
    deliveryType: (o?.delivery_type ?? (label.source === 'manual' ? 'manual' : 'standard')).toUpperCase(),
    qrPayload: label.qr_payload,
    barcodeValue: orderNumber.replace('#', ''),
    pickupAddress: label.pickup_address ?? '',
    dropoffAddress,
    customerName: label.customer_name ?? o?.customer?.name ?? '-',
    customerPhone: label.customer_phone ?? o?.customer?.phone ?? '',
    customerEmail: label.customer_email ?? o?.customer?.email ?? undefined,
    itemCount: o?.item_count ?? (o?.items?.length ?? 0),
    weight: o?.weight ?? undefined,
    printedAt: formatLabelDate(printedAtSource),
    codAmount,
    totalAmount: o && Number(o.total) > 0 ? Number(o.total) : undefined,
    currency: fallbackBrand.currency,
    destinationZone: parseDestinationZone(dropoffAddress),
    notes: o?.notes ?? null,
    tags: Array.isArray(o?.tags) ? o!.tags!.filter((t): t is string => typeof t === 'string' && t.trim().length > 0) : undefined,
    priority: label.priority,
    isStorePickup,
    scheduledAt: extra.scheduled_at ? formatOrderStamp(extra.scheduled_at) : undefined,
  };
}
