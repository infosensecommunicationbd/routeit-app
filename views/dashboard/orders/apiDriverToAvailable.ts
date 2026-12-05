import { resolveDriverAvatarUrl, type ApiDriver } from '../../../services/drivers';
import type { AvailableDriver } from './types';

/**
 * Convert a backend driver row into the shape the Orders UI needs for the
 * driver column, the assign-driver dropdown, and the reassign modal.
 * Shared between OrdersView and OrderDetailPage so both surfaces render
 * driver context identically.
 */
export function apiDriverToAvailable(d: ApiDriver): AvailableDriver {
  const typeLabelMap: Record<string, string> = { bicycle: 'Bicycle', bike: 'Motorbike', car: 'Car', van: 'Van', truck: 'Truck' };
  const formatVehicleType = (t?: string | null) => (t ? typeLabelMap[t] ?? (t.charAt(0).toUpperCase() + t.slice(1)) : '');
  const vehicleLabel = d.vehicle?.model
    ? `${d.vehicle.model}${d.vehicle.type ? ` (${formatVehicleType(d.vehicle.type)})` : ''}`
    : (d.vehicle?.type ? formatVehicleType(d.vehicle.type) : '-');
  const statusMap: Record<ApiDriver['status'], AvailableDriver['status']> = {
    online: 'online',
    available: 'available',
    busy: 'busy',
    idle: 'idle',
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
    defaultAddress: d.default_address ?? null,
    defaultLat: typeof d.default_latitude === 'number' ? d.default_latitude : null,
    defaultLng: typeof d.default_longitude === 'number' ? d.default_longitude : null,
    openTickets: d.unresolved_tickets ?? 0,
    lastActiveAt: d.last_active_date ?? null,
  };
}
