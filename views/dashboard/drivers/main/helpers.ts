import { type Driver } from '../../../../data/mockDashboardData';
import {
  resolveDriverAvatarUrl,
  coerceDocumentStatuses,
  type ApiDriver,
} from '../../../../services/drivers';

export const DRIVER_CARD_VIEW_STORAGE_KEY = 'routeit-driver-card-view';
/**
 * localStorage key for persisting the Drivers filter selection across
 * navigation. Versioned (`_v1`) so a future schema change can break old
 * saved state by bumping to `_v2` instead of poisoning hydration.
 */
export const DRIVER_FILTERS_STORAGE_KEY = 'routeit_drivers_filters_v1';

export type DriverInactivityValue = '1week' | '1month' | '3month' | '6month';
export type DriverTicketValue = 'has_tickets' | 'no_tickets';

export interface DriverFiltersSnapshot {
  selectedStatus: Driver['status'][];
  ratingFilter: ('4.5+' | '4+' | 'below4')[];
  activeOrdersFilter: ('has_orders' | 'no_orders')[];
  ticketFilter: DriverTicketValue[];
  inactiveFilter: DriverInactivityValue[];
  dateFrom: string;
  dateTo: string;
}

export const DRIVER_FILTERS_DEFAULT: DriverFiltersSnapshot = {
  selectedStatus: [],
  ratingFilter: [],
  activeOrdersFilter: [],
  ticketFilter: [],
  inactiveFilter: [],
  dateFrom: '',
  dateTo: '',
};

export const readSavedDriverFilters = (): DriverFiltersSnapshot => {
  if (typeof window === 'undefined') return DRIVER_FILTERS_DEFAULT;
  try {
    const raw = window.localStorage.getItem(DRIVER_FILTERS_STORAGE_KEY);
    if (!raw) return DRIVER_FILTERS_DEFAULT;
    const parsed = JSON.parse(raw) as Partial<DriverFiltersSnapshot> | null;
    if (!parsed || typeof parsed !== 'object') return DRIVER_FILTERS_DEFAULT;
    const validStatuses: Driver['status'][] = ['online', 'busy', 'idle', 'offline'];
    const validRatings: ('4.5+' | '4+' | 'below4')[] = ['4.5+', '4+', 'below4'];
    const validOrders: ('has_orders' | 'no_orders')[] = ['has_orders', 'no_orders'];
    const validTickets: DriverTicketValue[] = ['has_tickets', 'no_tickets'];
    const validInactive: DriverInactivityValue[] = ['1week', '1month', '3month', '6month'];
    const filterArr = <T extends string>(input: unknown, allowed: readonly T[]): T[] =>
      Array.isArray(input) ? input.filter((v): v is T => typeof v === 'string' && (allowed as readonly string[]).includes(v)) : [];
    return {
      selectedStatus: filterArr(parsed.selectedStatus, validStatuses),
      ratingFilter: filterArr(parsed.ratingFilter, validRatings),
      activeOrdersFilter: filterArr(parsed.activeOrdersFilter, validOrders),
      ticketFilter: filterArr(parsed.ticketFilter, validTickets),
      inactiveFilter: filterArr(parsed.inactiveFilter, validInactive),
      dateFrom: typeof parsed.dateFrom === 'string' ? parsed.dateFrom : '',
      dateTo: typeof parsed.dateTo === 'string' ? parsed.dateTo : '',
    };
  } catch {
    return DRIVER_FILTERS_DEFAULT;
  }
};

export const DRIVER_CARD_CUSTOMIZE_FIELDS = [
  { key: 'driver', label: 'Driver' },
  { key: 'status', label: 'Status' },
  { key: 'vehicle', label: 'Vehicle' },
  { key: 'rating', label: 'Rating' },
  { key: 'on_time', label: 'On-time' },
  { key: 'accept', label: 'Accept' },
  { key: 'deliveries', label: 'Deliveries' },
  { key: 'today_earnings', label: 'Earned today' },
  { key: 'docs', label: 'Docs' },
] as const;

/** Convert an API driver into the local Driver shape used by all UI components. */
export function apiToLocal(d: ApiDriver): Driver {
  const docs = coerceDocumentStatuses(d.documents);
  return {
    id: String(d.id),
    name: d.name,
    firstName: d.first_name ?? undefined,
    lastName: d.last_name ?? undefined,
    email: d.email || '',
    phone: d.phone || '',
    avatar: resolveDriverAvatarUrl(d.avatar_url) || undefined,
    status: d.status,
    locationId: d.location_id ?? null,
    locationName: d.location_name ?? null,
    vehicle: {
      type: d.vehicle.type,
      model: d.vehicle.model || '',
      plate: d.vehicle.plate || '',
    },
    rating: Number(d.rating) || 0,
    completedDeliveries: d.completed_deliveries,
    acceptanceRate: d.acceptance_rate,
    onTimeRate: d.on_time_rate,
    earnings: {
      today: Number(d.earnings.today) || 0,
      week: Number(d.earnings.week) || 0,
      month: Number(d.earnings.month) || 0,
    },
    joinedDate: new Date(d.joined_date),
    documents: docs,
    zones: Array.isArray(d.zones) ? d.zones : [],
    avgWorkingHours: d.avg_working_hours,
    activeOrders: d.active_orders,
    unresolvedTickets: d.unresolved_tickets,
    lastActiveDate: d.last_active_date ? new Date(d.last_active_date) : new Date(d.joined_date),
    homeAddress: d.home_address ?? d.default_address ?? null,
    homeLatitude: d.home_latitude ?? d.default_latitude ?? null,
    homeLongitude: d.home_longitude ?? d.default_longitude ?? null,
    isBlocked: !!d.is_suspended,
    isVerified: !!d.is_verified,
  };
}
