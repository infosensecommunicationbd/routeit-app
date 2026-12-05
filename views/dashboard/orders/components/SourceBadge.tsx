import React from 'react';
import type { OrderSource, DummyOrder } from '../types';
import { SOURCE_CONFIG } from '../constants';

// Never crash on unexpected input — toggling the Source column would
// previously white-screen the page if a row arrived with a non-string
// or unknown source value. Coerce, lookup, and fall back to a neutral
// pill so the table keeps rendering.
const FALLBACK_SOURCE_STYLE = { label: '-', icon: 'M12 4v16m8-8H4', cls: 'bg-gray-50 text-gray-500' };

export const SourceBadge: React.FC<{ source: OrderSource | string | null | undefined }> = ({ source }) => {
  const key = typeof source === 'string' ? source : '';
  const c = SOURCE_CONFIG[key as OrderSource] ?? FALLBACK_SOURCE_STYLE;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${c.cls}`}>
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={c.icon} /></svg>
      {c.label}
    </span>
  );
};

export const CustomerIntelligence: React.FC<{ order: DummyOrder }> = ({ order }) => {
  // Null = unknown (walk-in / guest order with no linked customer record) —
  // render nothing rather than guess "New customer" like the old hardcoded
  // client-side count did.
  if (order.customerOrderCount == null) return null;
  const isRepeat = order.customerOrderCount > 1;
  return (
    <div className="flex items-center gap-2 mt-2">
      {isRepeat ? (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-700 rounded-full border border-amber-200">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          Repeat customer ({order.customerOrderCount} orders)
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-gray-50 text-gray-500 rounded-full border border-gray-200">
          New customer
        </span>
      )}
    </div>
  );
};
