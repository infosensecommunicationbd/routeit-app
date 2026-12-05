import React from 'react';

interface OrdersErrorBannersProps {
  ordersError: string | null;
  ordersLoading?: boolean;
  onRetryOrders?: () => void;
  driversError: string | null;
  driversLoading: boolean;
  onRetryDrivers: () => void;
}

export const OrdersErrorBanners: React.FC<OrdersErrorBannersProps> = ({
  ordersError,
  ordersLoading = false,
  onRetryOrders,
  driversError,
  driversLoading,
  onRetryDrivers,
}) => (
  <>
    {ordersError && (
      <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-700">
        <svg className="mt-px h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        <span className="flex-1">{ordersError}</span>
        {onRetryOrders && (
          <button
            type="button"
            onClick={onRetryOrders}
            disabled={ordersLoading}
            className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:border-red-400 hover:bg-red-50 disabled:opacity-60"
          >
            {ordersLoading ? 'Retrying…' : 'Try again'}
          </button>
        )}
      </div>
    )}
    {driversError && (
      <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-800">
        <svg className="mt-px h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M5 19h14a2 2 0 001.85-2.74L13.65 4.26a2 2 0 00-3.3 0L3.15 16.26A2 2 0 005 19z" /></svg>
        <span className="flex-1">Driver list unavailable: {driversError}. Driver assignment is disabled until this is resolved.</span>
        <button
          type="button"
          onClick={onRetryDrivers}
          disabled={driversLoading}
          className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:border-amber-400 hover:bg-amber-50 disabled:opacity-60"
        >
          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          {driversLoading ? 'Retrying…' : 'Retry'}
        </button>
      </div>
    )}
  </>
);
