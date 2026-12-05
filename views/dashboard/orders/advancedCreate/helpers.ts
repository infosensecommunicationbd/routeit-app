import { getAuthSession } from '../../../../services/auth';
import { haversineDistanceKm } from '../../../../services/routing';
import { resolveAvatarUrl, type ApiCustomer } from '../../../../services/customers';
import { resolveDriverAvatarUrl, type ApiDriver } from '../../../../services/drivers';
import { driverStatusDotClass, normalizeDriverStatus } from '../../../../services/driverStatus';
import type { Customer } from '../../../../data/mockDashboardData';
import type { AvailableDriver } from '../types';
import type { MapMarker } from '../../../../components/common/MapShell';
import { isValidEmail } from '../../../../utils/validation';
import type {
  AddressPoint,
  Coordinates,
  DriverCoordsResolution,
  GuestIdentity,
  LocationSyncState,
  VehicleType,
} from './types';
import { TIME_SLOT_VALUES } from './constants';

/**
 * Resolve the per-merchant order-number prefix that gets stamped on
 * every new order (e.g. `alca` for "Alpha Cafe", or `alca-urgnt` when
 * the merchant has set a custom sub-prefix in Settings).
 *
 * Prefers the server-allocated `tenants.code` — that's the stable,
 * merchant-facing identifier we expose in settings — and tacks the
 * optional `tenants.order_prefix` onto it when set. Falls back to a
 * 3-letter derivation from the business name only for legacy sessions
 * that pre-date the `code` column.
 */
export const getTenantOrderPrefix = (): string => {
  const session = getAuthSession();
  const code = session?.tenant?.code?.trim();
  const custom = (session?.tenant?.order_prefix ?? '').trim();

  if (code) {
    const base = code.toLowerCase();
    return custom ? `${base}-${custom.toLowerCase()}` : base;
  }

  // Legacy fallback — no `code` on this session. Same shape the
  // backend used before the `tenants.code` column existed: first
  // three letters of the name, non-letters stripped, x-padded. The
  // custom sub-prefix still applies if the merchant has set one.
  const name = session?.tenant?.name ?? '';
  const letters = name.replace(/[^A-Za-z]/g, '');
  let prefix = letters.slice(0, 3).toLowerCase();
  while (prefix.length < 3) prefix += 'x';
  return custom ? `${prefix}-${custom.toLowerCase()}` : prefix;
};

/**
 * The order-number *stem* for the current tenant — everything that
 * precedes the running sequence, including the trailing dash. Mirrors
 * the backend's `#code-` (plain) or `#code-middle-` (when a custom
 * middle is configured in Settings → Business profile) shape, so the
 * merchant-facing prefix the wizard shows always matches what the
 * server allocates.
 */
export const getTenantOrderStem = (): string => `#${getTenantOrderPrefix()}-`;

/**
 * Split a fully-formed order number such as `#alex-ae-0014` into its
 * stem (`#alex-ae-`). The stem is everything up to and including the
 * dash that precedes the trailing sequence digits, so a merchant's
 * optional middle segment is kept intact. Returns null when the value
 * doesn't end in a digit run (e.g. a half-typed custom reference),
 * letting callers fall back to the session-derived stem.
 */
export const splitOrderNumberStem = (value: string): string | null => {
  const match = value.match(/^(.*-)\d+$/);
  return match ? match[1] : null;
};

/**
 * Convert the backend customer payload into the legacy Customer UI shape the
 * wizard renders. Fields that don't exist server-side yet (feedback, per-order
 * ratings) default to empty arrays so the existing rating filter stays
 * functional (it just has nothing to match).
 */
