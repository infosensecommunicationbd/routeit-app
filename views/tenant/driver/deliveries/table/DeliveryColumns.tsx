import React from 'react';
import type { ColDef, DataTableAction } from '../../../../../components/common/DataTable';
import type { DriverOrder } from '../../../../../services/driverApp';
import ProfileAvatar from '../../../../../components/common/ProfileAvatar';
import CustomerRating from '../../../../../components/common/CustomerRating';
import { openInMaps } from '../pane/helpers';
import { orderStatusBadge } from '../../../../../services/orderStatus';
import { resolvePodPhotoUrl } from '../../../../../services/orders';
import { driverStatusLabel } from '../statusLabels';
import { translate as tr } from '../../../../../services/i18n';
import OrderAge from '../../../../../components/common/OrderAge';
import { formatCentsAsCurrency, formatMoney } from '../../../../../utils/money';
import { getMerchantTimezone, formatInMerchantTz } from '../../../../../utils/date';

export interface DeliveryColumnCallbacks {
  onViewDetails: (order: DriverOrder) => void;
  onReportIssue: (order: DriverOrder) => void;
  onCancel: (order: DriverOrder) => void;
}

const fmtDate = (s: string | null | undefined, tz?: string) => {
  if (!s) return '-';
  return formatInMerchantTz(s, { month: 'short', day: 'numeric', year: 'numeric' }, tz) || '-';
};

const fmtTime = (s: string | null | undefined, tz?: string) => {
  if (!s) return '';
  return formatInMerchantTz(s, { hour: '2-digit', minute: '2-digit' }, tz);
};

