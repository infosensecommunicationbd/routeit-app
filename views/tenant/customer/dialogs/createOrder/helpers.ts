import {
  emptyAddress,
  formatAddressString,
  type AddressData,
} from '../../../../../components/common/AddressFields';
import { wallTimeToUtcIso } from '../../../../../utils/date';
import type { ApiAddress } from '../../../../../services/addresses';
import type { ApiProduct, ApiProductVariant } from '../../../../../services/inventory';
import type {
  CustomerDeliveryType,
  CustomerOrderPriority,
  CustomerPaymentMethod,
  CustomerServiceType,
} from '../../orderData';
import type {
  CustomerDropoffDraft,
  CustomerOrderDraft,
  CustomerOrderItemDraft,
} from './publicTypes';
import type { DropoffStop, SavedAddressOption, ServiceConfig, StepKey } from './types';
// Reuse the merchant wizard's canonical weight-unit → kg table so the
// customer package-details card converts the entered weight to the same
// kilograms the backend stores (parity with the merchant flow).
import { WEIGHT_UNIT_TO_KG } from '../../../../dashboard/orders/advancedCreate/constants';

/** Parse a positive-number input; blank / zero / non-numeric → undefined so an
 *  unset package dimension is omitted from the payload rather than sent as 0. */
const parsePositiveInput = (raw: string): number | undefined => {
  const n = parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/**
 * Package metrics derived from the wizard inputs, respecting the
 * measurement mode (a weight-only parcel omits dims and vice-versa),
 * mirroring the merchant's submit build. `weightKg` is the entered value
 * converted to kilograms; `volumeL` is L×W×H (cm³ ÷ 1000) when all three
 * dimensions are set. Defined ONCE and shared by the submit payload AND
 * the live delivery-fee quote, so a size-tier surcharge the backend will
 * bill is already visible in the previewed fee.
 *
 * `autoWeightKg` is the items' own weight in kilograms, passed while the
 * weight field still shows the auto-filled figure. It is used as-is: the
 * field shows that weight rounded to two decimals of the chosen unit, and
 * converting the rounded text back drifts — 0.5 kg shown as 17.64 oz returns
 * as 0.50009 kg and falls out of a price tier that includes 0.5 kg. Once the
 * customer types a weight, the caller stops passing it and the typed value
 * is what counts.
 */
export const derivePackageMetrics = ({
  measurementMode,
  packageWeightInput,
  weightUnit,
  packageLengthCm,
  packageWidthCm,
  packageHeightCm,
  autoWeightKg,
}: {
  measurementMode: 'weight' | 'dimensions' | 'both';
  packageWeightInput: string;
  weightUnit: string;
  packageLengthCm: string;
  packageWidthCm: string;
  packageHeightCm: string;
  autoWeightKg?: number;
}): { weightKg?: number; volumeL?: number; lengthCm?: number; widthCm?: number; heightCm?: number } => {
  const typedWeightKg = (() => {
    const n = parsePositiveInput(packageWeightInput);
    return n === undefined
      ? undefined
      : n * (WEIGHT_UNIT_TO_KG[weightUnit as keyof typeof WEIGHT_UNIT_TO_KG] ?? 1);
  })();
  const weightKg = measurementMode !== 'dimensions'
    ? (autoWeightKg !== undefined && autoWeightKg > 0 ? autoWeightKg : typedWeightKg)
    : undefined;
  const lengthCm = measurementMode !== 'weight' ? parsePositiveInput(packageLengthCm) : undefined;
  const widthCm = measurementMode !== 'weight' ? parsePositiveInput(packageWidthCm) : undefined;
  const heightCm = measurementMode !== 'weight' ? parsePositiveInput(packageHeightCm) : undefined;
  const volumeL = lengthCm !== undefined && widthCm !== undefined && heightCm !== undefined
    ? (lengthCm * widthCm * heightCm) / 1000
    : undefined;
  return { weightKg, volumeL, lengthCm, widthCm, heightCm };
};

export const apiToOption = (a: ApiAddress): SavedAddressOption => {
  const addr: AddressData = {
    street: a.street,
    city: a.city || '',
    state: a.state || '',
    postalCode: a.postal_code || '',
    country: a.country || '',
    country_id: a.country_id ?? null,
    state_id: a.state_id ?? null,
    city_id: a.city_id ?? null,
  };
  return {
    id: a.id,
    label: a.label,
    isDefault: a.is_default,
    address: addr,
    formatted: formatAddressString(addr),
    // Carry the saved pin coords through so the order uses them instead of a
    // (mis-)geocode of the address text.
    latitude: a.latitude,
    longitude: a.longitude,
  };
};

export const emptyDraftItem = (): CustomerOrderItemDraft => ({ name: '', quantity: 1, price: 0 });

/**
 * Did the server refuse the order because a product ran short? Stock can drop
 * between picking an item and placing the order, and that refusal arrives as
 * a plain message with no error code, so its wording ("Only 2 of … in stock",
 * "… is out of stock") is the only thing to recognise it by. The wizard uses
 * this to reopen the Items step, where the quantity can actually be fixed.
 */
export const isStockRefusal = (message: string): boolean => /\b(in|out of) stock\b/i.test(message);

/**
 * The picked lines with the stock figures from a fresh catalog read.
 *
 * A line keeps the figure it was picked with. Once the API has refused an
 * order for stock that figure is known to be out of date, and the row went on
 * saying "Only 3 in stock" under a message that said 2. Quantities are left
 * alone: the row then asks for the quantity to come down and the step will
 * not go on, so the customer sees what changed instead of a number moving by
 * itself. Returns the same array when nothing changed.
 */
export const withFreshStock = (
  items: CustomerOrderItemDraft[],
  products: ReadonlyArray<{
    variants?: ReadonlyArray<{ id: number; on_hand_quantity?: number | null }> | null;
  }>,
): CustomerOrderItemDraft[] => {
  const stock = new Map<number, number>();
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      if (typeof variant.on_hand_quantity === 'number') stock.set(variant.id, variant.on_hand_quantity);
    }
  }
  let changed = false;
  const next = items.map((item) => {
    const fresh = item.product_variant_id != null ? stock.get(item.product_variant_id) : undefined;
    if (fresh === undefined || fresh === item.on_hand_quantity) return item;
    changed = true;
    return { ...item, on_hand_quantity: fresh };
  });
  return changed ? next : items;
};

