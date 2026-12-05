import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Order } from '../../../../services/orders';
import { formatMoney } from '../../../../utils/money';
import { formatRelativeTime } from '../../../../utils/relativeTime';
import { orderStatusBadge, orderStatusLabel } from '../../../../services/orderStatus';

export const RecentActivity: React.FC<{
  orders: Order[];
  isLoading: boolean;
  /** Merchant's ISO 4217 currency — every amount renders in it. */
  currency: string;
  /** True total order count (from pagination), so the header reflects the
   *  full volume rather than the 5-row page shown below. */
  total: number;
}> = ({ orders, isLoading, currency, total }) => {
  const navigate = useNavigate();

  const recentOrders = orders.slice(0, 5);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-[#2548AB]/[0.03]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-violet-50 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
          </div>
          <div>
            <h2 className="text-[14px] font-bold text-gray-900">Recent orders</h2>
            <p className="text-[11px] text-gray-400 font-normal mt-0.5">{total} {total === 1 ? 'order' : 'orders'}</p>
          </div>
        </div>
        <Link
          to="/dashboard/orders"
          className="text-xs font-medium text-[#2548AB] hover:text-[#1a3278] flex items-center gap-1 transition-colors"
        >
          View all <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </Link>
      </div>

      {/* Content */}
      <div className="flex-1 divide-y divide-gray-200">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="px-5 py-3 flex items-center gap-3">
              <div className="flex-1"><div className="h-4 bg-gray-100 rounded animate-pulse w-3/4 mb-1.5" /><div className="h-3 bg-gray-100 rounded animate-pulse w-1/2" /></div>
              <div className="h-4 bg-gray-100 rounded animate-pulse w-16" />
            </div>
          ))
        ) : recentOrders.length > 0 ? (
          recentOrders.map((order) => {
            const badge = orderStatusBadge(order.status);
            return (
            <div
              key={order.id}
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/dashboard/orders/${order.id}`)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/dashboard/orders/${order.id}`); } }}
              className="px-5 py-3 flex items-center gap-3 hover:bg-gray-50/50 transition-colors cursor-pointer"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-[13px] font-normal text-gray-900">{order.order_number}</p>
                  <span className={`text-[10px] font-normal tracking-wide px-1.5 py-0.5 rounded border ${badge.text} ${badge.bg}`}>{orderStatusLabel(order.status)}</span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <p className="text-xs text-gray-500 font-normal truncate">{order.customer.name}</p>
                  <span className="text-gray-200">|</span>
                  <p className="text-xs text-gray-400 font-normal flex-shrink-0">{formatRelativeTime(order.created_at)}</p>
                </div>
              </div>
              <span className="text-sm font-normal text-gray-900 tabular-nums flex-shrink-0">{formatMoney(order.total, currency)}</span>
            </div>
            );
          })
        ) : (
          <div className="px-5 py-6 text-center"><p className="text-xs text-gray-500">No orders yet</p></div>
        )}
      </div>
    </div>
  );
};
