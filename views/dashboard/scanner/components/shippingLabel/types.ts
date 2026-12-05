/**
 * Canonical data for one shipping label. Every caller — orders page, label generator,
 * manual create-label form, order detail modal — converts its source shape into this
 * view-model so there's exactly one renderer and one print path.
 */
export interface ShippingLabelData {
  merchantName: string;
  /** Optional tagline shown under the org name. When empty, the subtitle is hidden entirely. */
  merchantTagline?: string | null;
  labelNumber: string;         // e.g. "LBL-000001"
  trackingId: string;          // e.g. "RT-2025-ABC123"
  orderNumber: string;
  deliveryType: string;        // e.g. "STANDARD", "GROCERY"
  qrPayload: string;           // canonical RTIT|1|... string
  barcodeValue: string;        // value encoded into the bottom Code128B bar
  pickupAddress: string;
  dropoffAddress: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  itemCount: number;
  weight?: string;             // e.g. "2.4 kg"
  /** Pre-formatted print/issue date — shown top-right under the label number. */
  printedAt?: string;
  /** Amount to collect on delivery. Only rendered when > 0 (cash orders). */
  codAmount?: number;
  /** Order total. Shown in the customer info box regardless of payment method
   *  so non-cash orders still have a reconciliation amount on the label. */
  totalAmount?: number;
  /** ISO 4217 currency code used to format `codAmount`/`totalAmount` (e.g. "USD", "BDT"). */
  currency?: string;
  /** City (+ state) of the dropoff address, shown large above the address (sorting hint). */
  destinationZone?: string;
  /** Special instructions / notes for the driver. Rendered in a dedicated box when present. */
  notes?: string | null;
  /** Handling tags the merchant set on the order (Fragile, Keep upright, etc.).
   *  Rendered as a chip row above the customer info box so the driver spots the
   *  handling cues at a glance. */
  tags?: string[];
  /** Dispatch priority from the label record. Only `high`/`urgent` render (as a
   *  badge next to the delivery type) — `normal` is the default and stays silent. */
  priority?: 'normal' | 'high' | 'urgent';
  /** The customer collects this order at the store: the destination block is
   *  headed "COLLECT AT" and there is no COD line. */
  isStorePickup?: boolean;
  /** Merchant-time stamp of the scheduled slot ("Dec 3, 02:06 pm"); absent
   *  for an on-demand order. */
  scheduledAt?: string;
}
