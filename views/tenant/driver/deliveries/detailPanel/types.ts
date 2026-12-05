import type { Delivery, Order } from '../../../../../data/mockDashboardData';
import type {
  DriverOrderDeliveryOptions,
  DriverOrderRatingSnapshot,
  DriverOrderStop,
} from '../../../../../services/driverApp';

/**
 * Driver-side fields the order payload now carries that aren't on the
 * shared mock `Order` interface. Modeled as an intersection so the panel
 * stays consumable from both code paths (mock dashboard data + real
 * `DriverOrder` from the driver app) without forcing an upstream rename.
 *
 * - `priority` (normal | high | urgent) drives the colored pill in the
 *   header. Normal renders nothing - the badge would be noise.
 * - `package_details` is the structured weight/dimensions/handling block
 *   the merchant captured at order creation. Same shape the customer
 *   detail + merchant detail surfaces use.
 */
export type DriverPanelOrder = Order & {
  priority?: 'normal' | 'high' | 'urgent' | null;
  /** Tenant currency (ISO 4217) this order's money is in. Threaded through to
   *  the earnings breakdown + payment callout so the driver sees the same
   *  currency the tenant charges in. Optional/null on legacy + mock rows,
   *  which fall back to USD at the render site. */
  currency?: string | null;
  package_details?: {
    weight_kg?: number | null;
    length_cm?: number | null;
    width_cm?: number | null;
    height_cm?: number | null;
    volume_l?: number | null;
    package_type?: string | null;
    handling?: string[] | null;
  } | null;
  /** Reporting tags (Heavy, Perishable, Notify customer, …) the merchant set
   *  on the order — shown so the driver sees the same tag set the merchant does. */
  tags?: string[] | null;
  /** Per-delivery earnings breakdown emitted by the backend. All values
   *  are integer cents - divide by 100 before formatting. Optional because
   *  legacy orders won't carry it; the section is hidden in that case. */
  fee_components?: {
    base_cents: number;
    distance_cents: number;
    weight_cents: number;
    tip_cents: number;
    driver_take_cents: number;
    /** Share of (base + distance + weight) credited to the driver, as a
     *  percentage. Emitted by the backend so the caption can't drift from the
     *  arithmetic; absent on payloads minted before it shipped, where
     *  `resolveDriverSharePercent` falls back to the known default. */
    driver_share_percent?: number | null;
  } | null;
  /** ISO timestamp of the delivery completion. Used to gate the
   *  celebratory pulse on the tip pill - we only highlight tips that
   *  landed in the last ~5 minutes so the animation doesn't replay every
   *  time the driver re-opens an old delivery. Optional because the mock
   *  `Order` shape doesn't carry it; real `DriverOrder` payloads do. */
  delivered_at?: string | null;
  /** Per-stage lifecycle timestamps (ISO 8601) for the driver Time-tracking
   *  timeline. Present on the real DriverOrder payload; optional because the
   *  legacy mock `Order` shape doesn't carry them. (`delivered_at` is already
   *  declared above for the tip-freshness heuristic.) */
  created_at?: string | null;
  assigned_at?: string | null;
  picked_up_at?: string | null;
  in_transit_at?: string | null;
  /** Numeric backend order id — the projected `id` above is the display id
   *  (`api-123`). The rate-customer POST needs the real id, so it rides along
   *  explicitly instead of being re-parsed from a string. Absent on mock rows,
   *  which also gates the rate-customer CTA off for them. */
  api_order_id?: number;
  /** The customer's reputation rating (driver + merchant ratings averaged;
   *  5.0 for a fresh customer). Null for walk-in/guest orders; absent on
   *  mock rows. Rendered as the shared CustomerRating chip. */
  customer_rating?: number | null;
  /** How many ratings `customer_rating` averages. Null/absent → the chip
   *  shows the score alone. */
  customer_rating_count?: number | null;
  /** Lifetime order count for the linked customer — the "New / Repeat
   *  customer" chip. Null for walk-in / guest orders; absent on mock rows. */
  customer_order_count?: number | null;
  /** True once this driver has rated the customer for this order — flips the
   *  post-delivery "Rate customer" CTA to its rated state. Absent on mock rows. */
  has_rated_customer?: boolean;
  /** The rating this driver left for the customer on this order — the score,
   *  comment and tag chips shown in the rated state. Absent on mock rows. */
  my_customer_rating?: DriverOrderRatingSnapshot | null;
  /** The customer's review of this delivery — the driver is its subject, so
   *  it is shown back on the finished run. Absent on mock rows. */
  delivery_review?: DriverOrderRatingSnapshot | null;
  /** "Driver instructions" the merchant / customer wrote at order creation.
   *  Distinct from `notes` (dispatcher-facing). Absent on mock rows. */
  special_instructions?: string | null;
  /** Fragile / contactless / return-if-away toggles the driver acts on. */
  delivery_options?: DriverOrderDeliveryOptions | null;
  /** Ended-run context (cancelled / failed): reason, actor and stamps. The
   *  panel words the terminal banner and the timeline's terminal line from
   *  these. All absent while a run is on track and on mock rows. */
  cancellation_reason?: string | null;
  cancelled_by?: 'customer' | 'merchant' | 'driver' | null;
  cancelled_at?: string | null;
  failure_reason?: string | null;
  failure_notes?: string | null;
  failed_at?: string | null;
  /** When a scheduled order is due (ISO 8601). Null/absent for on-demand
   *  orders; renders as a "Scheduled for …" strip under the header. */
  scheduled_at?: string | null;
  /** Cash to collect at the door — the merchant's COD figure, which can
   *  differ from `total` (partial prepayment etc.). PaymentCallout prefers
   *  this over `total` for cash orders. */
  cod_amount?: number | null;
  /** Free-text payment instructions for the 'other' payment method. */
  payment_details?: string | null;
  /** Handoff style at the final dropoff ('customer' | 'reception' |
   *  'safe_drop' | 'call_before_arrival') — from the last stop's
   *  `dropoff_type`. Shown as a chip in Notes for driver. */
  dropoff_type?: string | null;
  /** Whether the merchant requires proof of delivery at the final dropoff. */
  proof_required?: boolean;
  /** True when the order batches multiple customer dropoffs. */
  is_multi_stop?: boolean;
  /** The full dropoff run sheet (API shape, snake_case) — address, contact,
   *  notes, handoff style, proof flag and completion state per stop. The
   *  panel lists them all when there is more than one; absent on mock rows. */
  stops?: DriverOrderStop[];
  /** Proof-of-delivery photo as the raw backend path — resolve with
   *  `resolvePodPhotoUrl` before rendering. Set once the driver completes
   *  the POD flow; the panel shows the evidence on delivered orders. */
  pod_photo_url?: string | null;
  /** When the POD photo/OTP flow finished (ISO 8601). */
  pod_completed_at?: string | null;
};

export interface DriverDeliveryDetailPanelProps {
  delivery: Delivery;
  order?: DriverPanelOrder | null;
  onClose: () => void;
  onStatusChange: (delivery: Delivery, newStatus: Delivery['status']) => void;
  onReportIssue: (delivery: Delivery) => void;
  /** Open the driver cancel modal. Only renders the inline Cancel
   *  button when wired; legacy / mock surfaces leave it undefined and
   *  the button stays hidden. */
  onCancelOrder?: (delivery: Delivery) => void;
  /** Focus the in-app map on the next stop (pickup pre-pickup, dropoff after).
   *  When supplied, the "Navigate to {stop}" button focuses the right-side map
   *  instead of opening an external maps tab. */
  onNavigateNextStop?: () => void;
  formatTime: (date: Date) => string;
}
