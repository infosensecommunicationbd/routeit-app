import React, { useEffect, useMemo, useState } from 'react';
import type { Delivery } from '../../../../data/mockDashboardData';
import { fetchDrivers, isAssignableDriver, resolveDriverAvatarUrl, type ApiDriver } from '../../../../services/drivers';
import { updateOrderStatus as apiUpdateOrderStatus } from '../../../../services/orders';
import { resolveDeliveryOrderId } from '../main/helpers';
import { ReassignDriverModal, type ReassignDriverCandidate } from '../../../../components/common/ReassignDriverModal';
import { isDriverOnline } from '../../../../services/driverStatus';

interface AssignDriverModalProps {
  target: Delivery;
  onAssign: (delivery: Delivery) => void;
  onClose: () => void;
}

const VEHICLE_LABELS: Record<string, string> = {
  bicycle: 'Bicycle', bike: 'Motorbike', car: 'Car', van: 'Van', truck: 'Truck',
};

const apiDriverToCandidate = (d: ApiDriver): ReassignDriverCandidate => {
  const typed = d.vehicle?.type ? (VEHICLE_LABELS[d.vehicle.type] ?? d.vehicle.type.charAt(0).toUpperCase() + d.vehicle.type.slice(1)) : '';
  const vehicle = d.vehicle?.model
    ? `${d.vehicle.model}${typed ? ` (${typed})` : ''}`
    : typed || '-';
  const status: ReassignDriverCandidate['status'] =
    isDriverOnline(d.status) ? 'online'
    : d.status === 'idle' ? 'idle'
    : d.status === 'busy' ? 'busy'
    : 'offline';
  return {
    id: String(d.id),
    name: d.name,
    vehicle,
    status,
    rating: Number(d.rating ?? 0),
    onTimeRate: typeof d.on_time_rate === 'number' ? d.on_time_rate : null,
    activeOrders: d.active_orders ?? 0,
    openTickets: d.unresolved_tickets ?? 0,
    lastActiveAt: d.last_active_date ?? null,
    avatar: resolveDriverAvatarUrl(d.avatar_url),
  };
};

const AssignDriverModal: React.FC<AssignDriverModalProps> = ({ target, onAssign, onClose }) => {
  const [drivers, setDrivers] = useState<ReassignDriverCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const orderApiId = useMemo(() => resolveDeliveryOrderId(target), [target]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // assignable: a blocked, unverified, or archived driver must never be
        // assignable to an order (isAssignableDriver documents why).
        const { drivers: apiDrivers } = await fetchDrivers({ per_page: 100, assignable: true });
        if (cancelled) return;
        setDrivers(apiDrivers.filter(isAssignableDriver).map(apiDriverToCandidate));
      } catch (err) {
        if (cancelled) return;
        setSubmitError(err instanceof Error ? err.message : 'Failed to load drivers.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const currentDriverId = target.driver?.id ?? null;

  const handleAssign = async (driver: ReassignDriverCandidate) => {
    setSubmitError(null);
    if (orderApiId == null) {
      setSubmitError('Unable to resolve order ID for this delivery.');
      throw new Error('missing order id');
    }
    // Reassigning a driver must NOT regress the order's lifecycle. An order
    // already picked_up / in_transit keeps that status — we only swap the
    // courier. Only a still-pending order advances to 'assigned' on its first
    // assignment. (The backend applies driver_id for any non-terminal status.)
    const nextStatus: Delivery['status'] = target.status === 'pending' ? 'assigned' : target.status;
    try {
      await apiUpdateOrderStatus(orderApiId, {
        status: nextStatus,
        driver_id: Number(driver.id),
        driver_name: driver.name,
      });
      const updated: Delivery = {
        ...target,
        driver: {
          id: driver.id,
          name: driver.name,
          phone: target.driver?.phone ?? '',
          vehicle: driver.vehicle,
          photo: driver.avatar ?? '',
        },
        status: nextStatus,
      };
      onAssign(updated);
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not assign driver.';
      setSubmitError(message);
      throw err;
    }
  };

  return (
    <ReassignDriverModal
      orderLabel={target.orderId}
      currentDriverId={currentDriverId}
      drivers={drivers}
      isLoading={loading}
      onAssign={handleAssign}
      onClose={onClose}
      errorMessage={submitError}
    />
  );
};

export default AssignDriverModal;
