import React from 'react';
import type { MerchantSummary } from '../../../../services/auth';

interface MerchantOverviewTabProps {
  merchant: MerchantSummary;
  detailError: string;
  detailLoading: boolean;
  onRetryDetail: () => void;
  totalOrders: number | null;
  activeDrivers: number | null;
  monthlyRevenueLabel: string;
  createdLabel: string;
  isActive: boolean;
}

const MerchantOverviewTab: React.FC<MerchantOverviewTabProps> = ({
  merchant,
  detailError,
  detailLoading,
  onRetryDetail,
  totalOrders,
  activeDrivers,
  monthlyRevenueLabel,
  createdLabel,
  isActive,
}) => (
  <div className="space-y-4">
    {detailError && (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium">{detailError}</span>
          <button
            type="button"
            onClick={onRetryDetail}
            className="text-[11px] font-semibold text-rose-700 underline hover:text-rose-900"
          >
            Retry
          </button>
        </div>
      </div>
    )}
    <div className="grid grid-cols-3 gap-2">
      <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-center">
        <p className="text-lg font-bold text-blue-700">
          {detailLoading
            ? '…'
            : totalOrders !== null
              ? totalOrders.toLocaleString()
              : '-'}
        </p>
        <p className="text-[10px] font-medium text-blue-500">Orders (30d)</p>
      </div>
      <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-center">
        <p className="text-lg font-bold text-emerald-700">
          {detailLoading ? '…' : activeDrivers !== null ? activeDrivers : '-'}
        </p>
        <p className="text-[10px] font-medium text-emerald-500">Active drivers</p>
      </div>
      <div className="rounded-lg border border-amber-100 bg-amber-50 p-3 text-center">
        <p className="text-lg font-bold text-amber-700">
          {detailLoading ? '…' : monthlyRevenueLabel}
        </p>
        <p className="text-[10px] font-medium text-amber-500">Monthly revenue</p>
      </div>
    </div>

    <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
      <p className="text-[10px] font-semibold tracking-wider text-gray-400">Account</p>
      <div className="mt-2 grid grid-cols-2 gap-3 text-[11px]">
        <div>
          <p className="text-gray-400">Domain</p>
          <p className="mt-0.5 break-words font-semibold text-gray-900">{merchant.domain}</p>
        </div>
        <div>
          <p className="text-gray-400">Owners</p>
          <p className="mt-0.5 font-semibold text-gray-900">
            {merchant.owners.length || 0}
          </p>
        </div>
        <div>
          <p className="text-gray-400">Signed up</p>
          <p className="mt-0.5 font-semibold text-gray-900">{createdLabel}</p>
        </div>
        <div>
          <p className="text-gray-400">Status</p>
          <p
            className={`mt-0.5 font-semibold ${
              isActive ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {isActive ? 'Active' : 'Suspended'}
          </p>
        </div>
      </div>
    </div>
  </div>
);

export default MerchantOverviewTab;