/** A catalog variant as the customer catalog serves it — the fields a cart
 *  line copies. Structural, so both the picker's rows and a plain catalog
 *  read fit. */
type CatalogVariantDetails = Pick<
  ApiProductVariant,
  | 'id' | 'image_url' | 'on_hand_quantity'
  | 'weight' | 'weight_unit_id' | 'weight_kg'
  | 'length' | 'width' | 'height' | 'length_unit_id'
  | 'length_cm' | 'width_cm' | 'height_cm'
>;

/**
 * What a cart line copies from the catalog variant it was picked from, beyond
 * its name and price: the photo, the stock on hand, and the physical metrics
 * that auto-fill the package-details card.
 *
 * The raw weight / dimensions are in whatever unit the merchant picked, named
 * only by a unit id this session cannot look up (the units list is
 * merchant-only), so reading them as kg / cm sized the parcel wrongly — 500 g
 * became 500 kg. The catalog also sends each value already converted; take
 * those, and mark them with a null unit id. The raw pair is kept only as the
 * fallback against an API that predates the converted fields.
 */
export const catalogLineDetails = (
  product: Pick<ApiProduct, 'image_url'>,
  variant: CatalogVariantDetails,
): Pick<
  CustomerOrderItemDraft,
  'image' | 'on_hand_quantity' | 'weight' | 'weightUnitId' | 'length' | 'width' | 'height' | 'lengthUnitId'
> => {
  const weightIsKg = variant.weight_kg != null;
  const dimensionsAreCm = variant.length_cm != null || variant.width_cm != null || variant.height_cm != null;
  return {
    image: variant.image_url ?? product.image_url ?? undefined,
    on_hand_quantity: variant.on_hand_quantity,
    // Null, never undefined: an absent weight is what marks a line rebuilt
    // from a draft (see `withCatalogDetails`).
    weight: variant.weight_kg ?? variant.weight ?? null,
    weightUnitId: weightIsKg ? null : variant.weight_unit_id,
    length: variant.length_cm ?? variant.length,
    width: variant.width_cm ?? variant.width,
    height: variant.height_cm ?? variant.height,
    lengthUnitId: dimensionsAreCm ? null : variant.length_unit_id,
  };
};

