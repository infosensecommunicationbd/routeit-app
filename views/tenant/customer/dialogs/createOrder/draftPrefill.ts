import {
  emptyAddress,
  formatAddressString,
  type AddressData,
} from '../../../../../components/common/AddressFields';
import type { CustomerOrderDetail } from '../../../../../services/orders';
import { utcIsoToMerchantWallParts } from '../../../../../utils/date';
import { dropoffTypeLabels } from '../../../../dashboard/orders/advancedCreate/constants';
import type { DropoffType } from '../../../../dashboard/orders/advancedCreate/types';
import {
  isStorePickupOrder,
  stripStorePickupMarker,
  type FulfillmentMode,
} from '../../../../dashboard/orders/fulfillment';
import type {
  CustomerDeliveryType,
  CustomerOrderPriority,
  CustomerPaymentMethod,
  CustomerServiceType,
} from '../../orderData';
import { isPendingAddress } from '../../orders/constants';
import { SERVICE_BY_ID } from './constants';
import { emptyDraftItem, emptyDropoffStop } from './helpers';
import type { CustomerOrderItemDraft } from './publicTypes';
import type { DropoffStop, SavedAddressOption } from './types';

/**
 * Everything of a saved draft the wizard reads to reopen it. Every field is
 * optional: an older API omits the `draft` block, and a draft saved on the
 * first step has most of the rest empty.
 */
export type DraftOrderSource = Partial<Pick<
  CustomerOrderDetail,
  | 'draft'
  | 'fulfillment_type'
  | 'order_origin'
  | 'special_instructions'
  | 'stops'
  | 'dropoff_address'
  | 'dropoff_lat'
  | 'dropoff_lng'
  | 'pickup_address'
  | 'pickup_notes'
  | 'pickup_lat'
  | 'pickup_lng'
  | 'delivery_type'
  | 'scheduled_at'
  | 'priority'
  | 'tags'
  | 'payment_method'
  | 'payment_details'
  | 'notes'
  | 'package_details'
  | 'discount_code'
  | 'discount_amount'
>>;

/**
 * The create-order wizard's state as a saved draft describes it — one value
 * per piece of wizard state, ready to hand to its setters.
 */
