import React from 'react';
import type { Invoice } from '../../../../data/mockDashboardData';
import { formatMoney } from '../../../../utils/money';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import { SessionPlanCard } from '../../../../components/common/SessionPlanCard';
import {
  IconDollar,
  IconChevronRight,
  IconReceipt,
  formatDate,
  getStatusColor,
  getStatusDot,
  getStatusLabel,
} from '../constants';

interface OverviewTabProps {
  invoices: Invoice[];
  totalPaid: number;
  setActiveTab: (tab: 'overview' | 'invoices' | 'methods' | 'refunds') => void;
  setSelectedInvoice: (invoice: Invoice) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  invoices,
  totalPaid,
  setActiveTab,
  setSelectedInvoice,
}) => {
  const { currency } = useMerchantBrand();

  return (
    <div className="space-y-8">
      {/* Cost Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Total invoiced */}
        <div className="relative overflow-hidden rounded-xl bg-white border border-gray-200 shadow-sm">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500" />
          <div className="p-5 pl-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <IconDollar className="w-5 h-5 text-emerald-600" />
                </div>
                <span className="text-[12px] font-medium text-gray-500">Total invoiced</span>
              </div>
            </div>
            <p className="text-xl font-bold text-gray-900 tracking-tight">{formatMoney(totalPaid, currency)}</p>
            <p className="text-[11px] text-gray-500 mt-1">Across all invoices</p>
          </div>
        </div>

        {/* Invoice count */}
        <div className="relative overflow-hidden rounded-xl bg-white border border-gray-200 shadow-sm">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#2548AB]" />
          <div className="p-5 pl-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                  <IconReceipt className="w-5 h-5 text-[#2548AB]" />
                </div>
                <span className="text-[12px] font-medium text-gray-500">Invoices</span>
              </div>
            </div>
            <p className="text-xl font-bold text-gray-900 tracking-tight tabular-nums">{invoices.length}</p>
            <p className="text-[11px] text-gray-500 mt-1">Total issued</p>
          </div>
        </div>
      </div>

      {/* The merchant's plan, from the session. Full detail, usage and
          plan changes live on Settings → Plan & billing. */}
      <SessionPlanCard />

      {/* Recent invoices */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-[13px] font-semibold text-gray-900">Recent invoices</h3>
          <button
            onClick={() => setActiveTab('invoices')}
            className="flex items-center gap-1 text-[12px] text-[#2548AB] hover:text-[#1a3278] font-medium transition-colors"
          >
            View all
            <IconChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="divide-y divide-gray-50">
          {invoices.length === 0 && (
            <div className="px-6 py-8 text-center text-[12px] text-gray-500">No invoices yet</div>
          )}
          {invoices.slice(0, 5).map((inv) => (
            <div
              key={inv.id}
              className="flex items-center justify-between px-6 py-3.5 hover:bg-gray-50/50 transition-colors cursor-pointer"
              onClick={() => setSelectedInvoice(inv)}
            >
              <div className="flex items-center gap-4">
                <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center">
                  <IconReceipt className="w-4 h-4 text-gray-500" />
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-gray-900">{inv.invoiceNumber}</p>
                  <p className="text-[11px] text-gray-500">{formatDate(inv.date)}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-[12px] font-semibold text-gray-900 tabular-nums">{formatMoney(inv.amount, inv.currency)}</span>
                <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${getStatusColor(inv.status)}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${getStatusDot(inv.status)}`} />
                  {getStatusLabel(inv.status)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};
