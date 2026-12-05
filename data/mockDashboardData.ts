import { buildTrackingUrl } from '../services/orders';

export interface Order {
  id: string;
  orderNumber: string;
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    avatar?: string;
  };
  items: Array<{
    name: string;
    quantity: number;
    price: number;
  }>;
  total: number;
  /** `failed` and `cancelled` are separate terminal states — see the note on
   *  `Delivery['status']` below. */
  status: 'pending' | 'assigned' | 'in_transit' | 'delivered' | 'failed' | 'cancelled';
  createdAt: Date;
  deliveryTime?: Date;
  driver?: {
    id: string;
    name: string;
    avatar?: string;
  };
  notes?: string;
  paymentMethod: 'cash' | 'card' | 'online' | 'other' | 'wallet';
  deliveryType: 'standard' | 'express' | 'scheduled' | 'food' | 'grocery' | 'parcel' | 'documents';
  packages?: Array<{
    id: string;
    barcode: string;
    description: string;
    weight: string;
    dimensions: string;
    status: 'packed' | 'shipped' | 'in_transit' | 'delivered';
  }>;
}

export interface Delivery {
  id: string;
  orderId: string;
  /** Null when no driver has been assigned yet (status = 'pending'). */
  driver: {
    id: string;
    name: string;
    phone: string;
    /** Driver's contact email, layered in from the roster by
     *  useDeliveryResolvers (the orders endpoint only carries id/name).
     *  Optional — absent until the roster loads / when the driver has none. */
    email?: string | null;
    vehicle: string;
    photo: string;
    avatar?: string;
    /** Driver's average star rating (0–5, one decimal). Layered in from the
     *  roster by useDeliveryResolvers — same backend `rating` field the
     *  Drivers panel and Orders driver column read. */
    rating?: number;
  } | null;
  pickup: {
    address: string;
    lat: number;
    lng: number;
    time: Date;
    /** Pickup "Notes for driver" (loading bay, handoff, store instructions). */
    notes?: string;
  };
  dropoff: {
    address: string;
    lat: number;
    lng: number;
    estimatedTime: Date;
    /** Dropoff "Notes for driver" for the (single-stop) destination. */
    notes?: string;
  };
  /** Full multi-stop dropoff list (geocoded stops only). The board's map
   *  passes this straight to DeliveryMap so a batched order renders one
   *  numbered pin per stop — matching the card's multi-stop distance/ETA
   *  totals. Absent/empty for single-stop orders (the collapsed `dropoff`
   *  block above remains the single-stop source). */
  stops?: Array<{
    lat: number;
    lng: number;
    name?: string;
    address?: string;
    /** True once the driver completed this stop — DeliveryMap renders it
     *  as a done pin and treats the next open stop as the active leg. */
    isCompleted?: boolean;
    /** Per-stop "Notes for driver" (gate code, unit, leave-at-door). */
    notes?: string;
  }>;
  /** When the order was created. Carried on the projection (rather than
   *  inferred from `pickup.time`, which slides to the pickup stamp) so the
   *  shared OrderAge chip can show how long a run has been open. */
  createdAt?: Date | string | null;
  /** Order-level scheduled instant (ISO) for a "Scheduled" delivery, so the
   *  board can show "Scheduled · <when>" — a held future order must not read
   *  as an assign-now pending one. Null/absent for on-demand deliveries. */
  scheduledAt?: string | null;
  /** 'pending' = order exists but no driver yet. Real backend status — never
   *  derived locally. `failed` and `cancelled` are DISTINCT terminal states:
   *  a failed delivery was attempted and didn't complete, a cancelled one was
   *  called off. Folding them together mislabels cancellations as failures on
   *  every surface that renders this shape. */
  status: 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'failed' | 'cancelled';
  distance: number;
  /** True while `distance` is a straight-line estimate (shown with "≈"). */
  distanceApproximate?: boolean;
  duration: number;
  currentLocation?: {
    lat: number;
    lng: number;
  };
  trackingUrl: string;
}

export type DriverDocumentStatus = 'pending' | 'verified' | 'rejected';
/** Adds the "nothing submitted" case — see `DriverDocumentSlotStatus` in
 *  `services/drivers.ts`, which this mirrors for the local UI Driver shape. */
export type DriverDocumentSlotStatus = DriverDocumentStatus | 'not_uploaded';

export interface Driver {
  id: string;
  name: string;
  /** First/last name as stored on the driver row. The display `name` above
   *  is composed from these for backwards compatibility with surfaces that
   *  still read a single field. */
  firstName?: string;
  lastName?: string;
  email: string;
  phone: string;
  avatar?: string;
  status: 'online' | 'offline' | 'busy' | 'idle' | 'available';
  /** Branch the driver belongs to (null = tenant-wide). */
  locationId?: number | null;
  locationName?: string | null;
  vehicle: {
    type: 'bicycle' | 'bike' | 'car' | 'van' | 'truck';
    model: string;
    plate: string;
  };
  rating: number;
  completedDeliveries: number;
  acceptanceRate: number;
  onTimeRate: number;
  earnings: {
    today: number;
    week: number;
    month: number;
  };
  joinedDate: Date;
  /** Keyed by the real upload `doc_type` values, so the roster reads the same
   *  slots the driver actually submits against. */
  documents: {
    id_card: DriverDocumentSlotStatus;
    drivers_license: DriverDocumentSlotStatus;
    vehicle_insurance: DriverDocumentSlotStatus;
    vehicle_registration: DriverDocumentSlotStatus;
  };
  zones: string[];
  avgWorkingHours: number;
  activeOrders: number;
  unresolvedTickets: number;
  lastActiveDate: Date;
  /** Home / base location pinned by the merchant during Add driver. */
  homeAddress?: string | null;
  homeLatitude?: number | null;
  homeLongitude?: number | null;
  /** Real suspension flag (maps from `is_suspended`), surfaced across the
   *  drivers module as the unified "Blocked" state: a blocked driver is
   *  hard-offline (heartbeat can't revive them), excluded from auto-dispatch,
   *  hidden from the add-order roster, and dropped from the live map. */
  isBlocked?: boolean;
  /** Account-level verification (maps from `is_verified`) — the merchant
   *  decision that opens the driver portal. Not a rollup of document
   *  approvals; those are reviewed per document on the detail page. */
  isVerified?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  firstName?: string | null;
  lastName?: string | null;
  email: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  isVerified: boolean;
  /** One-time / walk-in customer minted from an order — login-less, unverified. */
  guest?: boolean;
  registeredBy: 'self' | 'merchant';
  avatar?: string;
  type: 'regular' | 'vip' | 'new';
  status: 'active' | 'inactive' | 'blocked';
  totalOrders: number;
  activeOrders: number;
  totalSpent: number;
  /** Customer reputation rating (0–5, one decimal) — average of the ratings
   *  drivers + the merchant have left. Defaults to 5.0 with no ratings yet. */
  rating: number;
  /** How many reputation ratings back `rating`. */
  ratingCount: number;
  joinedDate: Date;
  lastOrderDate: Date | null;
  lastContactedDate: Date | null;
  addresses: Array<{
    id?: number;
    label: string;
    street?: string;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    countryId?: number | null;
    stateId?: number | null;
    cityId?: number | null;
    phone?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    address: string;
    isDefault: boolean;
  }>;
  notes?: Array<{
    id: number;
    body: string;
    authorName: string | null;
    createdAt: Date;
  }>;
  deletedAt?: Date | null;
  /** Customer's default tags (shared chip vocabulary). Prefill the Add-order
   *  wizard's Tags/handling when this customer is selected. */
  tags?: string[];
  preferences: {
    notifications: {
      email: boolean;
      sms: boolean;
      push: boolean;
      whatsapp: boolean;
    };
    deliveryInstructions?: string;
    /** Per-customer order defaults, prefilled into the Add-order wizard's first
     *  dropoff. Mirror ApiCustomer.default_dropoff_workflow / _proof_required. */
    defaultDropoffWorkflow?: string;
    defaultProofRequired?: boolean;
  };
  feedback: Array<{
    orderId: string;
    rating: number;
    comment: string;
    date: Date;
  }>;
}

