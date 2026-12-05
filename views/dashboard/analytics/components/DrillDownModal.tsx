import React from 'react';
import { formatCurrency } from '../helpers';
import type { DrillDown } from '../types';

interface DrillDownModalProps {
  drillDown: DrillDown;
  setDrillDown: (d: DrillDown) => void;
}

export const DrillDownModal: React.FC<DrillDownModalProps> = ({ drillDown, setDrillDown }) => {
  if (!drillDown) return null;
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setDrillDown(null)}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              {drillDown.type === 'orders' ? 'Order details' : 'Revenue details'} - {drillDown.label}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {drillDown.type === 'orders'
                ? `${drillDown.dayData.orders.toLocaleString()} orders`
                : formatCurrency(drillDown.dayData.amount)
              }
            </p>
          </div>
          <button onClick={() => setDrillDown(null)} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Body — honest summary, no fabricated per-order list */}
        <div className="flex-1 overflow-y-auto px-5 py-6">
          {drillDown.type === 'orders' ? (
            <div className="space-y-3">
              {/* No per-day "late" split exists in the order schema — only the
                  two per-day figures we can honestly source are shown. */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-emerald-50 rounded-lg p-3 text-center">
                  <p className="text-xs font-semibold text-emerald-600">Completed</p>
                  <p className="text-xl font-bold text-emerald-700 tabular-nums">{(drillDown.dayData.deliveredDeliveries ?? Math.max(drillDown.dayData.orders - drillDown.dayData.failedDeliveries, 0)).toLocaleString()}</p>
                </div>
                <div className="bg-red-50 rounded-lg p-3 text-center">
                  <p className="text-xs font-semibold text-red-600">Failed</p>
                  <p className="text-xl font-bold text-red-700 tabular-nums">{(drillDown.dayData.failedDeliveries ?? 0).toLocaleString()}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500 text-center pt-2">Open the orders tab for the per-order list and statuses.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-emerald-50 rounded-lg p-4 text-center">
                {/* For multi-day buckets dayData.amount is the per-day AVERAGE, so label
                    it as such over the bucket span rather than claiming a single day. */}
                <p className="text-xs font-semibold text-emerald-600 tracking-wider">
                  {drillDown.dayData.endDate && drillDown.dayData.endDate !== drillDown.dayData.date
                    ? `Average daily revenue, ${drillDown.dayData.date.slice(5)} – ${drillDown.dayData.endDate.slice(5)}`
                    : `Revenue on ${drillDown.label}`}
                </p>
                <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">{formatCurrency(drillDown.dayData.amount)}</p>
              </div>
              <p className="text-xs text-gray-500 text-center">Open the payments tab for the per-order revenue breakdown.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/50 flex items-center justify-end">
          <button onClick={() => setDrillDown(null)} className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