export interface DraftPrefill {
  /** Answers the up-front "delivery or store pickup?" chooser, so it is
   *  skipped when a draft is reopened. */
  fulfillment: FulfillmentMode;
  serviceType: CustomerServiceType;
  /** Catalog lines by variant. Stock, photo and weight are not part of a
   *  draft — they are read from the catalog once the wizard is open. */
  items: CustomerOrderItemDraft[];
  description: string;
  /** Branch the draft was routed to; null lets the wizard keep its own pick. */
  branchId: number | null;
  /** The saved pickup point. Only used when the pickup is not locked to a
   *  branch (a merchant with no branch records). */
  pickupAddress: AddressData;
  pickupLat: number | null;
  pickupLng: number | null;
  pickupNotes: string;
  dropoffs: DropoffStop[];
  /** Null when the draft names no speed — the wizard keeps deriving one. */
  deliveryType: CustomerDeliveryType | null;
  /** Merchant wall-clock date (`YYYY-MM-DD`) and time (`HH:MM`) of a
   *  scheduled draft; both empty otherwise. */
  scheduledDate: string;
  scheduledTime: string;
  priority: CustomerOrderPriority;
  /** Null when the draft carries a method the wizard does not offer. */
  paymentMethod: CustomerPaymentMethod | null;
  selectedCardId: number | null;
  otherPaymentDetails: string;
  notes: string;
  tags: string[];
  /** Coupon saved on the draft and its last known discount ('' / 0 for none). */
  couponCode: string;
  couponDiscount: number;
  measurementMode: 'weight' | 'dimensions' | 'both';
  /** Kilograms — the unit the order stores. */
  packageWeightInput: string;
  packageLengthCm: string;
  packageWidthCm: string;
  packageHeightCm: string;
  packageType: string;
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const coord = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/** A stored positive measurement as the text its input shows; '' when unset. */
const measurement = (value: unknown): string =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? String(value) : '';

/**
 * A saved one-line address as the wizard's structured address.
 *
 * The order stores a drop off as one line, so it goes back into the street
 * field whole — what the branch-locked pickup does with a branch address too.
 * The one exception is a line that repeats a part ("…, New York, New York"):
 * formatting collapses repeats inside the street field, so those keep their
 * last four parts in the city / state / postal code / country fields instead,
 * where repeats are allowed. Either way the address formats back to the line
 * it was saved as. The "no address yet" placeholder is an empty address.
 */
export const addressFromSavedLine = (raw: string | null | undefined): AddressData => {
  const line = text(raw);
  if (!line || isPendingAddress(line)) return emptyAddress();
  const whole: AddressData = { ...emptyAddress(), street: line };
  const parts = line.split(',').map((part) => part.trim()).filter(Boolean);
  const normalized = parts.join(', ');
  if (formatAddressString(whole) === normalized) return whole;
  const tailLength = Math.min(4, parts.length - 1);
  const head = parts.slice(0, parts.length - tailLength);
  const [city = '', state = '', postalCode = '', country = ''] = parts.slice(parts.length - tailLength);
  return { ...emptyAddress(), street: head.join(', '), city, state, postalCode, country };
};

const DROPOFF_TYPES = Object.keys(dropoffTypeLabels) as DropoffType[];

const toDropoffType = (value: unknown): DropoffType =>
  DROPOFF_TYPES.includes(value as DropoffType) ? (value as DropoffType) : 'customer';

type SavedStop = NonNullable<CustomerOrderDetail['stops']>[number];

const toDropoffStop = (stop: SavedStop, index: number): DropoffStop => {
  const address = addressFromSavedLine(stop.address);
  // No address means nowhere to put a pin either.
  const located = !!address.street;
  return {
    ...emptyDropoffStop(),
    address,
    lat: located ? coord(stop.lat) : null,
    lng: located ? coord(stop.lng) : null,
    recipientName: text(stop.full_name),
    recipientPhone: text(stop.phone),
    notes: text(stop.notes),
    scheduledAt: text(stop.scheduled_at),
    dropoffType: toDropoffType(stop.dropoff_type),
    proofRequired: typeof stop.proof_required === 'boolean' ? stop.proof_required : true,
    // Same as a fresh wizard: the first stop open, the rest collapsed.
    expanded: index === 0,
  };
};

const toServiceType = (order: DraftOrderSource): CustomerServiceType => {
  const origin = text(order.order_origin);
  const candidates = [
    text(order.draft?.service_type),
    origin.startsWith('customer:') ? origin.slice('customer:'.length) : '',
  ];
  const known = candidates.find((id) => id in SERVICE_BY_ID);
  // The wizard's own default when the draft does not say.
  return (known as CustomerServiceType | undefined) ?? 'package';
};

const PAYMENT_METHODS: readonly CustomerPaymentMethod[] = ['cash', 'card', 'online', 'other', 'wallet'];
const PRIORITIES: readonly CustomerOrderPriority[] = ['normal', 'high', 'urgent'];

/**
 * Rebuild the create-order wizard's state from a saved draft.
 *
 * Pure: the same draft and timezone always give the same state (apart from
 * the client-side ids of the drop off cards). `timezone` is the merchant's —
 * a scheduled draft stores a UTC instant, and the picker shows the merchant's
 * wall clock.
 */
export const draftToPrefill = (order: DraftOrderSource, timezone: string): DraftPrefill => {
  const draft = order.draft ?? null;
  const fulfillment: FulfillmentMode = isStorePickupOrder(order) ? 'store_pickup' : 'takeaway';
  const isStorePickup = fulfillment === 'store_pickup';
  const serviceType = toServiceType(order);
  const listsItems = SERVICE_BY_ID[serviceType].itemMode === 'list';

  // A description-mode service stores its text as the single line item too;
  // the wizard keeps it in the description field only.
  const savedItems = listsItems ? draft?.items ?? [] : [];
  const items: CustomerOrderItemDraft[] = savedItems
    .filter((item) => text(item.name) !== '' || item.product_variant_id != null)
    .map((item) => ({
      name: text(item.name),
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
      price: Number(item.price) || 0,
      product_id: item.product_id ?? undefined,
      product_variant_id: item.product_variant_id ?? undefined,
      sku: item.sku ?? undefined,
    }));

  // Store pickup has no drop off; the wizard keeps one unused slot.
  const savedStops = isStorePickup ? [] : order.stops ?? [];
  const dropoffs = savedStops.length > 0
    ? savedStops.map(toDropoffStop)
    : [
        isStorePickup
          ? emptyDropoffStop()
          : toDropoffStop({ address: order.dropoff_address ?? '', lat: order.dropoff_lat, lng: order.dropoff_lng }, 0),
      ];

  const wall = utcIsoToMerchantWallParts(order.scheduled_at, timezone);
  const savedType = text(order.delivery_type);
  const scheduled = savedType === 'scheduled' || wall !== null;

  const pkg = order.package_details ?? null;
  const weight = measurement(pkg?.weight_kg);
  const length = measurement(pkg?.length_cm);
  const width = measurement(pkg?.width_cm);
  const height = measurement(pkg?.height_cm);
  const hasDimensions = !!(length || width || height);
  const measurementMode = hasDimensions ? (weight ? 'both' : 'dimensions') : 'weight';

  const paymentMethod = PAYMENT_METHODS.find((method) => method === order.payment_method) ?? null;
  const priority = PRIORITIES.find((level) => level === order.priority) ?? 'normal';
  // A store pickup never carries a coupon (the wizard clears one on choosing it).
  const couponCode = isStorePickup ? '' : text(order.discount_code);

  return {
    fulfillment,
    serviceType,
    items: items.length > 0 ? items : [emptyDraftItem()],
    // The block's text already has the internal store-pickup marker removed.
    // An older payload has no block: the raw instructions are the same text,
    // with the marker still in it.
    description: text(draft ? draft.description : stripStorePickupMarker(order.special_instructions)),
    branchId: draft?.pickup_location_id ?? null,
    pickupAddress: addressFromSavedLine(order.pickup_address),
    pickupLat: coord(order.pickup_lat),
    pickupLng: coord(order.pickup_lng),
    pickupNotes: text(order.pickup_notes),
    dropoffs,
    deliveryType: scheduled ? 'scheduled' : savedType || null,
    scheduledDate: wall?.date ?? '',
    scheduledTime: wall?.time ?? '',
    priority,
    paymentMethod,
    selectedCardId: paymentMethod === 'card' ? draft?.payment_method_id ?? null : null,
    otherPaymentDetails: paymentMethod === 'other' ? text(order.payment_details) : '',
    notes: text(order.notes),
    tags: (order.tags ?? []).filter((tag): tag is string => typeof tag === 'string' && tag.trim() !== ''),
    couponCode,
    couponDiscount: couponCode ? Math.max(0, Number(order.discount_amount) || 0) : 0,
    measurementMode,
    packageWeightInput: weight,
    packageLengthCm: length,
    packageWidthCm: width,
    packageHeightCm: height,
    packageType: text(pkg?.package_type),
  };
};

/**
 * Re-attach reopened drop offs to the customer's saved addresses.
 *
 * A draft stores each drop off as its address, not as "my Home address", so a
 * reopened stop would read as a one-off entry and offer to save an address
 * that is already in the address book. A stop whose address is exactly a
 * saved one is anchored back to it. Stops already anchored, empty stops and
 * anything that does not match exactly are left alone; returns the same array
 * when nothing changed.
 */
export const anchorStopsToSavedAddresses = (
  stops: DropoffStop[],
  savedAddresses: ReadonlyArray<Pick<SavedAddressOption, 'id' | 'formatted'>>,
): DropoffStop[] => {
  let changed = false;
  const next = stops.map((stop) => {
    if (stop.savedId !== null) return stop;
    const line = formatAddressString(stop.address);
    if (!line) return stop;
    const match = savedAddresses.find((option) => option.formatted === line);
    if (!match) return stop;
    changed = true;
    return { ...stop, savedId: match.id };
  });
  return changed ? next : stops;
};