export function apiCustomerToUi(c: ApiCustomer): Customer {
  const joined = c.created_at ? new Date(c.created_at) : new Date();
  const lastOrder = c.last_order_date ? new Date(c.last_order_date) : joined;
  const bookAddresses = (c.addresses ?? []).map((a) => ({
    id: a.id,
    label: a.label,
    street: a.street,
    city: a.city,
    state: a.state,
    postalCode: a.postal_code,
    country: a.country,
    // Carry the world-table FK ids + saved coords through so the Add Order
    // dropoff picker can pre-pin a saved address (and pre-select its
    // country/state/city) without a round-trip geocode. Addresses saved
    // before coords were captured come through as null and fall back to the
    // geocode-on-select path.
    countryId: a.country_id ?? null,
    stateId: a.state_id ?? null,
    cityId: a.city_id ?? null,
    latitude: a.latitude ?? null,
    longitude: a.longitude ?? null,
    phone: a.phone,
    address: [a.street, a.city, a.state, a.postal_code].filter(Boolean).join(', '),
    isDefault: a.is_default,
  }));
  // Fallback: list endpoint doesn't embed the address book, but it does
  // return the customer's single-string `address`. Expose it as a synthetic
  // entry so the wizard's dropoff dropdown has something to show until the
  // on-demand address-book fetch overwrites this with the real rows.
  const profileAddress = (c.address ?? '').trim();
  const addresses = bookAddresses.length > 0 || !profileAddress
    ? bookAddresses
    : [{
        label: 'Default',
        street: profileAddress,
        city: null,
        state: null,
        postalCode: null,
        country: null,
        phone: c.phone ?? null,
        address: profileAddress,
        isDefault: true,
      }];
  return {
    id: String(c.id),
    name: c.name,
    email: c.email ?? '',
    phone: c.phone ?? '',
    emailVerified: Boolean(c.email_verified_at),
    phoneVerified: Boolean(c.phone_verified_at),
    isVerified: Boolean(c.is_verified),
    guest: Boolean(c.guest),
    registeredBy: c.registered_by,
    avatar: resolveAvatarUrl(c.avatar_url) ?? undefined,
    type: c.type,
    status: c.status,
    totalOrders: c.total_orders ?? 0,
    activeOrders: 0,
    totalSpent: Number(c.total_spent ?? 0),
    rating: typeof c.rating === 'number' ? c.rating : 5,
    ratingCount: typeof c.rating_count === 'number' ? c.rating_count : 0,
    joinedDate: joined,
    lastOrderDate: lastOrder,
    lastContactedDate: null,
    addresses,
    notes: (c.notes ?? []).map((n) => ({
      id: n.id,
      body: n.body,
      authorName: n.author_name,
      createdAt: new Date(n.created_at),
    })),
    deletedAt: c.deleted_at ? new Date(c.deleted_at) : null,
    tags: c.tags ?? [],
    preferences: {
      notifications: c.notification_preferences ?? { email: true, sms: false, push: false, whatsapp: false, telegram: false },
      deliveryInstructions: c.delivery_instructions ?? undefined,
      defaultDropoffWorkflow: c.default_dropoff_workflow ?? undefined,
      defaultProofRequired: c.default_proof_required ?? undefined,
    },
    feedback: [],
  };
}

/**
 * Convert the backend driver payload into the AvailableDriver shape this
 * wizard's driver picker / dispatch panel expects. Keeping the transform
 * local avoids a circular import and makes it obvious which fields the UI
 * actually reads from the API.
 */
export function apiDriverToAvailable(d: ApiDriver): AvailableDriver {
  const vehicleLabel = d.vehicle?.model
    ? `${d.vehicle.model}${d.vehicle.type ? ` (${({ bicycle: 'Bicycle', bike: 'Motorbike', car: 'Car', van: 'Van', truck: 'Truck' } as Record<string, string>)[d.vehicle.type] ?? (d.vehicle.type.charAt(0).toUpperCase() + d.vehicle.type.slice(1))})` : ''}`
    : d.vehicle?.type ?? '-';
  const statusMap: Record<ApiDriver['status'], AvailableDriver['status']> = {
    online: 'online',
    available: 'available',
    busy: 'busy',
    idle: 'available',
    offline: 'offline',
  };
  return {
    id: String(d.id),
    name: d.name,
    phone: d.phone ?? '',
    vehicle: vehicleLabel,
    activeOrders: d.active_orders ?? 0,
    rating: Number(d.rating ?? 0),
    onTimeRate: Number(d.on_time_rate ?? 0),
    status: statusMap[d.status] ?? 'offline',
    distance: '-',
    avatar: resolveDriverAvatarUrl(d.avatar_url) ?? undefined,
    currentLat: typeof d.current_latitude === 'number' ? d.current_latitude : null,
    currentLng: typeof d.current_longitude === 'number' ? d.current_longitude : null,
    // Backend canonical field is `home_*`; `default_*` is the legacy alias still
    // emitted for backwards compat. Prefer `home_*` so the offline-driver map
    // pin lands on the address the merchant actually entered when adding the
    // driver, even after the API drops the deprecated alias.
    defaultAddress: d.home_address ?? d.default_address ?? null,
    defaultLat: typeof d.home_latitude === 'number'
      ? d.home_latitude
      : typeof d.default_latitude === 'number' ? d.default_latitude : null,
    defaultLng: typeof d.home_longitude === 'number'
      ? d.home_longitude
      : typeof d.default_longitude === 'number' ? d.default_longitude : null,
  };
}

