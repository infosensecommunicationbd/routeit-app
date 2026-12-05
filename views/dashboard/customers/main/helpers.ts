import { type Customer } from '../../../../data/mockDashboardData';
import { resolveAvatarUrl, type ApiCustomer } from '../../../../services/customers';

/**
 * localStorage key for persisting the Customers filter selection across
 * navigation. Versioned (`_v1`) so a future schema change can break old
 * saved state by bumping to `_v2` instead of poisoning hydration.
 */
export const CUSTOMER_FILTERS_STORAGE_KEY = 'routeit_customers_filters_v1';

export interface CustomerFiltersSnapshot {
  selectedType: Customer['type'][];
  selectedStatus: Customer['status'][];
  dateFrom: string;
  dateTo: string;
}

export const CUSTOMER_FILTERS_DEFAULT: CustomerFiltersSnapshot = {
  selectedType: [],
  selectedStatus: [],
  dateFrom: '',
  dateTo: '',
};

export const readSavedCustomerFilters = (): CustomerFiltersSnapshot => {
  if (typeof window === 'undefined') return CUSTOMER_FILTERS_DEFAULT;
  try {
    const raw = window.localStorage.getItem(CUSTOMER_FILTERS_STORAGE_KEY);
    if (!raw) return CUSTOMER_FILTERS_DEFAULT;
    const parsed = JSON.parse(raw) as Partial<CustomerFiltersSnapshot> | null;
    if (!parsed || typeof parsed !== 'object') return CUSTOMER_FILTERS_DEFAULT;
    const validTypes: Customer['type'][] = ['vip', 'regular', 'new'];
    const validStatuses: Customer['status'][] = ['active', 'inactive', 'blocked'];
    return {
      selectedType: Array.isArray(parsed.selectedType)
        ? parsed.selectedType.filter((v): v is Customer['type'] => validTypes.includes(v as Customer['type']))
        : [],
      selectedStatus: Array.isArray(parsed.selectedStatus)
        ? parsed.selectedStatus.filter((v): v is Customer['status'] => validStatuses.includes(v as Customer['status']))
        : [],
      dateFrom: typeof parsed.dateFrom === 'string' ? parsed.dateFrom : '',
      dateTo: typeof parsed.dateTo === 'string' ? parsed.dateTo : '',
    };
  } catch {
    return CUSTOMER_FILTERS_DEFAULT;
  }
};

/** Convert an API customer into the local Customer shape used by all UI components. */
export function apiToLocal(c: ApiCustomer): Customer {
  const addresses = c.addresses?.length
    ? c.addresses.map(a => ({
        id: a.id,
        label: a.label,
        street: a.street,
        city: a.city,
        state: a.state,
        postalCode: a.postal_code,
        country: a.country,
        countryId: a.country_id,
        stateId: a.state_id,
        cityId: a.city_id,
        phone: a.phone,
        latitude: a.latitude,
        longitude: a.longitude,
        address: [a.street, a.city, a.state, a.postal_code].filter(Boolean).join(', '),
        isDefault: a.is_default,
      }))
    : c.address
      ? [{ label: 'Default', address: c.address, isDefault: true }]
      : [];

  const prefs = c.notification_preferences || { email: true, sms: true, push: false, whatsapp: false, telegram: false };

  return {
    id: String(c.id),
    name: c.name,
    firstName: c.first_name,
    lastName: c.last_name,
    email: c.email || '',
    phone: c.phone || '',
    emailVerified: !!c.email_verified_at,
    phoneVerified: !!c.phone_verified_at,
    isVerified: c.is_verified,
    registeredBy: c.registered_by,
    avatar: resolveAvatarUrl(c.avatar_url) || undefined,
    type: c.type as Customer['type'],
    status: c.status as Customer['status'],
    totalOrders: c.total_orders,
    activeOrders: 0,
    totalSpent: c.total_spent,
    rating: typeof c.rating === 'number' ? c.rating : 5,
    ratingCount: typeof c.rating_count === 'number' ? c.rating_count : 0,
    joinedDate: new Date(c.created_at),
    // Null when the customer has never ordered — do NOT fall back to
    // created_at, which would make a brand-new customer look like they ordered
    // the moment they registered. The display layer renders "Never".
    lastOrderDate: c.last_order_date ? new Date(c.last_order_date) : null,
    lastContactedDate: null,
    addresses,
    preferences: {
      notifications: prefs,
      deliveryInstructions: c.delivery_instructions || undefined,
    },
    notes: c.notes?.map(n => ({
      id: n.id,
      body: n.body,
      authorName: n.author_name,
      createdAt: new Date(n.created_at),
    })),
    deletedAt: c.deleted_at ? new Date(c.deleted_at) : null,
    feedback: [],
  };
}