export interface Analytics {
  overview: {
    totalOrders: number;
    totalRevenue: number;
    activeDeliveries: number;
    completedToday: number;
    averageDeliveryTime: number;
    customerSatisfaction: number;
    /** Distinct registered customers who ordered in the selected range — the
     *  correct denominator for period revenue-per-customer (vs the all-time
     *  base). Optional so mock builders needn't supply it. */
    periodCustomers?: number;
  };
  ordersByHour: Array<{ hour: number; orders: number }>;
  ordersByDay: Array<{ day: string; orders: number; avgDeliveryTime: number; lateDeliveries: number; failedDeliveries: number; deliveredDeliveries?: number }>;
  ordersByStatus: Array<{ status: string; count: number; percentage: number }>;
  topDrivers: Array<{
    id: string;
    name: string;
    deliveries: number;
    rating: number;
  }>;
  revenueByDay: Array<{ date: string; amount: number }>;
  popularItems: Array<{ name: string; orders: number; revenue: number }>;
}

/**
 * Period-over-period change deltas tagged onto generated Analytics so the
 * dashboard can render trend chips ("+12.4%", "-2.5 min") without
 * recomputing them at render time. Currency-style changes are stored as
 * pre-formatted strings so the generator can pick the sign and unit.
 */
export interface AnalyticsChanges {
  /** Order count change vs. previous period (e.g. `"+8.5%"`). */
  orderChange: string;
  /** Revenue change vs. previous period (e.g. `"+6.2%"`). */
  revenueChange: string;
  /** Average delivery-time change vs. previous period (e.g. `"-1.5 min"`). */
  deliveryChange: string;
  /** Customer-satisfaction change vs. previous period (e.g. `"+0.1"`). */
  satisfactionChange: string;
}

/**
 * SLA summary metrics tagged onto generated Analytics. `onTime` /
 * `response` are pre-formatted display strings (percentage / mm:ss);
 * `breached` is the raw integer count of breaches in the window.
 */
export interface AnalyticsSla {
  onTime: string;
  response: string;
  breached: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  date: Date;
  dueDate: Date;
  amount: number;
  /** ISO 4217 currency for this invoice's amounts. Optional for legacy/mock
   *  rows — renderers fall back to USD via `formatMoney` when absent. */
  currency?: string;
  /** Server-provided subtotal (pre-shipping). Optional; renderers fall back to
   *  summing line items when absent. */
  subtotal?: number;
  /** Server-provided shipping fee. Optional; treated as 0 when absent. */
  shippingFee?: number;
  status: 'paid' | 'pending' | 'overdue';
  items: Array<{
    description: string;
    quantity: number;
    rate: number;
    amount: number;
  }>;
  paymentMethod?: string;
  paidDate?: Date;
}

export interface BusinessSettings {
  profile: {
    businessName: string;
    email: string;
    phone: string;
    address: string;
    website: string;
    logo: string;
    timezone: string;
    currency: string;
    language: string;
    /** The merchant's operating country (nnjeim/world id), or null when unset.
     *  Round-trips to the API's `country_id`; drives app discovery and the
     *  locked country on this tenant's customers and drivers. */
    countryId: number | null;
    primaryColor: string;
    accentColor: string;
    autoAssignDriver: boolean;
    /** Optional merchant-set sub-prefix injected into every new
     *  order number between the system code and the sequence
     *  (e.g. "URGNT" → `#ALCA-URGNT-0001`). Empty string is
     *  treated as "not set" — the order falls back to `#ALCA-0001`. */
    orderPrefix: string;
    /** Optional merchant-set stem for auto-generated product SKUs
     *  (e.g. "ASD" → the inventory form generates `ASD-0001`). Empty
     *  string is "not set" — the generator falls back to the tenant code. */
    skuPrefix: string;
    /** Bill-to overrides for invoices from Routeit. Empty = use the
     *  matching business field. */
    billingName: string;
    billingEmail: string;
    taxId: string;
    billingAddress: string;
  };
  locations: Array<{
    id: string;
    name: string;
    address: string;
    phone: string;
    isActive: boolean;
    locationType: 'warehouse' | 'delivery_hub' | 'pickup_point' | 'hub_and_pickup';
    deliveryRadius: number;
    assignedDrivers: string[];
    autoAssign: boolean;
    coordinates?: { lat: number; lng: number } | null;
    operatingHours: Record<string, { open: string; close: string; closed: boolean }>;
    holidays: Array<{ date: string; label: string; closed: boolean; open?: string; close?: string }>;
  }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: 'owner' | 'admin' | 'manager' | 'staff';
    status: 'active' | 'inactive';
    lastLogin: Date;
  }>;
  integrations: Array<{
    id: string;
    name: string;
    type: 'pos' | 'ecommerce' | 'accounting' | 'marketing';
    status: 'connected' | 'disconnected';
    lastSync?: Date;
  }>;
  mapProvider: string;
  notifications: {
    orderAlerts: boolean;
    driverUpdates: boolean;
    paymentReminders: boolean;
    weeklyReports: boolean;
  };
}

// ── Shared pools used across mock data generators so cross-references are valid ──
const CUSTOMER_NAMES = [
  'John Smith', 'Sarah Johnson', 'Mike Williams', 'Emma Davis', 'Chris Brown',
  'Amanda Miller', 'Daniel Wilson', 'Jessica Taylor', 'Kevin Anderson', 'Rachel Moore',
  'Olivia Martinez', 'Ethan Clark', 'Sophia Lewis', 'Liam Walker', 'Ava Hall',
  'Noah Allen', 'Isabella Young', 'Mason King', 'Mia Wright', 'Lucas Scott',
  'Charlotte Green', 'Logan Baker', 'Amelia Adams', 'Elijah Nelson', 'Harper Carter',
  'James Mitchell', 'Evelyn Perez', 'Benjamin Roberts', 'Abigail Turner', 'Henry Phillips',
];

