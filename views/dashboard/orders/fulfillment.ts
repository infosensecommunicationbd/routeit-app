import { fetchMerchantSettings, type ApiTenantLocation } from '../../../services/settings';

/**
 * Fulfillment mode chosen on the first step of the create-order flow.
 *
 * - `takeaway`    — the order is delivered to the customer's own location by a
 *                   driver. This is the classic flow (customer location +
 *                   driver assignment).
 * - `store_pickup`— the customer collects the order at the store. There is no
 *                   customer location to capture (the dropoff IS the store) and
 *                   no driver to assign.
 */
export type FulfillmentMode = 'takeaway' | 'store_pickup';

/** A saved store / pickup location the customer can collect from. Sourced from
 *  the tenant's saved locations (Settings → Locations); falls back to the
 *  merchant's business address when no locations are configured. */
export interface StorePickupLocation {
  id: number | null;
  name: string;
  address: string;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  isDefault: boolean;
}

/**
 * Marker appended to a store-pickup order's instructions so the fulfillment
 * mode is recoverable downstream (order list, detail, reports). It pre-dates
 * the `fulfillment_type` column and is now only the LEGACY fallback signal —
 * rows written before that column existed carry the marker with a NULL column.
 * New writes always set the column, so prefer it (see isStorePickupOrder).
 */
export const STORE_PICKUP_MARKER = 'Store pickup — customer collects at store';

/** True when an instructions / notes string carries the store-pickup marker. */
export function isStorePickupNote(text: string | null | undefined): boolean {
  return !!text && text.includes(STORE_PICKUP_MARKER);
}

/**
 * Shape accepted by the fulfillment predicates below. Deliberately structural
 * so every order representation can be passed as-is: the dashboard
 * `DummyOrder` (camelCase `fulfillmentType` / `dispatchNotes`), a raw merchant
 * or customer API order (snake_case `fulfillment_type` / `dispatch_notes`), or
 * a partially-hydrated row.
 */
export interface FulfillmentSignalOrder {
  /** Authoritative column (dashboard mapping — `DummyOrder.fulfillmentType`). */
  fulfillmentType?: FulfillmentMode | null;
  /** Authoritative column (raw API payloads — merchant + customer). */
  fulfillment_type?: FulfillmentMode | null;
  dispatchNotes?: string | null;
  specialInstructions?: string | null;
  dispatch_notes?: string | null;
  special_instructions?: string | null;
  notes?: string | null;
}

/**
 * True when an order is fulfilled by the customer collecting at the store.
 *
 * The `fulfillment_type` column is authoritative whenever it is set — that is
 * exactly the precedence the backend itself applies when re-pricing an edit
 * (`OrderService::updateForTenant`: an explicit fulfillment type "must win over
 * the stale marker still recorded in the order's preserved
 * special_instructions"). Both spellings are accepted so the merchant surfaces
 * (which map the column to `fulfillmentType`) and the customer surfaces (which
 * read the raw `fulfillment_type`) resolve the same order identically.
 *
 * Rows written before the column existed have it NULL; for those we fall back
 * to the legacy marker stamped into the order's dispatch notes / special
 * instructions at creation time.
 */
export function isStorePickupOrder(order: FulfillmentSignalOrder | null | undefined): boolean {
  if (!order) return false;

  // Authoritative column first — an explicit `takeaway` also wins, so an order
  // flipped out of store pickup stops reading as one even when a stale marker
  // survives in its notes.
  const column = order.fulfillmentType ?? order.fulfillment_type;
  if (column) return column === 'store_pickup';

  // Legacy rows (NULL column) — marker sniffing.
  return (
    isStorePickupNote(order.dispatchNotes) ||
    isStorePickupNote(order.specialInstructions) ||
    isStorePickupNote(order.dispatch_notes) ||
    isStorePickupNote(order.special_instructions) ||
    isStorePickupNote(order.notes)
  );
}

/**
 * True when an order is a store pickup the customer collects *now* rather than
 * a scheduled-for-later one. This is the case where there's no point routing it
 * through the pending → assign-driver flow: no courier is involved, so the
 * merchant marks it collected (delivered) directly the moment the customer
 * picks it up. Scheduled store pickups are excluded — they legitimately wait.
 */
export function isImmediateStorePickup(
  order: (FulfillmentSignalOrder & { scheduledDate?: string | null }) | null | undefined,
): boolean {
  if (!order) return false;
  return isStorePickupOrder(order) && !order.scheduledDate;
}

/** Prepend the store-pickup marker to an existing instructions string,
 *  avoiding a duplicate when it's already present. */
export function withStorePickupMarker(instructions?: string): string {
  const base = (instructions ?? '').trim();
  if (isStorePickupNote(base)) return base;
  return base ? `${STORE_PICKUP_MARKER} | ${base}` : STORE_PICKUP_MARKER;
}

/** What the marker is joined to the rest of the text with: ` | ` by
 *  `withStorePickupMarker` on either end, a line break by the customer
 *  create-order endpoint (which appends it after the customer's own text). */
const STORE_PICKUP_MARKER_JOINS = [' | ', '\r\n', '\n'];

/**
 * An instructions / notes string as a person should read it: without the
 * store-pickup marker. Null when the marker was all it held, so the caller can
 * drop the row instead of showing an empty one.
 *
 * The marker is a signal for code, stored inside a field that is also shown to
 * people — printed as-is it reads as a note nobody wrote ("Store pickup —
 * customer collects at store" under "Driver instructions", on an order with
 * no driver). Text that doesn't carry the marker is returned untouched.
 */
export function stripStorePickupMarker(text: string | null | undefined): string | null {
  if (text == null) return null;
  if (!isStorePickupNote(text)) return text;
  let rest = text;
  for (const join of STORE_PICKUP_MARKER_JOINS) {
    rest = rest
      .split(`${STORE_PICKUP_MARKER}${join}`).join('')
      .split(`${join}${STORE_PICKUP_MARKER}`).join('');
  }
  rest = rest.split(STORE_PICKUP_MARKER).join('').trim();
  return rest || null;
}

function mapLocation(l: ApiTenantLocation): StorePickupLocation {
  return {
    id: l.id,
    name: l.name,
    address: l.address,
    phone: l.phone,
    lat: l.latitude,
    lng: l.longitude,
    isDefault: l.is_default,
  };
}

/**
 * Load the merchant's store / pickup locations for the store-pickup flow.
 * Active locations are preferred; the default one is sorted first so callers
 * can pre-select `result[0]`. When the merchant has no saved locations we
 * synthesise a single option from their business address so store pickup still
 * works out of the box.
 */
export async function fetchStorePickupLocations(): Promise<StorePickupLocation[]> {
  const settings = await fetchMerchantSettings();
  const active = settings.locations.filter((l) => l.is_active);
  const usable = active.length > 0 ? active : settings.locations;

  if (usable.length > 0) {
    return usable
      .map(mapLocation)
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  }

  // No saved locations — fall back to the merchant's business address so the
  // store-pickup flow has somewhere to anchor the order.
  const address = settings.profile.address?.trim();
  if (address) {
    return [{
      id: null,
      name: settings.profile.business_name || settings.tenant.name || 'Store',
      address,
      phone: settings.profile.phone,
      lat: null,
      lng: null,
      isDefault: true,
    }];
  }

  return [];
}