export const getDeliveryColumns = (_callbacks: DeliveryColumnCallbacks): ColDef<DriverOrder>[] => {
  const tz = getMerchantTimezone();
  return [
  {
    field: 'order_number',
    headerName: tr('driver.table.order'),
    flex: 1.2,
    sortable: true,
    valueGetter: ({ data }) => data.order_number ?? '',
    comparator: (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }),
    cellRenderer: ({ data }) => (
      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
        <span className="font-semibold text-[13px] text-gray-800 truncate">
          #{data.order_number}
        </span>
        {data.priority === 'urgent' && (
          <span className="text-[10px] font-bold bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded-full shrink-0">
            {tr('driver.priority.urgent')}
          </span>
        )}
        {data.priority === 'high' && (
          <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full shrink-0">
            {tr('driver.priority.high')}
          </span>
        )}
        {data.is_multi_stop && (
          <span className="text-[10px] font-medium bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-full shrink-0">
            {tr('driver.table.stops.multi')}
          </span>
        )}
      </div>
    ),
  },
  {
    field: 'customer',
    headerName: tr('driver.delivery.customer'),
    flex: 2,
    // The text columns shrink to their share of the width instead of growing
    // to fit a full address — otherwise the list view sits behind a horizontal
    // scrollbar on every screen narrower than the widest dropoff string.
    truncate: true,
    valueGetter: ({ data }) => data.customer?.name ?? '',
    cellRenderer: ({ data }) => {
      const name = data.customer?.name ?? '';
      const phone = data.customer?.phone ?? '';
      return (
        <div className="flex items-center gap-2 min-w-0">
          {/* Resolve the relative `/storage/...` path — raw it 404s against
              the SPA origin and every row falls back to initials. */}
          <ProfileAvatar name={name || '?'} avatar={resolvePodPhotoUrl(data.customer?.avatar)} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <p className="text-[13px] font-semibold text-gray-800 truncate leading-tight">
                {name || '-'}
              </p>
              {/* Same reputation chip the merchant Orders table shows in its
                  customer column. Hidden for walk-in / guest orders (null). */}
              {data.customer?.rating != null && (
                <CustomerRating rating={data.customer.rating} className="shrink-0" />
              )}
            </div>
            {phone && (
              <p className="text-[11px] text-gray-400 truncate leading-tight">{phone}</p>
            )}
          </div>
        </div>
      );
    },
  },
  {
    field: 'status',
    headerName: tr('driver.deliveries.status'),
    flex: 1.2,
    sortable: true,
    valueGetter: ({ data }) => data.status,
    comparator: (a: string, b: string) => {
      const rank: Record<string, number> = {
        assigned: 0, picked_up: 1, in_transit: 2, delivered: 3, cancelled: 4,
      };
      return (rank[a] ?? 5) - (rank[b] ?? 5);
    },
    cellRenderer: ({ data }) => {
      const badge = orderStatusBadge(data.status);
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-semibold ${badge.text} ${badge.bg}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${badge.dot}`} />
          {driverStatusLabel(data.status)}
        </span>
      );
    },
  },
  {
    field: 'pickup',
    headerName: tr('driver.delivery.pickup'),
    flex: 2,
    truncate: true,
    // `stops` are the customer dropoffs — the pickup origin is its own field.
    valueGetter: ({ data }) => data.pickup_address ?? '',
    cellRenderer: ({ data }) => {
      const addr = data.pickup_address ?? '-';
      return (
        <span className="text-[13px] text-gray-600 truncate block" title={addr}>
          {addr}
        </span>
      );
    },
  },
  {
    field: 'dropoff',
    headerName: tr('driver.delivery.dropoff'),
    flex: 2,
    truncate: true,
    valueGetter: ({ data }) => {
      const stops = data.stops ?? [];
      return stops[stops.length - 1]?.address ?? data.customer?.address ?? '';
    },
    cellRenderer: ({ data }) => {
      const stops = data.stops ?? [];
      const addr = stops[stops.length - 1]?.address ?? data.customer?.address ?? '-';
      return (
        <span className="text-[13px] text-gray-600 truncate block" title={addr}>
          {addr}
        </span>
      );
    },
  },
  {
    field: 'delivery_fee',
    headerName: tr('driver.table.yourTake'),
    flex: 0.8,
    sortable: true,
    // Show the driver's take (matches the detail panel + Earnings), not the
    // gross delivery fee. Falls back to delivery_fee/total on legacy orders
    // that don't carry a fee_components block.
    valueGetter: ({ data }) =>
      data.fee_components
        ? data.fee_components.driver_take_cents / 100
        : (data.delivery_fee ?? data.total ?? null),
    comparator: (a: number | null, b: number | null) => (a ?? 0) - (b ?? 0),
    cellRenderer: ({ data }) => (
      <span className="text-[13px] font-medium text-gray-800">
        {data.fee_components
          ? formatCentsAsCurrency(data.fee_components.driver_take_cents, data.currency ?? undefined)
          : formatMoney(data.delivery_fee ?? data.total, data.currency ?? undefined)}
      </span>
    ),
  },
  {
    field: 'created_at',
    headerName: tr('driver.table.date'),
    flex: 1.2,
    sortable: true,
    sort: 'desc',
    valueGetter: ({ data }) => data.created_at ?? '',
    comparator: (a: string, b: string) =>
      new Date(a || 0).getTime() - new Date(b || 0).getTime(),
    cellRenderer: ({ data }) => (
      <div>
        <p className="text-[13px] text-gray-800 leading-tight">{fmtDate(data.created_at, tz)}</p>
        <p className="flex items-center gap-1.5 text-[11px] text-gray-400 leading-tight">
          {fmtTime(data.created_at, tz)}
          {/* Elapsed since the order was placed — a timestamp alone makes the
              reader do the subtraction. */}
          <OrderAge createdAt={data.created_at} endedAt={data.delivered_at} status={data.status} icon={false} />
        </p>
      </div>
    ),
  },
  {
    field: 'payment_method',
    headerName: tr('driver.info.payment'),
    flex: 1,
    hide: true,
    valueGetter: ({ data }) => data.payment_method ?? '',
    cellRenderer: ({ data }) => {
      const pm = data.payment_method;
      if (!pm) return <span className="text-gray-400 text-[12px]">-</span>;
      return (
        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-600 capitalize">
          {pm.replace(/_/g, ' ')}
        </span>
      );
    },
  },
  {
    field: 'delivery_type',
    headerName: tr('driver.table.type'),
    flex: 1,
    hide: true,
    valueGetter: ({ data }) => data.delivery_type ?? '',
    cellRenderer: ({ data }) => {
      const t = data.delivery_type;
      if (!t) return <span className="text-gray-400 text-[12px]">-</span>;
      return (
        <span className="text-[12px] text-gray-600 capitalize">{t.replace(/_/g, ' ')}</span>
      );
    },
  },
  {
    field: 'notes',
    headerName: tr('driver.delivery.notes'),
    flex: 1.5,
    truncate: true,
    hide: true,
    valueGetter: ({ data }) => data.notes ?? '',
    cellRenderer: ({ data }) =>
      data.notes ? (
        <span className="text-[12px] text-gray-600 truncate block" title={data.notes}>
          {data.notes}
        </span>
      ) : (
        <span className="text-[12px] text-gray-400 italic">{tr('driver.table.noNotes')}</span>
      ),
  },
  ];
};

export const getDeliveryActions = (callbacks: DeliveryColumnCallbacks): DataTableAction<DriverOrder>[] => [
  {
    label: tr('driver.table.viewDetails'),
    icon: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    onClick: callbacks.onViewDetails,
  },
  {
    label: tr('driver.action.navigate'),
    icon: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
      </svg>
    ),
    onClick: (order) => {
      const stop = order.stops?.[0];
      const lat = stop?.latitude ?? order.pickup_latitude;
      const lng = stop?.longitude ?? order.pickup_longitude;
      if (lat != null && lng != null) openInMaps(lat, lng, stop?.address);
    },
    hidden: (order) => {
      const stop = order.stops?.[0];
      return (stop?.latitude ?? order.pickup_latitude) == null
        || (stop?.longitude ?? order.pickup_longitude) == null;
    },
  },
  {
    label: tr('driver.home.reportIssue'),
    icon: (
      // Same chat-bubble support glyph as the detail panel + order-detail headers.
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5m-9 6l3.11-3.11a2 2 0 011.414-.586H19a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h.586a2 2 0 011.414.586L10 20z" />
      </svg>
    ),
    onClick: callbacks.onReportIssue,
  },
  {
    label: tr('common.cancel'),
    icon: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
    ),
    variant: 'danger',
    onClick: callbacks.onCancel,
    hidden: (order) => order.status === 'delivered' || order.status === 'cancelled',
  },
];