const DRIVER_NAMES = [
  'Alex Turner', 'Maria Garcia', 'David Chen', 'Sophie Anderson', 'James Wilson',
  'Emma Thompson', 'Ryan Martinez', 'Lisa Kim', 'Mark Johnson', 'Nina Patel',
  'Carlos Rivera', 'Aisha Khan', 'Tom Reed', 'Hannah Cooper', 'Ben Murphy',
  'Zoe Bennett', 'Jacob Hill', 'Grace Foster', 'Owen Bell', 'Ruby Sanders',
  'Eli Brooks', 'Lily Cox', 'Caleb Ward', 'Stella Diaz', 'Adam Reyes',
];

const CUSTOMER_POOL = CUSTOMER_NAMES.map((name, i) => ({
  id: `cust${i + 1}`,
  name,
  email: `${name.toLowerCase().replace(' ', '.')}@email.com`,
  phone: `+1234${String(567890 + i).padStart(6, '0')}`,
  address: `${100 + i} Main St, City, State ${10000 + i}`,
  avatar: `https://i.pravatar.cc/150?u=customer-${i + 1}`,
}));

const DRIVER_POOL = DRIVER_NAMES.map((name, i) => ({
  id: `drv${i + 1}`,
  name,
  phone: `+1987${String(654320 + i).padStart(6, '0')}`,
  avatar: `https://i.pravatar.cc/150?u=driver-${i + 1}`,
}));

/**
 * Tenant order prefix used for mock orders. Mirrors the backend's
 * #PREFIX-NNNN format: "Ice Age" → "ICE", non-letters stripped.
 * Falls back to "ORD" when no session/tenant is bound (storybook).
 * Reads the persisted tenant blob directly to avoid pulling the auth
 * service into mock-data — keeps this module side-effect free.
 */
const mockOrderPrefix = (): string => {
  if (typeof window === 'undefined') return 'ord';
  try {
    const raw = window.localStorage?.getItem('routeit_auth_tenant');
    if (!raw) return 'ord';
    const tenant = JSON.parse(raw);
    const name: string = tenant?.name ?? '';
    const letters = name.replace(/[^A-Za-z]/g, '');
    let prefix = letters.slice(0, 3).toLowerCase();
    while (prefix.length < 3) prefix += 'x';
    return prefix === 'xxx' ? 'ord' : prefix;
  } catch {
    return 'ord';
  }
};

// Mock Data Generation
const generateOrders = (): Order[] => {
  const statuses: Order['status'][] = ['pending', 'assigned', 'in_transit', 'delivered', 'cancelled'];
  const customers = CUSTOMER_POOL;
  const drivers = DRIVER_POOL.map(({ id, name, avatar }) => ({ id, name, avatar }));
  const prefix = mockOrderPrefix();

  const items = [
    { name: 'Electronics package', price: 89.99 },
    { name: 'Food delivery', price: 45.50 },
    { name: 'Document envelope', price: 15.00 },
    { name: 'Gift box', price: 67.80 },
    { name: 'Grocery bags', price: 123.45 },
  ];

  const packageDescriptions = [
    'Electronics - fragile',
    'Clothing & apparel',
    'Kitchen supplies',
    'Books & documents',
    'Health & beauty',
    'Home decor',
    'Sporting goods',
    'Toys & games',
    'Office supplies',
    'Food items - perishable',
  ];

  const packageWeights = ['0.5 kg', '1.2 kg', '2.5 kg', '3.0 kg', '4.8 kg', '0.8 kg', '1.5 kg', '6.0 kg', '0.3 kg', '2.0 kg'];
  const packageDimensions = ['20x15x10 cm', '30x20x15 cm', '40x30x20 cm', '25x25x10 cm', '50x35x25 cm', '15x10x8 cm', '35x25x18 cm', '45x30x30 cm'];
  const packageStatuses: Array<'packed' | 'shipped' | 'in_transit' | 'delivered'> = ['packed', 'shipped', 'in_transit', 'delivered'];

  return Array.from({ length: 120 }, (_, i) => {
    const customer = customers[Math.floor(Math.random() * customers.length)];
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const orderItems = Array.from({ length: Math.floor(Math.random() * 3) + 1 }, () => {
      const item = items[Math.floor(Math.random() * items.length)];
      return {
        ...item,
        quantity: Math.floor(Math.random() * 3) + 1,
      };
    });

    const total = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const createdAt = new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000);

    const orderNum = 1000 + i;
    const packageCount = Math.floor(Math.random() * 3) + 1;
    const packages = Array.from({ length: packageCount }, (_, j) => {
      // Map order status to appropriate package statuses
      let pkgStatus: 'packed' | 'shipped' | 'in_transit' | 'delivered';
      if (status === 'delivered') {
        pkgStatus = 'delivered';
      } else if (status === 'in_transit') {
        pkgStatus = packageStatuses[Math.floor(Math.random() * 2) + 2]; // in_transit or delivered
      } else if (status === 'assigned') {
        pkgStatus = packageStatuses[Math.floor(Math.random() * 2) + 1]; // shipped or in_transit
      } else {
        pkgStatus = 'packed';
      }

      return {
        id: `pkg_${orderNum}_${j + 1}`,
        barcode: `PKG-${orderNum}-${String(j + 1).padStart(4, '0')}`,
        description: packageDescriptions[Math.floor(Math.random() * packageDescriptions.length)],
        weight: packageWeights[Math.floor(Math.random() * packageWeights.length)],
        dimensions: packageDimensions[Math.floor(Math.random() * packageDimensions.length)],
        status: pkgStatus,
      };
    });

    return {
      id: `ord${orderNum}`,
      orderNumber: `#${prefix}-${String(orderNum).padStart(4, '0')}`,
      customer,
      items: orderItems,
      total,
      status,
      createdAt,
      deliveryTime: status === 'delivered' ? new Date(createdAt.getTime() + Math.random() * 2 * 60 * 60 * 1000) : undefined,
      driver: ['assigned', 'in_transit', 'delivered'].includes(status) ? drivers[Math.floor(Math.random() * drivers.length)] : undefined,
      paymentMethod: ['cash', 'card', 'online'][Math.floor(Math.random() * 3)] as Order['paymentMethod'],
      deliveryType: ['standard', 'express', 'scheduled', 'food', 'grocery', 'parcel', 'documents'][Math.floor(Math.random() * 7)] as Order['deliveryType'],
      packages,
    };
  });
};

