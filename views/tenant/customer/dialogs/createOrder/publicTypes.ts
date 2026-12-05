import type {
  CustomerDeliveryType,
  CustomerOrderPriority,
  CustomerPaymentMethod,
  CustomerServiceType,
} from '../../orderData';

/* ------------------------------------------------------------------ */
/*  Public types                                                       */
/* ------------------------------------------------------------------ */

export interface CustomerOrderItemDraft {
  name: string;
  quantity: number;
  price: number;
  /** Catalog linkage — set when the line was added from the merchant's
   *  catalog (the only way to add items now; free-text custom items were
   *  removed). The backend re-derives the AUTHORITATIVE price from
   *  `product_variant_id`, so the `price` here is only a client-side preview. */
  product_id?: number;
  product_variant_id?: number;
  sku?: string;
  /** Product image URL (for the picked-item row thumbnail). */
  image?: string;
  /** On-hand stock of the picked variant, stamped at pick time. Caps the
   *  quantity stepper and blocks leaving the Items step while a line exceeds
   *  it — the API refuses an oversold order. Wizard-only: never sent. */
  on_hand_quantity?: number;
  /** Per-unit weight + dimensions copied from the picked catalog variant so the
   *  package-details card can auto-fill from the cart (parity with the merchant
   *  wizard's item-driven weight/bounding-box). Carried in KILOGRAMS and
   *  CENTIMETRES — the catalog's server-normalized `weight_kg` / `*_cm` — with
   *  the matching unit id null to say so. A customer session cannot read the
   *  units table, so a raw value in the merchant's own unit could not be
   *  converted here; a non-null unit id only appears against an older API
   *  that lacks the normalized fields. Undefined on custom / free-text lines,
   *  which contribute nothing. */
  weight?: number | null;
  weightUnitId?: number | null;
  length?: number | null;
  width?: number | null;
  height?: number | null;
  lengthUnitId?: number | null;
}

/**
 * A single dropoff entry. Mirrors the backend `OrderDropoff` shape so the
 * parent view can forward the full `dropoffs` array straight to
 * `createCustomerOrder` (the backend accepts up to 10 stops per order).
 */
export interface CustomerDropoffDraft {
  address: string;
  lat: number | null;
  lng: number | null;
  full_name: string;
  phone: string;
  notes: string;
  scheduled_at: string;
  /** How the driver hands this stop off ('customer' | 'reception' |
   *  'safe_drop' | 'call_before_arrival') and whether proof of delivery is
   *  required. Both mirror the merchant wizard and are accepted verbatim by
   *  the customer create endpoint. */
  dropoff_type?: 'customer' | 'reception' | 'safe_drop' | 'call_before_arrival';
  proof_required?: boolean;
}

export interface CustomerOrderDraft {
  service_type: CustomerServiceType;
  pickup_address: string;
  /** Coordinates of the pickup point when the customer either picked a
   *  saved address that carried lat/lng or pinned the location on the
   *  map. Null when the backend will need to geocode the address text. */
  pickup_lat: number | null;
  pickup_lng: number | null;
  /** Pickup-specific notes for the driver. */
  pickup_notes: string;
  /** Branch the order ships from, resolved from the dropoff address. Null
   *  lets the backend pick the nearest covering branch. */
  pickup_location_id?: number | null;
  /** Convenience mirror of `dropoffs[0].address` — preserved for legacy callers. */
  dropoff_address: string;
  delivery_type: CustomerDeliveryType;
  payment_method: CustomerPaymentMethod;
  /** Saved card id when the customer selected one from their wallet.
   *  Forwarded to the backend alongside `payment_method: 'card'` so the
   *  charge runs against the chosen card on file; omitted when the
   *  customer paid with cash or picked the generic "Add new card"
   *  option (the merchant flow then collects card details inline). */
  payment_method_id?: number | string;
  /** The authorised card payment that pays for the order when
   *  `payment_method === 'card'` (set by the wizard once the card is
   *  authorised, just before the order is placed). */
  payment_intent_id?: string;
  /** Free-form details for the "Other" payment arrangement. Persisted on the
   *  order's `payment_details`. Empty for card / cash / online. */
  payment_details?: string;
  priority: CustomerOrderPriority;
  notes: string;
  items: CustomerOrderItemDraft[];
  description: string;
  /** Convenience mirror of `dropoffs[0].full_name` — preserved for legacy callers. */
  recipient_name: string;
  /** Convenience mirror of `dropoffs[0].phone` — preserved for legacy callers. */
  recipient_phone: string;
  /** Order-level scheduled datetime ("YYYY-MM-DDTHH:MM"), set only when
   *  `delivery_type === 'scheduled'`. Empty for on-demand orders. Maps to
   *  the backend's top-level `scheduled_at`. */
  scheduled_at: string;
  total: number;
  routed_to: 'driver' | 'merchant';
  assigned_driver?: string;
  /** Full multi-stop dropoff list (1-10 entries). Use this for new code. */
  dropoffs: CustomerDropoffDraft[];
  /** Handling / handling-adjacent labels the customer picked on the Review
   *  step (Fragile, Keep upright, Gift, …) plus any custom ones they typed.
   *  Accepted verbatim by the customer create endpoint and rendered back on
   *  the order-details Tags card. */
  tags?: string[];
  /** Optional loyalty/promo coupon the customer applied at checkout. The
   *  backend re-validates and applies the discount against the authoritative
   *  total — the wizard only carries the code, never a trusted discount. */
  coupon_code?: string;
  /** How the order is fulfilled. 'store_pickup' = customer collects at the
   *  store (no delivery address / driver); 'takeaway' (default) delivers to
   *  them. Mirrors the merchant fulfillment chooser. */
  fulfillment_type?: 'takeaway' | 'store_pickup';
  /** Package metrics — parity with the merchant wizard's package-details card.
   *  `weight_kg` is normalized from the entered unit and `volume_l` is derived
   *  from L×W×H at build time; all optional (the customer fills what they have).
   *  Persisted on the order's `package_details` JSON column. */
  weight_kg?: number;
  volume_l?: number;
  length_cm?: number;
  width_cm?: number;
  height_cm?: number;
  package_type?: string;
}

