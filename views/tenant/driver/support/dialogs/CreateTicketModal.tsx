import React, { useCallback, useRef } from 'react';
import { categoryOptions } from '../constants';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { OrderRefCombobox, type OrderRefOption } from '../../../../../components/common/OrderRefCombobox';
import { fetchDriverOrders } from '../../../../../services/driverApp';
import type { DriverTicketCategory } from '../types';

interface CreateTicketModalProps {
  open: boolean;
  onClose: () => void;
  draftSubject: string;
  setDraftSubject: (v: string) => void;
  draftMessage: string;
  setDraftMessage: (v: string) => void;
  draftCategory: DriverTicketCategory;
  setDraftCategory: (v: DriverTicketCategory) => void;
  draftOrderRef: string;
  setDraftOrderRef: (v: string) => void;
  submitting: boolean;
  error?: string | null;
  onSubmit: () => void;
}

export const CreateTicketModal: React.FC<CreateTicketModalProps> = ({
  open,
  onClose,
  draftSubject,
  setDraftSubject,
  draftMessage,
  setDraftMessage,
  draftCategory,
  setDraftCategory,
  draftOrderRef,
  setDraftOrderRef,
  submitting,
  error = null,
  onSubmit,
}) => {
  // The driver orders endpoint has no server-side search, so fetch the
  // driver's own orders once per dialog lifetime and filter client-side.
  const orderCache = useRef<OrderRefOption[] | null>(null);
  const loadOrderOptions = useCallback(async (query: string): Promise<OrderRefOption[]> => {
    if (!orderCache.current) {
      const orders = await fetchDriverOrders('all');
      orderCache.current = orders.map((o) => ({
        id: o.id,
        ref: o.order_number.startsWith('#') ? o.order_number : `#${o.order_number}`,
        customerName: o.customer?.name ?? null,
        status: o.status,
      }));
    }
    const q = query.toLowerCase();
    return q
      ? orderCache.current.filter((o) =>
          o.ref.toLowerCase().includes(q) || (o.customerName ?? '').toLowerCase().includes(q))
      : orderCache.current;
  }, []);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h3 className="text-[14px] font-bold text-gray-900">Request driver support</h3>
            <p className="text-[11px] text-gray-400 mt-0.5">Describe the issue and dispatch will respond</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="space-y-3.5 px-5 py-5">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Subject<RequiredMark /></label>
            <input
              required
              value={draftSubject}
              onChange={(e) => setDraftSubject(e.target.value)}
              placeholder="Brief description of the issue"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Category</label>
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value as DriverTicketCategory)}
                className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
              >
                {categoryOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Order reference <span className="font-normal text-gray-400">(optional)</span></label>
              <OrderRefCombobox
                value={draftOrderRef}
                onChange={setDraftOrderRef}
                loadOptions={loadOrderOptions}
                inputClassName="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Message<RequiredMark /></label>
            <textarea
              required
              rows={5}
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              placeholder="What happened? Include location or delivery details if relevant..."
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all resize-none"
            />
          </div>
        </div>
        {error && (
          <div className="border-t border-red-100 bg-red-50 px-5 py-2.5 text-[12px] text-red-700">{error}</div>
        )}
        <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-5 py-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-[12px] font-medium text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onSubmit}
            disabled={!draftSubject.trim() || !draftMessage.trim() || submitting}
            className={`rounded-lg px-5 py-2 text-[12px] font-semibold transition-all shadow-sm ${
              draftSubject.trim() && draftMessage.trim() && !submitting
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            }`}
          >
            {submitting ? 'Submitting…' : 'Submit ticket'}
          </button>
        </div>
      </div>
    </div>
  );
};
