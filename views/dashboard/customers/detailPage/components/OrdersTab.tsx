import React from 'react';
import { useNavigate } from 'react-router-dom';
import { normalizeOrderNumber } from '../../../../../services/orders';
import { orderStatusLabel, orderStatusBadge } from '../../../../../services/orderStatus';
import { formatMoney } from '../../../../../utils/money';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import EmptyState from '../../../../../components/common/EmptyState';
import { formatShortDate } from '../../components/CustomerColumns';
import type { OrdersTabProps } from '../types';

const OrdersTab: React.FC<OrdersTabProps> = ({ orders, isLoading, customer, onRateDriver, onRateCustomer }) => {
  const navigate = useNavigate();
  const { currency } = useMerchantBrand();
  if (isLoading) return <p className="text-[12px] text-gray-400 italic">Loading orders…</p>;
  if (orders.length === 0) {
    return (
      <EmptyState
        message="No orders yet"
        hint="When this customer places an order it will show up here."
        icon={<svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1" /></svg>}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Order-summary stats (Total orders / Total spent / Avg order) intentionally
          omitted here — they already live in the hero stat strip at the top of the
          page, so repeating them on this tab was redundant. */}
      <div className="space-y-2">
        {orders.map((order) => {
          const badge = orderStatusBadge(order.status);
          return (
          <div
            key={order.id}
            role="button"
            tabIndex={0}
            onClick={() => navigate(`/dashboard/orders/${order.id}`)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/dashboard/orders/${order.id}`); } }}
            className="bg-white rounded-lg border border-gray-100 p-4 hover:shadow-sm hover:border-gray-200 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2548AB]/30"
          >
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-mono font-semibold text-gray-900">{normalizeOrderNumber(order.order_number)}</span>
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${badge.text} ${badge.bg}`}>{orderStatusLabel(order.status)}</span>
              </div>
              <span className="text-[13px] font-semibold text-gray-900">{formatMoney(order.total, currency)}</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-gray-500">
              <div className="flex items-center gap-3">
                <span>{order.items_count} item{order.items_count !== 1 ? 's' : ''}</span>
                <span className="capitalize">{order.delivery_type}</span>
                {order.driver_name && <span>· {order.driver_name}</span>}
              </div>
              <div className="flex items-center gap-2">
                {/* Merchant rates the driver on behalf of the customer — only for
                    delivered orders that actually have a driver. stopPropagation
                    so it doesn't trigger the row's navigate-to-order click. */}
                {order.status === 'delivered' && order.driver_name && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onRateDriver(order); }}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 transition hover:bg-amber-100"
                    >
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                      Rate driver
                    </button>
                    {/* Merchant rates the customer on behalf of the driver —
                        upsert, so it doubles as an edit. */}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onRateCustomer(order); }}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                      Rate customer
                    </button>
                  </>
                )}
                <span>{formatShortDate(new Date(order.created_at))}</span>
              </div>
            </div>
          </div>
          );
        })}
      </div>
      {customer.total_orders > orders.length && (
        <p className="text-center text-[11px] text-gray-400">
          Showing latest {orders.length} of {customer.total_orders}
        </p>
      )}
    </div>
  );
};

export default OrdersTab;