let addressPointSequence = 0;
export const createAddressPointId = (): string => `address-point-${addressPointSequence++}`;
export const createIdleLocationSyncState = (): LocationSyncState => ({ status: 'idle', message: '' });
export const normalizeAddressText = (value: string): string => value.trim().replace(/\s+/g, ' ');

export const emptyAddressPoint = (): AddressPoint => ({
  id: createAddressPointId(),
  address: '',
  coords: null,
  locationSource: null,
  timing: 'asap',
  scheduledDate: '',
  scheduledTime: '',
  addressDetails: '',
  block: '',
  floor: '',
  unit: '',
  fullName: '',
  phone: '',
  email: '',
  notesForDriver: '',
  dropoffType: 'customer',
  proofRequired: true,
  // Destination priority defaults to "Auto" (undefined) — the route optimiser
  // places the stop unless the merchant pins a Priority 1/2/3… order.
  priority: undefined,
});

// Coordinates are NEVER invented from text. A pin appears on the map only
// when we have a real lat/lng — either typed via the "Pin on map" UX, or
// pulled from a saved warehouse / customer address record. Empty rows show
// no marker on the map; the address sidebar handles their presentation.
export const resolvePointCoordinates = (point: AddressPoint): Coordinates | null =>
  point.coords ?? null;

/**
 * Why the pickup cannot be used as it stands, or null when it is located.
 *
 * A pickup is where the driver is sent and where the delivery fee is measured
 * from, so typed text alone is not enough: it has to be a point on the map.
 * A saved store is the merchant's own configured address and is taken as it
 * stands — its location is set once, in the store's settings. A one-off typed
 * address has to be found: one that was not matched at all, or only loosely
 * (the lookup fell back to the street or the town), has to be corrected or
 * pinned, because the order would otherwise be placed wherever it landed.
 */
export const pickupLocationIssue = (
  point: Pick<AddressPoint, 'coords'>,
  sync: Pick<LocationSyncState, 'status'>,
  isSavedStore: boolean,
): string | null => {
  if (isSavedStore) return null;
  if (sync.status === 'loading' || (!point.coords && sync.status === 'idle')) {
    return 'Still finding the pickup address on the map. Try again in a moment, or use Pin on map.';
  }
  if (!point.coords) {
    return 'The pickup address could not be found on the map. Correct the address, or use Pin on map to set the exact spot.';
  }
  if (sync.status === 'approximate') {
    return 'The pickup address only matched approximately. Correct the address, or use Pin on map to set the exact spot.';
  }
  return null;
};