const generateDeliveries = (): Delivery[] => {
  const vehicles = ['Toyota Corolla', 'Honda Civic', 'Yamaha R15', 'Ford Transit', 'Suzuki Gixxer', 'Mercedes Sprinter', 'Nissan Sentra', 'Honda CB350'];
  const drivers = DRIVER_POOL.map((d, i) => ({
    id: d.id,
    name: d.name,
    phone: d.phone,
    vehicle: vehicles[i % vehicles.length],
    photo: '/api/placeholder/40/40',
    avatar: d.avatar,
  }));

  const locations = [
    { pickup: '123 Store St, Downtown', dropoff: '456 Customer Ave, Suburbs', distance: 5.2 },
    { pickup: '789 Restaurant Rd, Midtown', dropoff: '321 Home St, Residential', distance: 3.8 },
    { pickup: '555 Mall Blvd, Shopping District', dropoff: '999 Office Park, Business Zone', distance: 7.5 },
    { pickup: '88 Warehouse Way, Industrial', dropoff: '14 Maple Crescent, Eastside', distance: 6.4 },
    { pickup: '202 Tech Park Dr, Innovation Hub', dropoff: '77 Sunset Blvd, Westside', distance: 9.1 },
    { pickup: '410 Pharmacy Ln, Midtown', dropoff: '33 Elm Avenue, Heights', distance: 2.7 },
  ];

  return Array.from({ length: 60 }, (_, i) => {
    const driver = drivers[Math.floor(Math.random() * drivers.length)];
    const location = locations[Math.floor(Math.random() * locations.length)];
    const status: Delivery['status'][] = ['assigned', 'picked_up', 'in_transit', 'delivered'];
    const currentStatus = status[Math.floor(Math.random() * status.length)];

    return {
      id: `del${1000 + i}`,
      orderId: `ord${1000 + Math.floor(Math.random() * 120)}`,
      driver,
      pickup: {
        address: location.pickup,
        lat: 40.7128 + (Math.random() - 0.5) * 0.1,
        lng: -74.0060 + (Math.random() - 0.5) * 0.1,
        time: new Date(Date.now() - Math.random() * 60 * 60 * 1000),
      },
      dropoff: {
        address: location.dropoff,
        lat: 40.7128 + (Math.random() - 0.5) * 0.1,
        lng: -74.0060 + (Math.random() - 0.5) * 0.1,
        estimatedTime: new Date(Date.now() + Math.random() * 60 * 60 * 1000),
      },
      status: currentStatus,
      distance: location.distance,
      duration: Math.round(location.distance * 4 + Math.random() * 10),
      currentLocation: ['in_transit', 'assigned', 'picked_up'].includes(currentStatus) ? {
        lat: 40.7128 + (Math.random() - 0.5) * 0.05,
        lng: -74.0060 + (Math.random() - 0.5) * 0.05,
      } : undefined,
      trackingUrl: buildTrackingUrl(`mock${String(1000 + i).padStart(4, '0')}${'x'.repeat(40)}`),
    };
  });
};

const generateDrivers = (): Driver[] => {
  const names = DRIVER_NAMES;

  const vehicles = [
    { type: 'bike' as const, models: ['Yamaha R15', 'Honda CB350', 'Suzuki Gixxer'] },
    { type: 'car' as const, models: ['Toyota Corolla', 'Honda Civic', 'Nissan Sentra'] },
    { type: 'van' as const, models: ['Ford Transit', 'Mercedes Sprinter', 'Nissan NV200'] },
  ];

  const zones = ['Downtown', 'Suburbs', 'Airport', 'Industrial', 'Residential East', 'Residential West'];

  return names.map((name, i) => {
    const vehicleType = vehicles[Math.floor(Math.random() * vehicles.length)];
    const vehicle = {
      type: vehicleType.type,
      model: vehicleType.models[Math.floor(Math.random() * vehicleType.models.length)],
      plate: `ABC${1000 + i}`,
    };

    const completedDeliveries = Math.floor(Math.random() * 1000) + 100;
    const rating = 4 + Math.random();
    const acceptanceRate = 75 + Math.random() * 20;
    const onTimeRate = 85 + Math.random() * 12;

    return {
      id: `drv${i + 1}`,
      name,
      email: `${name.toLowerCase().replace(' ', '.')}@email.com`,
      phone: `+1987${String(654320 + i).padStart(6, '0')}`,
      avatar: `https://i.pravatar.cc/150?u=driver-${i + 1}`,
      status: ['online', 'offline', 'busy', 'idle', 'available'][Math.floor(Math.random() * 5)] as Driver['status'],
      vehicle,
      rating: Math.round(rating * 10) / 10,
      completedDeliveries,
      acceptanceRate: Math.round(acceptanceRate),
      onTimeRate: Math.round(onTimeRate),
      earnings: {
        today: Math.round(Math.random() * 200 + 50),
        week: Math.round(Math.random() * 1000 + 300),
        month: Math.round(Math.random() * 4000 + 1500),
      },
      joinedDate: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000),
      documents: {
        id_card: (Math.random() > 0.1 ? 'verified' : 'pending') as DriverDocumentSlotStatus,
        drivers_license: (Math.random() > 0.1 ? 'verified' : 'pending') as DriverDocumentSlotStatus,
        vehicle_insurance: (Math.random() > 0.15 ? 'verified' : 'pending') as DriverDocumentSlotStatus,
        vehicle_registration: (Math.random() > 0.05 ? 'verified' : 'not_uploaded') as DriverDocumentSlotStatus,
      },
      zones: zones.slice(0, Math.floor(Math.random() * 3) + 1),
      avgWorkingHours: Math.round((6 + Math.random() * 4) * 10) / 10,
      activeOrders: Math.floor(Math.random() * 5),
      unresolvedTickets: Math.floor(Math.random() * 4),
      lastActiveDate: new Date(Date.now() - Math.floor(Math.random() * 90) * 24 * 60 * 60 * 1000),
    };
  });
};

const generateCustomers = (): Customer[] => {
  const names = CUSTOMER_NAMES;

  return names.map((name, i) => {
    const totalOrders = Math.floor(Math.random() * 50) + 1;
    const avgOrderValue = 50 + Math.random() * 100;
    const joinedDate = new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000);

    const statusRoll = Math.random();
    return {
      id: `cust${i + 1}`,
      name,
      email: `${name.toLowerCase().replace(' ', '.')}@email.com`,
      phone: `+1234${String(567890 + i).padStart(6, '0')}`,
      emailVerified: Math.random() > 0.3,
      phoneVerified: Math.random() > 0.5,
      isVerified: true,
      registeredBy: Math.random() > 0.5 ? 'self' : 'merchant',
      avatar: `https://i.pravatar.cc/150?u=customer-${i + 1}`,
      type: totalOrders > 20 ? 'vip' : totalOrders > 5 ? 'regular' : 'new' as Customer['type'],
      status: (statusRoll > 0.15 ? 'active' : statusRoll > 0.05 ? 'inactive' : 'blocked') as Customer['status'],
      totalOrders,
      activeOrders: Math.floor(Math.random() * 4),
      totalSpent: Math.round(totalOrders * avgOrderValue),
      rating: Math.round((4 + Math.random()) * 10) / 10,
      ratingCount: Math.floor(Math.random() * 20),
      joinedDate,
      lastOrderDate: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
      lastContactedDate: Math.random() > 0.3 ? new Date(Date.now() - Math.random() * 14 * 24 * 60 * 60 * 1000) : null,
      addresses: [
        {
          label: 'Home',
          address: `${100 + i} Main St, City, State 12345`,
          isDefault: true,
        },
        {
          label: 'Work',
          address: `${200 + i} Office Blvd, Business District 12346`,
          isDefault: false,
        },
      ],
      preferences: {
        notifications: {
          email: Math.random() > 0.3,
          sms: Math.random() > 0.4,
          push: Math.random() > 0.2,
          whatsapp: Math.random() > 0.5,
        },
        deliveryInstructions: Math.random() > 0.5 ? ['Leave at door', 'Ring doorbell twice', 'Call before delivery', 'Leave with security'][Math.floor(Math.random() * 4)] : undefined,
      },
      feedback: Array.from({ length: Math.min(3, totalOrders) }, (_, j) => ({
        orderId: `ord${1000 + i * 10 + j}`,
        rating: Math.floor(Math.random() * 2) + 4,
        comment: ['Great service!', 'Fast delivery', 'Very professional', 'Excellent experience'][Math.floor(Math.random() * 4)],
        date: new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000),
      })),
    };
  });
};

