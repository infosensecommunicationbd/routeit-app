import React from 'react';
import { formatMoney } from '../../../../utils/money';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import {
  IconCheck,
  IconClock,
  IconRefund,
  formatDate,
} from '../constants';

interface Refund {
  id: string;
  orderId: string;
  amount: number;
  date: Date;
  status: string;
  reason: string;
  destination: string | null;
  currency?: string;
}

interface RefundsTabProps {
  localRefunds: Array<{
    id: string;
    orderId: string;
    amount: number;
    reason: string;
    status: string;
    destination?: string | null;
    requestedAt: Date;
    currency?: string;
  }>;
}

export const RefundsTab: React.FC<RefundsTabProps> = ({
  localRefunds,
}) => {
  // Aggregate cards sum across rows, so they render in the merchant's own
  // display currency; each row still formats in its own carried currency.
  const { currency } = useMerchantBrand();
  const refunds: Refund[] = localRefunds.map(r => ({
    id: r.id,
    orderId: r.orderId,
    amount: r.amount,
    date: r.requestedAt,
    status: r.status,
    reason: r.reason,
    destination: r.destination ?? null,
    currency: r.currency,
  }));

  const getRefundStatusStyle = (status: string) => {
    if (status === 'completed') return { dot: 'bg-emerald-500', ring: 'ring-emerald-500', line: 'bg-emerald-200', badge: 'text-emerald-700 bg-emerald-50 ring-1 ring-emerald-600/20' };
    if (status === 'rejected') return { dot: 'bg-red-500', ring: 'ring-red-500', line: 'bg-red-200', badge: 'text-red-700 bg-red-50 ring-1 ring-red-600/20' };
    return { dot: 'bg-amber-500', ring: 'ring-amber-500', line: 'bg-amber-200', badge: 'text-amber-700 bg-amber-50 ring-1 ring-amber-600/20' };
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-[13px] font-semibold text-gray-900">Refund history</h3>
        <p className="text-[12px] text-gray-500 mt-0.5">Track the status of refund requests on your orders</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="relative overflow-hidden bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500" />
          <div className="pl-2 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 tracking-wider">Total refunded</p>
              <p className="text-lg font-bold text-gray-900 mt-1">
                {formatMoney(refunds.filter(r => r.status === 'completed').reduce((s, r) => s + r.amount, 0), currency)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center">
              <IconCheck className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
        </div>
        <div className="relative overflow-hidden bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500" />
          <div className="pl-2 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 tracking-wider">Pending refunds</p>
              <p className="text-lg font-bold text-gray-900 mt-1">
                {formatMoney(refunds.filter(r => r.status === 'pending').reduce((s, r) => s + r.amount, 0), currency)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center">
              <IconClock className="w-4 h-4 text-amber-600" />
            </div>
          </div>
        </div>
        <div className="relative overflow-hidden bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#2548AB]" />
          <div className="pl-2 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 tracking-wider">Total requests</p>
              <p className="text-lg font-bold text-gray-900 mt-1">{refunds.length}</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
              <IconRefund className="w-4 h-4 text-[#2548AB]" />
            </div>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h4 className="text-[13px] font-semibold text-gray-900">Refund timeline</h4>
        </div>
        <div className="p-6">
          <div className="relative">
            {refunds.map((refund, index) => {
              const style = getRefundStatusStyle(refund.status);
              const isLast = index === refunds.length - 1;

              return (
                <div key={refund.id} className="relative flex gap-5 pb-8 last:pb-0">
                  {/* Timeline line + dot */}
                  <div className="flex flex-col items-center">
                    <div className={`w-4 h-4 rounded-full ${style.dot} ring-4 ${style.ring}/20 z-10 flex-shrink-0`} />
                    {!isLast && (
                      <div className={`w-0.5 flex-1 mt-1 ${style.line}`} />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 -mt-0.5">
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 hover:border-gray-200 transition-colors">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2.5 mb-1">
                            <p className="text-[12px] font-semibold text-gray-900">Order {refund.orderId}</p>
                            <span className={`inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full ${style.badge}`}>
                              {refund.status.charAt(0).toUpperCase() + refund.status.slice(1)}
                            </span>
                          </div>
                          <p className="text-[12px] text-gray-500">{refund.reason}</p>
                          <p className="text-xs text-gray-400 mt-1.5">{formatDate(refund.date)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[13px] font-bold text-gray-900 tabular-nums">{formatMoney(refund.amount, refund.currency)}</p>
                          {refund.status === 'completed' && (
                            <p className="text-xs text-emerald-600 mt-0.5">{refund.destination ? `Refunded to ${refund.destination}` : 'Refunded'}</p>
                          )}
                          {refund.status === 'pending' && (
                            <p className="text-xs text-amber-600 mt-0.5">Est. 3-5 business days</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