/**
 * The lines of a reopened draft with the catalog details a pick would have
 * stamped on them.
 *
 * A draft stores each line as its variant, name, quantity and price. The
 * photo and the weight / dimensions that auto-fill the package card are not
 * part of it, so a reopened line had no thumbnail and weighed nothing. Only
 * lines that lack those details are filled, from the same derivation a fresh
 * pick uses; a line picked in this session already has them. Stock is left to
 * `withFreshStock`. Returns the same array when nothing changed.
 */
export const withCatalogDetails = (
  items: CustomerOrderItemDraft[],
  products: ReadonlyArray<Pick<ApiProduct, 'image_url'> & { variants?: ReadonlyArray<CatalogVariantDetails> | null }>,
): CustomerOrderItemDraft[] => {
  const byVariant = new Map<number, ReturnType<typeof catalogLineDetails>>();
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      byVariant.set(variant.id, catalogLineDetails(product, variant));
    }
  }
  let changed = false;
  const next = items.map((item) => {
    // `weight` is set (to a number or null) on every picked line and absent
    // only on one rebuilt from a draft.
    if (item.product_variant_id == null || item.weight !== undefined) return item;
    const details = byVariant.get(item.product_variant_id);
    if (!details) return item;
    changed = true;
    return { ...item, ...details, on_hand_quantity: item.on_hand_quantity };
  });
  return changed ? next : items;
};

export const emptyDropoffStop = (): DropoffStop => ({
  // Stable identity for React keys + reorder/remove — array index alone would
  // let a reorder or removal reuse a sibling's key and mis-associate state.
  id: crypto.randomUUID(),
  address: emptyAddress(),
  lat: null,
  lng: null,
  recipientName: '',
  recipientPhone: '',
  notes: '',
  scheduledAt: '',
  savedId: null,
  // Same defaults the merchant wizard seeds: a direct customer handoff with
  // proof of delivery required.
  dropoffType: 'customer',
  proofRequired: true,
  expanded: true,
});

interface ValidateStepArgs {
  stepKey: StepKey;
  serviceType: CustomerServiceType | null;
  currentService: ServiceConfig | null;
  hasPickup: boolean;
  dropoffs: DropoffStop[];
  maxDropoffs: number;
  validItems: CustomerOrderItemDraft[];
  description: string;
  deliveryType: CustomerDeliveryType;
  scheduledDate: string;
  scheduledTime: string;
  /** Store pickup has no delivery address, so the route step skips the
   *  pickup/dropoff address checks (the customer collects at the store). */
  fulfillmentType: 'takeaway' | 'store_pickup';
}

/** Shown on the Items step when the cart is empty; the wizard clears it the
 *  moment an item is added. */
export const EMPTY_CART_ERROR = 'Add at least one item.';

export const validateStep = ({
  stepKey,
  serviceType,
  currentService,
  hasPickup,
  dropoffs,
  maxDropoffs,
  validItems,
  description,
  deliveryType,
  scheduledDate,
  scheduledTime,
  fulfillmentType,
}: ValidateStepArgs): string | null => {
  if (stepKey === 'route') {
    // Store pickup — the customer collects at the store, so there's no
    // pickup/dropoff address to require here.
    if (fulfillmentType === 'store_pickup') return null;
    // Validation copy mirrors the merchant Add-Order flow
    // (`AdvancedCreateOrderView.validateCurrentStep`): "Pickup
    // address is required." / "Dropoff address is required." /
    // per-stop indexed when there are multiple drop offs.
    if (!hasPickup) return 'Pickup address is required.';
    if (dropoffs.length < 1) return 'Drop off address is required.';
    if (dropoffs.length > maxDropoffs) return `A maximum of ${maxDropoffs} drop offs per order.`;
    const missingIdx = dropoffs.findIndex((s) => !s.address.street);
    if (missingIdx >= 0) {
      return dropoffs.length === 1
        ? 'Drop off address is required.'
        : `Drop off ${missingIdx + 1} address is required.`;
    }
  }
  if (stepKey === 'details') {
    // The Items step now hosts the service picker too, so a service must be
    // chosen before the item/description content is validated.
    if (!serviceType) return 'Pick a service to continue.';
    if (currentService?.itemMode === 'list') {
      if (validItems.length === 0) return EMPTY_CART_ERROR;
      // No overselling — the API refuses it at Place order, three steps
      // later. Stop here, where the quantity is, in the merchant wizard's
      // words (`useAdvancedCreateOrder` items-step validation).
      const overStock = validItems.find(
        (i) => typeof i.on_hand_quantity === 'number' && i.quantity > i.on_hand_quantity,
      );
      if (overStock) {
        const stock = overStock.on_hand_quantity ?? 0;
        return stock > 0
          ? `Only ${stock} of "${overStock.name}" in stock — reduce the quantity to continue.`
          : `"${overStock.name}" is out of stock — remove it to continue.`;
      }
    }
    if (currentService?.itemMode === 'description' && !description.trim())
      return 'Describe what you want delivered.';
  }
  if (stepKey === 'options' && deliveryType === 'scheduled' && (!scheduledDate || !scheduledTime))
    return 'Pick a scheduled date and time.';
  return null;
};

