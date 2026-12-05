import React, { useCallback, useRef } from 'react';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { OrderRefCombobox, type OrderRefOption } from '../../../../../components/common/OrderRefCombobox';
import { fetchMyCustomerOrders } from '../../../../../services/orders';
import { CUSTOMER_TICKET_CATEGORY_OPTIONS, EMPTY_TICKET_DRAFT } from '../constants';
import type { SupportTicketCategory } from '../../../../../data/mockDashboardData';

type TicketDraft = typeof EMPTY_TICKET_DRAFT;

interface CreateTicketDialogProps {
  open: boolean;
  ticketDraft: TicketDraft;
  setTicketDraft: React.Dispatch<React.SetStateAction<TicketDraft>>;
  submitting: boolean;
  /** Surfaced inside the modal so it isn't hidden behind the backdrop. */
  error?: string | null;
  onClose: () => void;
  onSubmit: () => void;
}

export const CreateTicketDialog: React.FC<CreateTicketDialogProps> = ({
  open,
  ticketDraft,
  setTicketDraft,
  submitting,
  error,
  onClose,
  onSubmit,
}) => {
  // The customer orders endpoint has no server-side search, so fetch the
  // list once per dialog lifetime and filter client-side as the user types.
  const orderCache = useRef<OrderRefOption[] | null>(null);
  const loadOrderOptions = useCallback(async (query: string): Promise<OrderRefOption[]> => {
    if (!orderCache.current) {
      const { orders } = await fetchMyCustomerOrders({ per_page: 100 });
      orderCache.current = orders.map((o) => ({
        id: o.id,
        ref: o.order_number.startsWith('#') ? o.order_number : `#${o.order_number}`,
        status: o.status,
      }));
    }
    const q = query.toLowerCase();
    return q
      ? orderCache.current.filter((o) => o.ref.toLowerCase().includes(q))
      : orderCache.current;
  }, []);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h3 className="text-[14px] font-bold text-gray-900">Add support ticket</h3>
            <p className="text-[11px] text-gray-400 mt-0.5">Describe your issue and we'll get back to you</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="space-y-3.5 px-5 py-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] font-medium text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Subject<RequiredMark /></label>
            <input
              required
              value={ticketDraft.subject}
              onChange={(e) => setTicketDraft((prev) => ({ ...prev, subject: e.target.value }))}
              placeholder="Brief description of the issue"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Category</label>
              <select
                value={ticketDraft.category}
                onChange={(e) => setTicketDraft((prev) => ({ ...prev, category: e.target.value as SupportTicketCategory }))}
                className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all"
              >
                {CUSTOMER_TICKET_CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Order reference <span className="font-normal text-gray-400">(optional)</span></label>
              <OrderRefCombobox
                value={ticketDraft.orderRef}
                onChange={(orderRef) => setTicketDraft((prev) => ({ ...prev, orderRef }))}
                loadOptions={loadOrderOptions}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Message<RequiredMark /></label>
            <textarea
              required
              rows={5}
              value={ticketDraft.message}
              onChange={(e) => setTicketDraft((prev) => ({ ...prev, message: e.target.value }))}
              placeholder="Describe the issue, expected behavior, and impact…"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all resize-none"
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-5 py-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-[12px] font-medium text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onSubmit}
            disabled={!ticketDraft.subject.trim() || !ticketDraft.message.trim() || submitting}
            className={`rounded-lg px-5 py-2 text-[12px] font-semibold transition-all shadow-sm ${
              ticketDraft.subject.trim() && ticketDraft.message.trim() && !submitting
                ? 'bg-[#2548AB] text-white hover:bg-[#1e3d8f]'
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