export const formatCoordinateLabel = (coords: Coordinates): string => `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;

export const formatTimeSlotLabel = (value: string): string => {
  const match = TIME_SLOT_VALUES.find((slot) => slot.value === value);
  return match ? match.label : '';
};

export const formatScheduleSummary = (isoDate: string, time: string): string => {
  if (!isoDate || !time) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  const dateLabel = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  return `${dateLabel} at ${formatTimeSlotLabel(time)}`;
};

export const parseDriverDistance = (driver: AvailableDriver): number => {
  const parsed = Number.parseFloat(driver.distance);
  return Number.isFinite(parsed) ? parsed : 99;
};

/* Dot colour comes from the shared presence vocabulary (`online` and its
   legacy spelling `available` are one green state, like the roster). */
export const getDriverStatusDotClass = (status: AvailableDriver['status']): string => driverStatusDotClass(status);

export const getDriverStatusBadgeClass = (status: AvailableDriver['status']): string => {
  const s = normalizeDriverStatus(status);
  if (s === 'online') return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/25 dark:text-emerald-50';
  if (s === 'busy') return 'bg-amber-100 text-amber-700 dark:bg-amber-400/25 dark:text-amber-50';
  if (s === 'idle') return 'bg-orange-100 text-orange-700 dark:bg-orange-400/25 dark:text-orange-50';
  // Offline gets a clear red signal so the dispatcher immediately sees
  // the driver isn't reachable. White text guarantees legibility on the
  // solid red badge in both themes.
  return 'bg-red-600 text-white dark:bg-red-500 dark:text-white';
};

export const matchesVehiclePreference = (driver: AvailableDriver, vehicleType: VehicleType | null): boolean => {
  if (!vehicleType) return true;
  const vehicle = driver.vehicle.toLowerCase();
  switch (vehicleType) {
    // `driver.vehicle` is the formatted label from apiDriverToAvailable,
    // which renders the canonical type as "Bicycle" / "Motorbike" / "Car"
    // / "Van" / "Truck". Crucially "bicycle" does NOT contain the substring
    // "bike", so the old `includes('bike')` test for the cargo_bike option
    // matched nothing and the preference silently fell back to the full
    // roster — i.e. the filter looked broken. Match each type on the word
    // it actually renders as (plus common free-text synonyms).
    case 'cargo_bike':
      return vehicle.includes('bicycle') || vehicle.includes('cargo bike') || vehicle.includes('cargo_bike');
    case 'bike':
      return vehicle.includes('motorbike') || vehicle.includes('motorcycle') || vehicle.includes('scooter') || vehicle.includes('moped');
    case 'car':
      return vehicle.includes('car');
    case 'van':
      return vehicle.includes('van') || vehicle.includes('transit') || vehicle.includes('sprinter');
    case 'truck':
      return vehicle.includes('truck') || vehicle.includes('lorry');
    default:
      return true;
  }
};

export const resolveDriverCoords = (driver: AvailableDriver): DriverCoordsResolution => {
  const liveLat = driver.currentLat;
  const liveLng = driver.currentLng;
  if (typeof liveLat === 'number' && typeof liveLng === 'number') {
    return { coords: { lat: liveLat, lng: liveLng }, source: 'live' };
  }
  const defLat = driver.defaultLat;
  const defLng = driver.defaultLng;
  if (typeof defLat === 'number' && typeof defLng === 'number') {
    return { coords: { lat: defLat, lng: defLng }, source: 'default' };
  }
  return null;
};

export const getAverageCenter = (markers: MapMarker[]): Coordinates | null => {
  if (markers.length === 0) return null;
  const total = markers.reduce(
    (acc, marker) => ({ lat: acc.lat + marker.lat, lng: acc.lng + marker.lng }),
    { lat: 0, lng: 0 },
  );
  return {
    lat: total.lat / markers.length,
    lng: total.lng / markers.length,
  };
};

export const splitGeometryByWaypoints = (geometry: Coordinates[], waypoints: Coordinates[] | null | undefined): Coordinates[][] => {
  if (geometry.length < 2) return [];
  if (!waypoints || waypoints.length <= 2) return [geometry];
  const cuts = [0];
  let searchFrom = 0;
  for (let waypointIndex = 1; waypointIndex < waypoints.length - 1; waypointIndex++) {
    const minIndex = searchFrom + 1;
    const maxIndex = geometry.length - (waypoints.length - waypointIndex);
    if (minIndex > maxIndex) break;
    let bestIndex = minIndex;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let geoIndex = minIndex; geoIndex <= maxIndex; geoIndex++) {
      const distance = haversineDistanceKm(geometry[geoIndex], waypoints[waypointIndex]);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = geoIndex;
      }
    }
    cuts.push(bestIndex);
    searchFrom = bestIndex;
  }
  cuts.push(geometry.length - 1);
  const segments: Coordinates[][] = [];
  for (let i = 1; i < cuts.length; i++) {
    const segment = geometry.slice(cuts[i - 1], cuts[i] + 1);
    if (segment.length >= 2) segments.push(segment);
  }
  return segments.length > 0 ? segments : [geometry];
};

export const getDrawableLegGeometries = (
  geometry: Coordinates[],
  legs: Array<{ geometry: Coordinates[] }> | undefined,
  waypoints: Coordinates[] | null | undefined,
): Coordinates[][] => {
  const expectedLegCount = waypoints && waypoints.length >= 2 ? waypoints.length - 1 : 1;
  const routedLegs = (legs ?? []).map((leg) => leg.geometry).filter((leg) => leg.length >= 2);
  if (routedLegs.length >= expectedLegCount) return routedLegs.slice(0, expectedLegCount);
  return splitGeometryByWaypoints(geometry, waypoints);
};

// Each measurement is independent and optional — the merchant fills in
// whatever they have on hand and the rest stays unset.
export const parsePositive = (value: string): number | undefined => {
  const n = Number(value);
  return value !== '' && Number.isFinite(n) && n > 0 ? n : undefined;
};

/**
 * What stops a walk-in guest from being saved, or null when they can be.
 * A first name lists them; a phone or an email is what lets the merchant —
 * and the driver — actually reach them, so at least one of the two is
 * required. An email, when given, must be a real one.
 */
export const guestContactIssue = (guest: GuestIdentity): string | null => {
  if (!guest.firstName.trim()) return "Enter the customer's first name.";
  const phone = guest.phone.trim();
  const email = guest.email.trim();
  if (!phone && !email) return 'Add a phone number or an email so the customer can be reached.';
  if (email && !isValidEmail(email)) return 'Enter a valid email address.';
  return null;
};