interface BuildOrderPayloadArgs {
  serviceType: CustomerServiceType;
  currentService: ServiceConfig;
  pickupAddress: AddressData;
  pickupLat: number | null;
  pickupLng: number | null;
  pickupNotes: string;
  dropoffs: DropoffStop[];
  deliveryType: CustomerDeliveryType;
  paymentMethod: CustomerPaymentMethod;
  selectedCardId: number | string | null;
  /** Free-form details for the "Other" payment arrangement → `payment_details`. */
  otherPaymentDetails: string;
  priority: CustomerOrderPriority;
  notes: string;
  validItems: CustomerOrderItemDraft[];
  description: string;
  scheduledDate: string;
  scheduledTime: string;
  /** Merchant IANA timezone the wall-clock schedule is anchored to. */
  tenantTimezone: string;
  total: number;
  routedTo: 'driver' | 'merchant';
  driverName: string | null;
  /** Branch the customer is served by (resolved from the dropoff). Null
   *  lets the backend auto-resolve the nearest covering branch. */
  branchId: number | null;
  /** Applied coupon code, carried through to the create payload. */
  couponCode?: string;
  /** Handling / description tags picked on the Review step. */
  tags?: string[];
  /** Fulfillment mode — 'store_pickup' drops the dropoffs (customer collects
   *  at the store, no delivery / driver). Defaults to takeaway behaviour. */
  fulfillmentType: 'takeaway' | 'store_pickup';
  /** Package-details card state (parity with the merchant wizard). Converted
   *  to `weight_kg` / `volume_l` here, respecting the measurement mode. */
  measurementMode: 'weight' | 'dimensions' | 'both';
  packageWeightInput: string;
  weightUnit: string;
  packageLengthCm: string;
  packageWidthCm: string;
  packageHeightCm: string;
  packageType: string;
  /** The items' own weight (kg) while the weight field is still auto-filled —
   *  sent as-is instead of the rounded figure on screen. See
   *  `derivePackageMetrics`. */
  autoWeightKg?: number;
}

