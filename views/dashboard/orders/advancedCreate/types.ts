import type { AvailableDriver } from '../types';

/* ── Wizard steps ── */
export type StepKey = 'customer' | 'items' | 'options' | 'review';

export interface StepDescriptor {
  key: StepKey;
  label: string;
}

export type Coordinates = { lat: number; lng: number };
export type OrderType = 'on_demand' | 'scheduled';

/** Identity captured for a one-time / guest order. First name is required (so
 *  every guest is at least listed); last name, phone, and email are optional.
 *  The backend stores this as a `guest = true` customer. */
export interface GuestIdentity {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
}
export type VehicleType = 'cargo_bike' | 'bike' | 'car' | 'van' | 'truck';
export type DropoffType = 'customer' | 'reception' | 'safe_drop' | 'call_before_arrival';
export type MapSelectionTarget = { type: 'pickup' } | { type: 'dropoff'; index: number };
/** Where a route point's coordinates came from.
 *
 *  - `map`      — the operator placed or dragged the pin themselves.
 *  - `geocoded` — resolved from the address they typed.
 *  - `anchor`   — a placeholder the wizard dropped (at the pickup location) so
 *                 there is something to drag on an otherwise empty map. Nobody
 *                 has chosen this location, so it must NOT be presented as a
 *                 pin the operator set: the drop-off used to read "Pinned ✓"
 *                 straight after selecting a customer with no saved address,
 *                 directly above a "Dropoff address is required" error.
 *  - `null`     — no coordinates at all.
 */
export type LocationSource = 'map' | 'geocoded' | 'anchor' | null;
// 'none' = create the order unassigned (dispatch_strategy 'manual', no
// driver_id) so the merchant assigns later from the orders board. For
// scheduled orders 'auto' means auto-assign at release time (the
// scheduled:release cron), not at creation.
export type DriverAssignmentMode = 'auto' | 'manual' | 'none';
export type DriverStatusFilter = 'all' | 'online' | 'busy' | 'idle' | 'offline';

export interface TenantLocationOption {
  id: number | string;
  name: string;
  address: string;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  locationType: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface AddressPoint {
  id: string;
  address: string;
  coords: Coordinates | null;
  locationSource: LocationSource;
  timing: 'asap' | 'scheduled';
  scheduledDate: string;
  scheduledTime: string;
  addressDetails: string;
  block: string;
  floor: string;
  unit: string;
  fullName: string;
  phone: string;
  email: string;
  notesForDriver: string;
  dropoffType: DropoffType;
  proofRequired: boolean;
  /** Destination priority — the stop's position in the route. A numbered stop
   *  is visited in ascending order (Priority 1 first, then 2, 3…), anchored at
   *  the front of the run. `undefined` ("Auto") lets the nearest-neighbour
   *  optimiser place the stop. Client-side only (route ordering + map label);
   *  not persisted on the order. */
  priority?: number;
}

export type DispatchStrategy = 'nearest_pickup' | 'nearest_dropoff' | 'best_rated' | 'least_busy' | 'best_available';

export interface DispatchRules {
  autoAssignNearest: boolean;
  prioritizeHighestRated: boolean;
  roundRobin: boolean;
  respectZoneRestrictions: boolean;
}

export interface LocationSyncState {
  // 'approximate' means the geocoder couldn't match the full address but
  // landed somewhere reasonable from a fallback (city/area level). The pin
  // is plotted but the user should verify or use "Pin on map" for an exact
  // location.
  status: 'idle' | 'loading' | 'success' | 'approximate' | 'error';
  message: string;
}

export type AddressUpdateHandler = <K extends keyof AddressPoint>(field: K, value: AddressPoint[K]) => void;

/**
 * Weight unit picker. The backend always receives kilograms, so we convert
 * at submit time. The merchant's last selection is persisted to localStorage
 * so they don't have to re-pick on every order.
 */
export type WeightUnit = 'kg' | 'g' | 'lb' | 'oz';

export type PaymentMethodOption = 'cash' | 'card' | 'online' | 'other';

// Driver coords resolution:
//   1. Live GPS reported by the driver app (currentLat/currentLng) — always
//      preferred when available.
//   2. Driver's home / default address coords (defaultLat/defaultLng), set by
//      the merchant when the driver was added — the fallback when the driver
//      hasn't broadcast GPS yet, so the pin still reads roughly where the
//      driver is expected to be.
//   3. null — both unavailable; map shows no driver pin.
//
// `source` lets the UI tell live and fallback positions apart in copy
// ("Location pending" vs "Default location" vs "{distance}").
export type DriverCoordsResolution = {
  coords: Coordinates;
  source: 'live' | 'default';
} | null;

export interface AdvancedCreateOrderViewProps {
  /**
   * "merchant" (default) — full flow including Customer picker + manual driver
   * assignment, submits to the merchant orders endpoint.
   * "customer" — tenant customer self-service. Customer identity is forced
   * from the session, manual driver assignment is hidden, the payload is sent
   * to /customer/orders, and success returns to the customer orders list.
   */
  mode?: 'merchant' | 'customer';
}