const generateAnalytics = (): Analytics => {
  return {
    overview: {
      totalOrders: 1847,
      totalRevenue: 84563.45,
      activeDeliveries: 23,
      completedToday: 156,
      averageDeliveryTime: 28.5,
      customerSatisfaction: 4.6,
    },
    ordersByHour: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      orders: Math.floor(Math.random() * 50) + 10 + (hour >= 11 && hour <= 14 ? 50 : 0) + (hour >= 18 && hour <= 20 ? 40 : 0),
    })),
    ordersByDay: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => {
      const orders = Math.floor(Math.random() * 100) + 200 + (day === 'Fri' || day === 'Sat' ? 100 : 0);
      return {
        day,
        orders,
        avgDeliveryTime: Math.floor(Math.random() * 15) + 22,
        lateDeliveries: Math.floor(Math.random() * orders * 0.06) + 2,
        failedDeliveries: Math.floor(Math.random() * orders * 0.04) + 1,
      };
    }),
    ordersByStatus: [
      { status: 'Delivered', count: 1523, percentage: 82.5 },
      { status: 'In transit', count: 156, percentage: 8.4 },
      { status: 'Pending', count: 98, percentage: 5.3 },
      { status: 'Cancelled', count: 70, percentage: 3.8 },
    ],
    topDrivers: [
      { id: 'drv1', name: 'Alex Turner', deliveries: 234, rating: 4.9 },
      { id: 'drv2', name: 'Maria Garcia', deliveries: 215, rating: 4.8 },
      { id: 'drv3', name: 'David Chen', deliveries: 198, rating: 4.9 },
      { id: 'drv4', name: 'Sophie Anderson', deliveries: 187, rating: 4.7 },
    ],
    revenueByDay: Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - i);
      return {
        date: date.toISOString().split('T')[0],
        amount: Math.floor(Math.random() * 5000) + 8000,
      };
    }).reverse(),
    popularItems: [
      { name: 'Food delivery', orders: 523, revenue: 23785.50 },
      { name: 'Electronics package', orders: 412, revenue: 37076.88 },
      { name: 'Grocery bags', orders: 387, revenue: 47795.15 },
      { name: 'Document envelope', orders: 298, revenue: 4470.00 },
      { name: 'Gift box', orders: 227, revenue: 15402.60 },
    ],
  };
};

/* ── Seeded random for stable per-range data ── */
const seededRandom = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

export const generateAnalyticsForRange = (range: '7d' | '30d' | '90d' | 'custom', customDays?: number, seedOffset = 0): Analytics => {
  const days = range === 'custom' ? (customDays || 7) : range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const baseSeed = range === 'custom' ? (days * 7 + 53) : range === '7d' ? 42 : range === '30d' ? 137 : 313;
  const seed = baseSeed + seedOffset;
  const rand = seededRandom(seed);

  // Scale factors relative to 7-day baseline
  const scale = days / 7;

  const totalOrders = Math.round((1847 + (rand() - 0.5) * 200) * scale);
  const totalRevenue = Math.round((84563 + (rand() - 0.5) * 5000) * scale * 100) / 100;
  const avgDelivery = +(28.5 + (rand() - 0.5) * 8).toFixed(1);
  const satisfaction = +(4.4 + rand() * 0.5).toFixed(1);

  // Change percentages — interpolate based on days
  const changePct = Math.min(days / 90, 1);
  const orderChange = `+${(8 + changePct * 12).toFixed(1)}%`;
  const revenueChange = `+${(6 + changePct * 18).toFixed(1)}%`;
  const deliveryChange = `-${(1.5 + changePct * 3).toFixed(1)} min`;
  const satisfactionChange = `+${(0.1 + changePct * 0.3).toFixed(1)}`;

  // Orders by hour (always 24h pattern, scaled by range)
  const ordersByHour = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    orders: Math.round(
      (Math.floor(rand() * 50) + 10
        + (hour >= 11 && hour <= 14 ? 50 : 0)
        + (hour >= 18 && hour <= 20 ? 40 : 0))
      * scale
    ),
  }));

  // Orders by day — adapt labels based on day count
  const withDayStats = (day: string, orders: number) => ({
    day,
    orders,
    avgDeliveryTime: Math.floor(rand() * 15) + 22,
    lateDeliveries: Math.floor(rand() * orders * 0.06) + 2,
    failedDeliveries: Math.floor(rand() * orders * 0.04) + 1,
  });

  let ordersByDay: Analytics['ordersByDay'];
  if (days <= 14) {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    ordersByDay = Array.from({ length: Math.min(days, 7) }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (Math.min(days, 7) - 1 - i));
      const dayLabel = dayNames[d.getDay()];
      const orders = Math.floor(rand() * 100) + 200 + (dayLabel === 'Fri' || dayLabel === 'Sat' ? 100 : 0);
      return withDayStats(dayLabel, orders);
    });
  } else if (days <= 90) {
    const weeks = Math.ceil(days / 7);
    ordersByDay = Array.from({ length: Math.min(weeks, 8) }, (_, i) => {
      const orders = Math.floor(rand() * 400) + 1600;
      return withDayStats(`Wk ${i + 1}`, orders);
    });
  } else if (days <= 365) {
    const months = Math.ceil(days / 30);
    ordersByDay = Array.from({ length: Math.min(months, 12) }, (_, i) => {
      const orders = Math.floor(rand() * 1500) + 7000;
      return withDayStats(`Mo ${i + 1}`, orders);
    });
  } else {
    const years = Math.ceil(days / 365);
    ordersByDay = Array.from({ length: Math.min(years, 10) }, (_, i) => {
      const orders = Math.floor(rand() * 20000) + 80000;
      return withDayStats(`Yr ${i + 1}`, orders);
    });
  }

  // Revenue by day
  const revenueByDay = Array.from({ length: days }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (days - 1 - i));
    return {
      date: date.toISOString().split('T')[0],
      amount: Math.floor(rand() * 5000) + 8000,
    };
  });

  // Order status — scale counts, recalculate percentages
  const deliveredCount = Math.round(totalOrders * (0.80 + rand() * 0.05));
  const inTransitCount = Math.round(totalOrders * (0.06 + rand() * 0.04));
  const pendingCount = Math.round(totalOrders * (0.03 + rand() * 0.04));
  const cancelledCount = Math.max(0, totalOrders - deliveredCount - inTransitCount - pendingCount);
  const statusTotal = deliveredCount + inTransitCount + pendingCount + cancelledCount;
  const ordersByStatus: Analytics['ordersByStatus'] = [
    { status: 'Delivered', count: deliveredCount, percentage: +((deliveredCount / statusTotal) * 100).toFixed(1) },
    { status: 'In transit', count: inTransitCount, percentage: +((inTransitCount / statusTotal) * 100).toFixed(1) },
    { status: 'Pending', count: pendingCount, percentage: +((pendingCount / statusTotal) * 100).toFixed(1) },
    { status: 'Cancelled', count: cancelledCount, percentage: +((cancelledCount / statusTotal) * 100).toFixed(1) },
  ];

  // Top drivers — scale deliveries by range
  const topDrivers: Analytics['topDrivers'] = [
    { id: 'drv1', name: 'Alex Turner', deliveries: Math.round((234 + rand() * 40) * scale), rating: +(4.7 + rand() * 0.3).toFixed(1) },
    { id: 'drv2', name: 'Maria Garcia', deliveries: Math.round((215 + rand() * 40) * scale), rating: +(4.6 + rand() * 0.3).toFixed(1) },
    { id: 'drv3', name: 'David Chen', deliveries: Math.round((198 + rand() * 40) * scale), rating: +(4.7 + rand() * 0.3).toFixed(1) },
    { id: 'drv4', name: 'Sophie Anderson', deliveries: Math.round((187 + rand() * 40) * scale), rating: +(4.5 + rand() * 0.3).toFixed(1) },
  ].sort((a, b) => b.deliveries - a.deliveries);

  // Popular items — scale by range
  const popularItems: Analytics['popularItems'] = [
    { name: 'Food delivery', orders: Math.round((523 + rand() * 80) * scale), revenue: Math.round((23785 + rand() * 3000) * scale * 100) / 100 },
    { name: 'Electronics package', orders: Math.round((412 + rand() * 60) * scale), revenue: Math.round((37076 + rand() * 4000) * scale * 100) / 100 },
    { name: 'Grocery bags', orders: Math.round((387 + rand() * 50) * scale), revenue: Math.round((47795 + rand() * 5000) * scale * 100) / 100 },
    { name: 'Document envelope', orders: Math.round((298 + rand() * 40) * scale), revenue: Math.round((4470 + rand() * 800) * scale * 100) / 100 },
    { name: 'Gift box', orders: Math.round((227 + rand() * 30) * scale), revenue: Math.round((15402 + rand() * 2000) * scale * 100) / 100 },
  ];

  // SLA metrics — interpolate based on day span
  const slaOnTimePct = 97 - (days / 90) * 5;
  const slaOnTime = `${slaOnTimePct.toFixed(1)}%`;
  const responseMin = Math.floor(4 + (days / 90) * 2);
  const responseSec = Math.floor(rand() * 50) + 5;
  const slaResponse = `${responseMin}m ${responseSec.toString().padStart(2, '0')}s`;
  const slaBreach = Math.round(23 * scale * (0.8 + rand() * 0.4));

  return {
    overview: {
      totalOrders,
      totalRevenue,
      activeDeliveries: Math.floor(rand() * 20) + 15,
      completedToday: Math.floor(rand() * 80) + 120,
      averageDeliveryTime: avgDelivery,
      customerSatisfaction: satisfaction,
    },
    ordersByHour,
    ordersByDay,
    ordersByStatus,
    topDrivers,
    revenueByDay,
    popularItems,
    _changes: { orderChange, revenueChange, deliveryChange, satisfactionChange },
    _sla: { onTime: slaOnTime, response: slaResponse, breached: slaBreach },
  } as Analytics & { _changes: AnalyticsChanges; _sla: AnalyticsSla };
};

