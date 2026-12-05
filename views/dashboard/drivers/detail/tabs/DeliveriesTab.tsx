import React from 'react';
import { useNavigate } from 'react-router-dom';
import { normalizeOrderNumber } from '../../../../../services/orders';
import { formatMoney } from '../../../../../utils/money';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import type { ApiDriverDelivery } from '../../../../../services/drivers';
import { formatDateTime } from '../formatters';
import StatusBadge from '../../../../../components/common/StatusBadge';

interface DeliveriesTabProps {
  deliveries: ApiDriverDelivery[];
  isLoading: boolean;
  driverName: string;
}

const DeliveriesTab: React.FC<DeliveriesTabProps> = ({ deliveries, isLoading, driverName }) => {
  const navigate = useNavigate();
  const { currency } = useMerchantBrand();
  if (isLoading) return <p className="text-[12px] text-gray-400 italic">Loading deliveries…</p>;
  if (deliveries.length === 0) {
    return (
      <div className="text-center py-12">
        <svg className="w-10 h-10 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1" /></svg>
        <p className="text-[12px] text-gray-500 font-medium">No deliveries yet</p>
        <p className="text-[11px] text-gray-400 mt-0.5">Once {driverName} starts taking orders, history shows up here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {deliveries.map((d) => {
        const when = new Date(d.date);
        return (
          <div
            key={d.id}
            role="button"
            tabIndex={0}
            onClick={() => navigate(`/dashboard/orders/${d.id}`)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/dashboard/orders/${d.id}`); } }}
            className="flex items-center justify-between gap-3 py-3 px-3.5 bg-white rounded-xl border border-gray-100 hover:shadow-sm hover:border-gray-200 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2548AB]/30"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-[12px] font-mono font-semibold text-gray-900 truncate">{normalizeOrderNumber(d.order_number)}</p>
                <StatusBadge status={d.status} size="sm" />
              </div>
              <p className="text-[11px] text-gray-500 truncate mt-0.5">
                {d.customer_name || 'Customer'}
                {d.dropoff_address && (
                  <>
                    <span className="text-gray-300 mx-1.5">·</span>
                    <span>{d.dropoff_address}</span>
                  </>
                )}
              </p>
              <p className="text-[10px] text-gray-400 mt-0.5">{formatDateTime(when)}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[12px] font-bold text-gray-900">{formatMoney(d.total, currency)}</p>
              {/* Only deliveries that actually closed pay out - drop the
               *  "earned" line for in-flight / assigned / failed rows so
               *  the page doesn't imply the driver was paid for work
               *  that hasn't been completed yet. */}
              {d.status === 'delivered' && (
                <p className="text-[10px] text-emerald-600 font-medium mt-0.5">+{formatMoney(d.earnings, currency)} earned</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default DeliveriesTab;