export const buildOrderPayload = ({
  serviceType,
  currentService,
  pickupAddress,
  pickupLat,
  pickupLng,
  pickupNotes,
  dropoffs,
  deliveryType,
  paymentMethod,
  selectedCardId,
  otherPaymentDetails,
  priority,
  notes,
  validItems,
  description,
  scheduledDate,
  scheduledTime,
  tenantTimezone,
  total,
  routedTo,
  driverName,
  branchId,
  couponCode,
  tags,
  fulfillmentType,
  measurementMode,
  packageWeightInput,
  weightUnit,
  packageLengthCm,
  packageWidthCm,
  packageHeightCm,
  packageType,
  autoWeightKg,
}: BuildOrderPayloadArgs): CustomerOrderDraft => {
  // Order-level scheduled datetime — only meaningful for the 'scheduled'
  // delivery type. Combine the calendar date + time-slot into the
  // "YYYY-MM-DDTHH:MM" string the backend's `scheduled_at` parser accepts.
  // Gated on the delivery type so a date/time left over from a since-
  // toggled-away "Scheduled" selection never leaks onto an on-demand order.
  // Anchor the picked wall clock to the MERCHANT timezone → exact UTC instant
  // ("…Z"). The backend (app.timezone = UTC) parses scheduled_at for both
  // storage and the isFuture() hold-gate, so anchoring to the merchant zone
  // (not the customer's browser) keeps "3 PM" meaning 3 PM for the merchant —
  // a customer in another zone no longer skews a "for later" order.
  const scheduledAt =
    deliveryType === 'scheduled' && scheduledDate && scheduledTime
      ? wallTimeToUtcIso(scheduledDate, scheduledTime, tenantTimezone)
      : '';
  const dropoffPayload: CustomerDropoffDraft[] = dropoffs.map((stop) => ({
    address: formatAddressString(stop.address),
    lat: stop.lat,
    lng: stop.lng,
    // Recipient name + phone are now always-visible fields on the
    // dropoff card (the "Sending to someone else?" toggle was dropped
    // when the card was rebuilt to match the merchant layout), so we
    // just trim whatever's there. Empty strings mean the customer
    // didn't fill them in — the backend treats those as "the customer
    // is the recipient" via the identity force-stamp.
    full_name: stop.recipientName.trim(),
    phone: stop.recipientPhone.trim(),
    notes: stop.notes.trim(),
    scheduled_at: stop.scheduledAt,
    // Handoff preferences the customer picked on the dropoff card. Both are
    // accepted by the customer create endpoint and mirror the merchant wizard.
    dropoff_type: stop.dropoffType,
    proof_required: stop.proofRequired,
  }));
  // Tags chosen on the Review step — omitted entirely when none were picked so
  // the payload stays clean.
  const tagsPayload = tags && tags.length > 0 ? tags : undefined;
  const firstStop = dropoffPayload[0];

  // Store pickup — the customer collects at the store, so there's no delivery
  // address to send. Drop the dropoffs entirely (the backend validation stands
  // down for store pickup) and blank the legacy mirror fields.
  const isStorePickup = fulfillmentType === 'store_pickup';

  // Package metrics — computed once via the shared derivation (also used
  // by the live delivery-fee quote so the previewed size-tier fee matches
  // what create will bill).
  const { weightKg, volumeL, lengthCm, widthCm, heightCm } = derivePackageMetrics({
    measurementMode, packageWeightInput, weightUnit,
    packageLengthCm, packageWidthCm, packageHeightCm, autoWeightKg,
  });
  const packageTypeValue = packageType.trim() || undefined;

  return {
    service_type: serviceType,
    pickup_address: formatAddressString(pickupAddress),
    pickup_lat: pickupLat,
    pickup_lng: pickupLng,
    pickup_notes: pickupNotes.trim(),
    pickup_location_id: branchId,
    fulfillment_type: fulfillmentType,
    weight_kg: weightKg,
    volume_l: volumeL,
    length_cm: lengthCm,
    width_cm: widthCm,
    height_cm: heightCm,
    package_type: packageTypeValue,
    dropoff_address: isStorePickup ? '' : (firstStop?.address ?? ''),
    delivery_type: deliveryType,
    payment_method: paymentMethod,
    // Only thread the saved-card id through when the customer picked
    // a card and the payment method is actually 'card' — cash /
    // online wallet orders shouldn't carry a stray card id.
    payment_method_id:
      paymentMethod === 'card' && selectedCardId !== null ? selectedCardId : undefined,
    // Only the "Other" arrangement carries free-form payment details.
    payment_details: paymentMethod === 'other' ? (otherPaymentDetails.trim() || undefined) : undefined,
    priority,
    notes,
    items: currentService.itemMode === 'list'
      ? validItems.map((item) => ({
          name: item.name.trim(),
          quantity: item.quantity,
          // Client-side preview price. The backend re-derives the
          // AUTHORITATIVE price from product_variant_id (tenant-scoped), so a
          // tampered price here is ignored — but we forward the catalog
          // linkage so it can. Items are catalog-only now (no free-text).
          price: item.price,
          product_id: item.product_id,
          product_variant_id: item.product_variant_id,
          sku: item.sku,
        }))
      : [{ name: description.trim(), quantity: 1, price: 0 }],
    description: description.trim(),
    recipient_name: isStorePickup ? '' : (firstStop?.full_name ?? ''),
    recipient_phone: isStorePickup ? '' : (firstStop?.phone ?? ''),
    scheduled_at: scheduledAt,
    total,
    routed_to: routedTo,
    assigned_driver: driverName || undefined,
    dropoffs: isStorePickup ? [] : dropoffPayload,
    coupon_code: couponCode?.trim() || undefined,
    tags: tagsPayload,
  };
};