const generateInvoices = (): Invoice[] => {
  return Array.from({ length: 20 }, (_, i) => {
    const date = new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000);
    const dueDate = new Date(date.getTime() + 30 * 24 * 60 * 60 * 1000);
    const isPaid = Math.random() > 0.4;
    const isOverdue = !isPaid && dueDate < new Date();

    const items = [
      { description: 'Monthly subscription - pro plan', quantity: 1, rate: 299.99 },
      { description: 'Delivery fees', quantity: Math.floor(Math.random() * 100) + 50, rate: 2.50 },
      { description: 'Express delivery surcharge', quantity: Math.floor(Math.random() * 20) + 5, rate: 5.00 },
      { description: 'API usage fees', quantity: Math.floor(Math.random() * 1000) + 100, rate: 0.05 },
    ];

    const selectedItems = items.slice(0, Math.floor(Math.random() * 3) + 1);
    const amount = selectedItems.reduce((sum, item) => sum + item.quantity * item.rate, 0);

    return {
      id: `inv${2000 + i}`,
      invoiceNumber: `INV-${2000 + i}`,
      date,
      dueDate,
      amount: Math.round(amount * 100) / 100,
      status: isPaid ? 'paid' : isOverdue ? 'overdue' : 'pending',
      items: selectedItems.map(item => ({
        ...item,
        amount: Math.round(item.quantity * item.rate * 100) / 100,
      })),
      paymentMethod: isPaid ? ['Credit Card', 'Bank Transfer', 'PayPal'][Math.floor(Math.random() * 3)] : undefined,
      paidDate: isPaid ? new Date(date.getTime() + Math.random() * 20 * 24 * 60 * 60 * 1000) : undefined,
    };
  });
};

