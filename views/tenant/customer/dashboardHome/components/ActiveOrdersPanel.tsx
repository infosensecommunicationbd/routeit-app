import React from 'react';
import { Link } from 'react-router-dom';
import type { CustomerOrder } from '../../orderData';
import { STATUS_BADGES, STATUS_BORDER, STATUS_LABELS } from '../constants';
import { formatMoney } from '../../../../../utils/money';

interface ActiveOrdersPanelProps {
  activeOrders: CustomerOrder[];
  /** Merchant's ISO 4217 currency — every amount renders in it (same source
   *  the merchant surfaces + create-order wizard use). */
  currency: string;
  /** True while the customer's orders are still loading, so the panel shows a
   *  skeleton instead of a false "no active orders" empty state. */
  loading?: boolean;
}

export const ActiveOrdersPanel: React.FC<ActiveOrdersPanelProps> = ({ activeOrders, currency, loading = false }) => {
  return (
    <div className="rounded-xl border border-gray-100 bg-white shadow-sm lg:col-span-3 flex flex-col">
      <div className="flex items-center justify-between border-b border-gray-100 bg-[#2548AB]/[0.03] px-5 py-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Active orders</h3>
          <p className="mt-0.5 text-xs text-gray-500">Track your deliveries in progress</p>
        </div>
        <Link
          to="/customer/dashboard/orders?filter=active"
          className="dashboard-accent-link flex items-center gap-1 text-xs font-semibold transition-colors"
        >
          All orders
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </Link>
      </div>
      <div className="flex-1 divide-y divide-gray-100">
        {loading ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <div className="h-3.5 w-1/3 animate-pulse rounded bg-gray-100" />
                <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-gray-100" />
              </div>
              <div className="h-4 w-10 animate-pulse rounded bg-gray-100" />
            </div>
          ))
        ) : activeOrders.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 text-gray-400">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
            </div>
            <p className="mt-3 text-[13px] font-medium text-gray-700">No active orders right now</p>
            <p className="mt-1 text-[12px] text-gray-500">Ready to send something?</p>
            <Link
              to="/customer/dashboard/orders?action=create"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1e3d8f]"
            >
              Add order
            </Link>
          </div>
        ) : (
          activeOrders.slice(0, 4).map((order) => {
            const cfg = STATUS_BADGES[order.status];
            return (
              <Link
                key={order.id}
                to={`/customer/dashboard/orders/${encodeURIComponent(order.orderNumber)}?track=1`}
                className={`flex items-center gap-3 border-l-[3px] px-5 py-3 transition-colors hover:bg-gray-50/60 ${STATUS_BORDER[order.status]}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[13px] font-semibold text-gray-900">{order.orderNumber}</p>
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-[2px] text-[10px] font-semibold ${cfg.text} ${cfg.bg}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                      {STATUS_LABELS[order.status]}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500 truncate">
                    {order.items} {order.items === 1 ? 'item' : 'items'} · {order.address}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-400">
                    {order.driver ? `Driver: ${order.driver}` : 'Driver: assigning…'} · {formatMoney(order.total, currency)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">ETA</p>
                  <p className="text-sm font-bold text-gray-900">{order.eta || '-'}</p>
                </div>
                <svg className="h-4 w-4 shrink-0 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
};
