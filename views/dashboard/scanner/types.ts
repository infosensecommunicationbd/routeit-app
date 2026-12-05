import type { Delivery } from '../../../data/mockDashboardData';
import { ORDER_STATUS_LABELS } from '../../../services/orderStatus';

export const STATUS_LABELS: Record<Delivery['status'], string> = {
  // One wording for a status everywhere (services/orderStatus.ts).
  pending: ORDER_STATUS_LABELS.pending,
  assigned: ORDER_STATUS_LABELS.assigned,
  picked_up: ORDER_STATUS_LABELS.picked_up,
  in_transit: ORDER_STATUS_LABELS.in_transit,
  delivered: ORDER_STATUS_LABELS.delivered,
  failed: ORDER_STATUS_LABELS.failed,
  cancelled: ORDER_STATUS_LABELS.cancelled,
};

export const STATUS_COLORS: Record<Delivery['status'], { text: string; bg: string; border: string; dot: string }> = {
  pending: { text: 'text-gray-700', bg: 'bg-gray-100', border: 'border-gray-200', dot: 'bg-gray-400' },
  assigned: { text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', dot: 'bg-amber-500' },
  picked_up: { text: 'text-violet-700', bg: 'bg-violet-50', border: 'border-violet-200', dot: 'bg-violet-500' },
  in_transit: { text: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200', dot: 'bg-blue-500' },
  delivered: { text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  failed: { text: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200', dot: 'bg-rose-500' },
  cancelled: { text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', dot: 'bg-red-500' },
};