const generateBusinessSettings = (): BusinessSettings => {
  return {
    profile: {
      businessName: 'QuickDeliver Co.',
      email: 'info@quickdeliver.com',
      phone: '+1 (555) 123-4567',
      address: '123 Business Ave, Suite 100, City, State 12345',
      website: 'https://quickdeliver.com',
      logo: '',
      timezone: 'America/New_York',
      currency: 'USD',
      language: 'en',
      countryId: null,
      primaryColor: '#2548AB',
      accentColor: '#6366F1',
      autoAssignDriver: true,
      // Optional merchant-set sub-prefix for order numbers
      // (e.g. "URGNT" → `#ALCA-URGNT-0001`). Empty string here
      // means "use the system prefix only" — the API normalises
      // empty / whitespace input to NULL so the order formatter
      // falls back to `#ALCA-0001`.
      orderPrefix: '',
      // Empty = no custom SKU stem; the generator uses the tenant code.
      skuPrefix: '',
      billingName: '',
      billingEmail: '',
      taxId: '',
      billingAddress: '',
    },
    locations: [
      {
        id: 'loc1',
        name: 'Main branch',
        address: '123 Business Ave, City, State 12345',
        phone: '+1 (555) 123-4567',
        isActive: true,
        locationType: 'hub_and_pickup' as const,
        deliveryRadius: 15,
        assignedDrivers: ['Mike Ross', 'Jake Miller'],
        autoAssign: true,
        coordinates: { lat: 40.7484, lng: -73.9857 },
        operatingHours: {
          monday: { open: '09:00', close: '21:00', closed: false },
          tuesday: { open: '09:00', close: '21:00', closed: false },
          wednesday: { open: '09:00', close: '21:00', closed: false },
          thursday: { open: '09:00', close: '21:00', closed: false },
          friday: { open: '09:00', close: '22:00', closed: false },
          saturday: { open: '10:00', close: '22:00', closed: false },
          sunday: { open: '10:00', close: '20:00', closed: false },
        },
        holidays: [
          { date: '2026-12-25', label: 'Christmas', closed: true },
          { date: '2026-01-01', label: 'New Year', closed: false, open: '12:00', close: '18:00' },
        ],
      },
      {
        id: 'loc2',
        name: 'Downtown location',
        address: '456 Center St, Downtown, State 12346',
        phone: '+1 (555) 123-4568',
        isActive: true,
        locationType: 'delivery_hub' as const,
        deliveryRadius: 10,
        assignedDrivers: ['Sarah Chen'],
        autoAssign: false,
        coordinates: { lat: 40.7831, lng: -73.9712 },
        operatingHours: {
          monday: { open: '08:00', close: '20:00', closed: false },
          tuesday: { open: '08:00', close: '20:00', closed: false },
          wednesday: { open: '08:00', close: '20:00', closed: false },
          thursday: { open: '08:00', close: '20:00', closed: false },
          friday: { open: '08:00', close: '21:00', closed: false },
          saturday: { open: '09:00', close: '21:00', closed: false },
          sunday: { open: '', close: '', closed: true },
        },
        holidays: [],
      },
    ],
    users: [
      {
        id: 'usr1',
        name: 'John Owner',
        email: 'John@quickdeliver.Com',
        role: 'owner',
        status: 'active',
        lastLogin: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
      {
        id: 'usr2',
        name: 'Sarah Admin',
        email: 'Sarah@quickdeliver.Com',
        role: 'admin',
        status: 'active',
        lastLogin: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
      {
        id: 'usr3',
        name: 'Mike Manager',
        email: 'Mike@quickdeliver.Com',
        role: 'manager',
        status: 'active',
        lastLogin: new Date(Date.now() - 4 * 60 * 60 * 1000),
      },
      {
        id: 'usr4',
        name: 'Emma Staff',
        email: 'Emma@quickdeliver.Com',
        role: 'staff',
        status: 'inactive',
        lastLogin: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      },
    ],
    integrations: [
      {
        id: 'int1',
        name: 'Square POS',
        type: 'pos',
        status: 'connected',
        lastSync: new Date(Date.now() - 30 * 60 * 1000),
      },
      {
        id: 'int2',
        name: 'Shopify',
        type: 'ecommerce',
        status: 'connected',
        lastSync: new Date(Date.now() - 45 * 60 * 1000),
      },
      {
        id: 'int3',
        name: 'QuickBooks',
        type: 'accounting',
        status: 'disconnected',
      },
      {
        id: 'int4',
        name: 'Mailchimp',
        type: 'marketing',
        status: 'connected',
        lastSync: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
    ],
    mapProvider: 'google_maps',
    notifications: {
      orderAlerts: true,
      driverUpdates: true,
      paymentReminders: false,
      weeklyReports: true,
    },
  };
};

// ── Additional interfaces ──

export interface AppNotification {
  id: number;
  message: string;
  time: string;
  unread: boolean;
  type:
    | 'order'
    | 'delivery'
    | 'payment'
    | 'driver'
    | 'document_review_required'
    | 'document_verified'
    | 'document_rejected'
    | 'customer_created'
    | 'support';
  /** Deep link the dropdown navigates to on click. Null for informational
   *  notifications that don't have a follow-up action. */
  link?: string | null;
  payload?: Record<string, unknown> | null;
}

export interface Refund {
  id: string;
  orderId: string;
  customer: string;
  amount: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'processed';
  requestedAt: Date;
  processedAt?: Date;
  estimatedDays?: number;
}

export interface BatchImport {
  id: string;
  fileName: string;
  orderCount: number;
  status: 'completed' | 'processing' | 'in_review' | 'failed';
  uploadedAt: Date;
}

export interface AuditLog {
  action: string;
  actor: string;
  when: string;
  type: 'info' | 'warning' | 'success';
}

export type SupportTicketStatus = 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
export type SupportTicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type SupportTicketCategory = 'technical' | 'billing' | 'delivery' | 'order' | 'inventory' | 'account' | 'integration' | 'other';

export interface SupportTicketMessage {
  id: string;
  author: string;
  role: 'merchant' | 'support';
  content: string;
  /** Files attached to the message (URLs from the API). Absent on mock rows. */
  attachments?: string[];
  internal?: boolean;
  createdAt: Date;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  category: SupportTicketCategory;
  /** Where the ticket came from, or — for a merchant-raised one — who it is
   *  for. Widened past customer/driver so an admin or general ticket can carry
   *  its own tag instead of showing none. */
  source?: 'customer' | 'driver' | 'admin' | 'merchant' | 'staff' | 'system' | 'other';
  /** The customer or driver the ticket concerns, when a merchant raised it
   *  about someone. Absent on admin/general tickets. */
  about?: { type: 'customer' | 'driver'; id: number; name: string };
  createdAt: Date;
  updatedAt: Date;
  requester: string;
  assignedTo: string;
  orderRef?: string;
  firstResponseAt?: Date;
  firstResponseDeadline?: Date;
  slaStatus?: 'responded' | 'on_track' | 'approaching' | 'breached';
  messages: SupportTicketMessage[];
}

// ── Additional generators ──

const generateNotifications = (): AppNotification[] => [
  { id: 1, message: 'New order received #1234', time: '2 min ago', unread: true, type: 'order' },
  { id: 2, message: 'Driver Alex completed delivery #1228', time: '5 min ago', unread: true, type: 'delivery' },
  { id: 3, message: 'Payment of $245.50 received', time: '12 min ago', unread: true, type: 'payment' },
  { id: 4, message: 'Driver Maria is now online', time: '18 min ago', unread: false, type: 'driver' },
  { id: 5, message: 'Order #1220 marked as delivered', time: '25 min ago', unread: false, type: 'delivery' },
  { id: 6, message: 'New order received #1235', time: '30 min ago', unread: false, type: 'order' },
  { id: 7, message: 'Refund processed for order #1198', time: '1 hour ago', unread: false, type: 'payment' },
  { id: 8, message: 'Driver David went offline', time: '1 hour ago', unread: false, type: 'driver' },
  { id: 9, message: 'Batch import completed - 24 orders', time: '2 hours ago', unread: false, type: 'order' },
  { id: 10, message: 'Weekly revenue report is ready', time: '3 hours ago', unread: false, type: 'payment' },
];

const generateRefunds = (): Refund[] => [
  { id: 'ref1', orderId: 'ord1042', customer: 'Sarah Johnson', amount: 45.50, reason: 'Wrong item delivered', status: 'processed', requestedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), processedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), estimatedDays: 3 },
  { id: 'ref2', orderId: 'ord1038', customer: 'Mike Williams', amount: 89.99, reason: 'Item damaged during delivery', status: 'approved', requestedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), estimatedDays: 5 },
  { id: 'ref3', orderId: 'ord1029', customer: 'Emma Davis', amount: 15.00, reason: 'Delivery not received', status: 'pending', requestedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), estimatedDays: 7 },
  { id: 'ref4', orderId: 'ord1025', customer: 'Chris Brown', amount: 67.80, reason: 'Duplicate order', status: 'rejected', requestedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
  { id: 'ref5', orderId: 'ord1018', customer: 'John Smith', amount: 123.45, reason: 'Late delivery - over 2 hours', status: 'processed', requestedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), processedAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000), estimatedDays: 3 },
  { id: 'ref6', orderId: 'ord1012', customer: 'Amanda Miller', amount: 34.25, reason: 'Missing items from order', status: 'pending', requestedAt: new Date(Date.now() - 6 * 60 * 60 * 1000), estimatedDays: 5 },
];