/** Returned by `onSubmit` after a successful create. Lets the wizard
 *  show the merchant-issued order number on the success overlay — the
 *  customer never sees / edits an order reference during the wizard
 *  (the backend allocates the next sequential value per tenant), so
 *  this is the first place the customer learns their order number. */
export interface CreatedOrderInfo {
  orderNumber: string;
}

export interface CustomerCreateOrderModalProps {
  show: boolean;
  isSubmitting?: boolean;
  recentDestinations?: string[];
  /** Hide a single "Recent" destination chip. The chips are derived from past
   *  orders, so this only persists a per-user dismissal — order history is
   *  never modified. Omit to render the chips without remove controls. */
  onDismissRecentDestination?: (address: string) => void;
  /** Hide every "Recent" destination chip at once. */
  onClearRecentDestinations?: () => void;
  onClose: () => void;
  onSubmit: (draft: CustomerOrderDraft) => Promise<CreatedOrderInfo | boolean | void> | CreatedOrderInfo | boolean | void;
  /** Optional "Save draft" handler. When provided, the wizard footer shows a
   *  secondary "Save draft" button that persists the current form as a draft
   *  order (status='draft', no dispatch/charge/notify) via this callback. The
   *  wizard closes on success; the parent surfaces its own confirmation toast
   *  and refreshes the list. Omit to hide the action entirely. */
  onSaveDraft?: (draft: CustomerOrderDraft) => Promise<void>;
  /** Open the wizard ON one of the customer's saved drafts instead of on a
   *  blank order: it loads the draft, rebuilds its whole state from it and
   *  titles itself "Edit draft". Saving and placing still go through
   *  `onSaveDraft` / `onSubmit` — the parent points those at the draft (save
   *  the changes; save them, then place it) so nothing here can create a
   *  second draft. Omit / null for a new order. */
  editDraft?: CustomerDraftEditTarget | null;
  /** Open the wizard as a NEW order filled in from one of the customer's
   *  finished orders ("Reorder"): what the orders service looks that order up
   *  by. It is only read — the new order is created through `onSubmit` like
   *  any other. Ignored while `editDraft` is set. Omit / null for a blank
   *  order. */
  reorderFrom?: string | number | null;
}

/** Which draft the wizard is editing, and where it should open. The draft is
 *  named by the parent (which already lists it); the wizard only reads it
 *  back and never shows or asks for a number of its own. */
export interface CustomerDraftEditTarget {
  /** What the orders service looks the draft up by. */
  draftKey: string | number;
  /** Step to open on once the draft has loaded. Defaults to the first. */
  startStep?: 'details' | 'route' | 'options' | 'review';
  /** Message pinned above that step — why the wizard opened there. */
  stepError?: string;
}