const generateBatchImports = (): BatchImport[] => [
  { id: 'batch1', fileName: 'orders_jan_2026.csv', orderCount: 145, status: 'completed', uploadedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
  { id: 'batch2', fileName: 'bulk_delivery_feb.csv', orderCount: 89, status: 'completed', uploadedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) },
  { id: 'batch3', fileName: 'partner_orders.csv', orderCount: 24, status: 'processing', uploadedAt: new Date(Date.now() - 1 * 60 * 60 * 1000) },
  { id: 'batch4', fileName: 'weekend_rush.csv', orderCount: 67, status: 'in_review', uploadedAt: new Date(Date.now() - 12 * 60 * 60 * 1000) },
  { id: 'batch5', fileName: 'test_import.csv', orderCount: 3, status: 'failed', uploadedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
];

const generateAuditLogs = (): AuditLog[] => [
  { action: 'User role changed', actor: 'John Owner', when: 'Today, 10:24 AM', type: 'warning' },
  { action: 'Webhook URL updated', actor: 'Sarah Admin', when: 'Today, 09:02 AM', type: 'info' },
  { action: 'Notification preferences saved', actor: 'Mike Manager', when: 'Yesterday, 4:48 PM', type: 'success' },
  { action: 'New location added', actor: 'John Owner', when: 'Yesterday, 2:15 PM', type: 'info' },
  { action: 'Integration connected: Shopify', actor: 'Sarah Admin', when: 'Feb 19, 11:30 AM', type: 'success' },
  { action: 'API key regenerated', actor: 'John Owner', when: 'Feb 18, 3:45 PM', type: 'warning' },
  { action: 'Staff member removed', actor: 'John Owner', when: 'Feb 17, 10:00 AM', type: 'warning' },
  { action: 'Business profile updated', actor: 'Sarah Admin', when: 'Feb 16, 5:20 PM', type: 'info' },
];

const generateSupportTickets = (): SupportTicket[] => [
  {
    id: 'tkt_101',
    ticketNumber: 'SUP-101',
    subject: 'Delayed payout for last settlement cycle',
    status: 'in_progress',
    priority: 'high',
    category: 'billing',
    source: 'customer',
    createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 95 * 60 * 1000),
    requester: 'John Owner',
    assignedTo: 'Ava (Billing Ops)',
    messages: [
      {
        id: 'msg_101_1',
        author: 'John Owner',
        role: 'merchant',
        content: 'Payout expected yesterday did not arrive. Can you verify settlement status for this cycle?',
        createdAt: new Date(Date.now() - 47 * 60 * 60 * 1000),
      },
      {
        id: 'msg_101_2',
        author: 'Ava (Billing Ops)',
        role: 'support',
        content: 'We confirmed a processor hold and escalated to finance. Expected release is within 1 business day.',
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    ],
  },
  {
    id: 'tkt_102',
    ticketNumber: 'SUP-102',
    subject: 'Webhook retries failing for order.status.updated',
    status: 'open',
    priority: 'urgent',
    category: 'integration',
    source: 'driver',
    createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 30 * 60 * 1000),
    requester: 'Sarah Admin',
    assignedTo: 'Kai (Platform Support)',
    messages: [
      {
        id: 'msg_102_1',
        author: 'Sarah Admin',
        role: 'merchant',
        content: 'Webhook endpoint started returning 502 from your side. Retries exhausted on three events.',
        createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000),
      },
      {
        id: 'msg_102_2',
        author: 'Kai (Platform Support)',
        role: 'support',
        content: 'We detected regional incident around 03:20 UTC. Logs are being reviewed and we will backfill events.',
        createdAt: new Date(Date.now() - 30 * 60 * 1000),
      },
    ],
  },
  {
    id: 'tkt_103',
    ticketNumber: 'SUP-103',
    subject: `Customer reported missing item in delivery #${mockOrderPrefix()}-1266`,
    status: 'waiting_customer',
    priority: 'medium',
    category: 'delivery',
    source: 'customer',
    createdAt: new Date(Date.now() - 22 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
    requester: 'Mike Manager',
    assignedTo: 'Noah (Ops Support)',
    orderRef: `#${mockOrderPrefix()}-1266`,
    messages: [
      {
        id: 'msg_103_1',
        author: 'Mike Manager',
        role: 'merchant',
        content: `Need proof-of-delivery image and route log to validate customer claim for order #${mockOrderPrefix()}-1266.`,
        createdAt: new Date(Date.now() - 22 * 60 * 60 * 1000),
      },
      {
        id: 'msg_103_2',
        author: 'Noah (Ops Support)',
        role: 'support',
        content: 'Pod photo attached internally. Please confirm whether refund should be processed or replacement shipped.',
        createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      },
    ],
  },
  {
    id: 'tkt_104',
    ticketNumber: 'SUP-104',
    subject: 'Need access audit export for compliance review',
    status: 'resolved',
    priority: 'low',
    category: 'account',
    source: 'driver',
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    updatedAt: new Date(Date.now() - 30 * 60 * 60 * 1000),
    requester: 'Emma Staff',
    assignedTo: 'Liam (Security Support)',
    messages: [
      {
        id: 'msg_104_1',
        author: 'Emma Staff',
        role: 'merchant',
        content: 'Please share export steps for user login and role-change audit logs for this month.',
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      },
      {
        id: 'msg_104_2',
        author: 'Liam (Security Support)',
        role: 'support',
        content: 'Resolved: export generated from security > audit logs and sent through secure link.',
        createdAt: new Date(Date.now() - 30 * 60 * 60 * 1000),
      },
    ],
  },
];

// Export all mock data
export const mockOrders = generateOrders();
export const mockDeliveries = generateDeliveries();
export const mockDrivers = generateDrivers();
export const mockCustomers = generateCustomers();
export const mockAnalytics = generateAnalytics();
export const mockInvoices = generateInvoices();
export const mockBusinessSettings = generateBusinessSettings();
export const mockNotifications = generateNotifications();
export const mockRefunds = generateRefunds();
export const mockBatchImports = generateBatchImports();
export const mockAuditLogs = generateAuditLogs();
export const mockSupportTickets = generateSupportTickets();

// Helper function to search/filter orders
export const searchOrders = (query: string, status?: Order['status']): Order[] => {
  return mockOrders.filter(order => {
    const matchesQuery = !query ||
      order.orderNumber.toLowerCase().includes(query.toLowerCase()) ||
      order.customer.name.toLowerCase().includes(query.toLowerCase()) ||
      order.customer.email.toLowerCase().includes(query.toLowerCase());

    const matchesStatus = !status || order.status === status;

    return matchesQuery && matchesStatus;
  });
};

// Helper function to get order by ID
export const getOrderById = (id: string): Order | undefined => {
  return mockOrders.find(order => order.id === id);
};

// Helper function to get driver by ID
export const getDriverById = (id: string): Driver | undefined => {
  return mockDrivers.find(driver => driver.id === id);
};

// Helper function to get customer by ID
export const getCustomerById = (id: string): Customer | undefined => {
  return mockCustomers.find(customer => customer.id === id);
};
