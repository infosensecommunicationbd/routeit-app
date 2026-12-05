import React, { useCallback, useEffect, useState } from 'react';
import {
  SupportTicketCategory,
  SupportTicketPriority,
} from '../../../../data/mockDashboardData';
import { categoryOptions, priorityOptions, TICKET_FOR_OPTIONS } from '../constants';
import RequiredMark from '../../../../components/common/RequiredMark';
import ModalOverlay from '../../../../components/common/ModalOverlay';
import { OrderRefCombobox, type OrderRefOption } from '../../../../components/common/OrderRefCombobox';
import { fetchOrders } from '../../../../services/orders';
import { SupportAttachButton, SupportAttachmentChips } from '../../../../components/common/SupportAttachmentPicker';
import SearchSelect, { type SearchSelectOption } from '../../../../components/common/SearchSelect';
import { fetchCustomers } from '../../../../services/customers';
import { fetchDrivers } from '../../../../services/drivers';

interface CreateTicketModalProps {
  draft: {
    subject: string;
    category: SupportTicketCategory;
    priority: SupportTicketPriority;
    source: 'customer' | 'driver' | 'admin' | 'staff' | 'system' | 'other';
    /** Selected customer/driver id as a string (SearchSelect is string-keyed).
     *  Empty when none is picked, or when "ticket for" names no party. */
    aboutId: string;
    assignedTo: string;
    orderRef: string;
    message: string;
    tags: string[];
  };
  setDraft: React.Dispatch<React.SetStateAction<CreateTicketModalProps['draft']>>;
  staffMembers?: string[];
  /** Files staged on the opening message. Omit both to hide the control —
   *  surfaces without attachment support stay unchanged. */
  files?: File[];
  onFilesChange?: (files: File[]) => void;
  /** Surfaces a rejected file (too large / wrong type) to the parent's banner. */
  onAttachmentError?: (message: string) => void;
  hideSource?: boolean;
  hideAssignTo?: boolean;
  hideOrderRef?: boolean;
  submitting?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: () => void;
}

export const CreateTicketModal: React.FC<CreateTicketModalProps> = ({
  draft,
  setDraft,
  staffMembers = [],
  files,
  onFilesChange,
  onAttachmentError,
  hideSource = false,
  hideAssignTo = false,
  hideOrderRef = false,
  submitting = false,
  error = null,
  onClose,
  onSubmit,
}) => {
  const [tagInput, setTagInput] = useState('');

  // Only 'customer' and 'driver' name a party; the other picks ask for nobody.
  const partyType: 'customer' | 'driver' | null =
    draft.source === 'customer' || draft.source === 'driver' ? draft.source : null;
  const [partyOptions, setPartyOptions] = useState<SearchSelectOption[]>([]);
  const [partyLoading, setPartyLoading] = useState(false);

  useEffect(() => {
    if (!partyType) { setPartyOptions([]); return; }
    let cancelled = false;
    setPartyLoading(true);
    const load = partyType === 'customer'
      ? fetchCustomers({ per_page: 200 }).then((r) => r.customers.map((c) => ({
          value: String(c.id),
          label: [c.name, c.email].filter(Boolean).join(' · '),
        })))
      : fetchDrivers({ per_page: 200 }).then((r) => r.drivers.map((d) => ({
          value: String(d.id),
          label: [d.name, d.email].filter(Boolean).join(' · '),
        })));
    load
      .then((options) => { if (!cancelled) setPartyOptions(options); })
      // Non-fatal: the picker stays empty and the ticket can still be filed
      // without naming anyone.
      .catch(() => { if (!cancelled) setPartyOptions([]); })
      .finally(() => { if (!cancelled) setPartyLoading(false); });
    return () => { cancelled = true; };
  }, [partyType]);

  // Order options for the reference combobox — the merchant's own orders,
  // server-searched like the Orders page. Newest first when the query is
  // empty so the order being discussed is usually one click away.
  const loadOrderOptions = useCallback(async (query: string): Promise<OrderRefOption[]> => {
    const { orders } = await fetchOrders({ search: query || undefined, per_page: 20 });
    return orders.map((o) => ({
      id: o.id,
      ref: o.order_number.startsWith('#') ? o.order_number : `#${o.order_number}`,
      customerName: o.customer?.name ?? null,
      status: o.status,
    }));
  }, []);

  const addTag = (value: string) => {
    const tag = value.trim().toLowerCase();
    if (tag && !draft.tags.includes(tag)) {
      setDraft((prev) => ({ ...prev, tags: [...prev.tags, tag] }));
    }
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    setDraft((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }));
  };

  // Submit stays enabled; an incomplete form is explained under its fields
  // instead of by a silently greyed-out button.
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const subjectError = submitAttempted && !draft.subject.trim() ? 'Enter a subject.' : null;
  const messageError = submitAttempted && !draft.message.trim() ? 'Enter a message.' : null;
  const handleSubmit = () => {
    if (!draft.subject.trim() || !draft.message.trim()) { setSubmitAttempted(true); return; }
    onSubmit();
  };
  return (
    <ModalOverlay title="Add support ticket" onClose={onClose} busy={submitting} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h3 className="text-[14px] font-bold text-gray-900">Add support ticket</h3>
            <p className="text-[11px] text-gray-400 mt-0.5">Describe your issue and we'll get back to you</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="space-y-3.5 px-5 py-5">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Subject<RequiredMark /></label>
            <input required value={draft.subject} onChange={(e) => setDraft((prev) => ({ ...prev, subject: e.target.value }))} placeholder="Brief description of the issue" aria-invalid={!!subjectError} className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all" />
            {subjectError && <p role="alert" className="mt-1 text-[11px] text-red-600">{subjectError}</p>}
          </div>
          <div className={`grid gap-3 ${hideSource ? 'grid-cols-2' : 'grid-cols-3'}`}>
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Category</label>
              <select value={draft.category} onChange={(e) => setDraft((prev) => ({ ...prev, category: e.target.value as SupportTicketCategory }))} className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all">
                {categoryOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Priority</label>
              <select value={draft.priority} onChange={(e) => setDraft((prev) => ({ ...prev, priority: e.target.value as SupportTicketPriority }))} className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all">
                {priorityOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            {!hideSource && (
              <div>
                {/* "Ticket for" rather than "Source": on the merchant side this
                    says who the ticket is about, and it drives whether the
                    party + order pickers below appear at all. */}
                <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Ticket for</label>
                <select
                  value={draft.source}
                  onChange={(e) => {
                    const source = e.target.value as CreateTicketModalProps['draft']['source'];
                    // Switching away from a party-specific pick clears the
                    // party — an admin ticket must not keep a customer id
                    // attached to it.
                    setDraft((prev) => ({
                      ...prev,
                      source,
                      aboutId: source === 'customer' || source === 'driver' ? prev.aboutId : '',
                    }));
                  }}
                  className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all"
                >
                  {TICKET_FOR_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            )}
          </div>
          {/* Party picker — only for the two picks that name someone. Admin and
              general tickets are about no one, so nothing is asked for. */}
          {!hideSource && partyType && (
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">
                {partyType === 'customer' ? 'Customer' : 'Driver'} <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <SearchSelect
                value={draft.aboutId}
                onChange={(aboutId) => setDraft((prev) => ({ ...prev, aboutId }))}
                options={partyOptions}
                placeholder={partyLoading ? 'Loading…' : `Select a ${partyType}`}
                searchPlaceholder={`Search ${partyType}s…`}
                disabled={partyLoading}
              />
            </div>
          )}
          {(!hideAssignTo || !hideOrderRef) && (
            <div className={`grid gap-3 ${!hideAssignTo && !hideOrderRef ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {!hideAssignTo && (
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Assign to <span className="font-normal text-gray-400">(optional)</span></label>
                  <select value={draft.assignedTo} onChange={(e) => setDraft((prev) => ({ ...prev, assignedTo: e.target.value }))} className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all">
                    <option value="">Unassigned</option>
                    {staffMembers.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              )}
              {!hideOrderRef && (
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Order reference <span className="font-normal text-gray-400">(optional)</span></label>
                  <OrderRefCombobox
                    value={draft.orderRef}
                    onChange={(orderRef) => setDraft((prev) => ({ ...prev, orderRef }))}
                    loadOptions={loadOrderOptions}
                  />
                </div>
              )}
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Message<RequiredMark /></label>
            <textarea required rows={4} value={draft.message} onChange={(e) => setDraft((prev) => ({ ...prev, message: e.target.value }))} placeholder="Describe the issue, expected behavior, and impact..." aria-invalid={!!messageError} className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all resize-none" />
            {messageError && <p role="alert" className="mt-1 text-[11px] text-red-600">{messageError}</p>}
            {files && onFilesChange && (
              <div className="mt-2">
                <SupportAttachmentChips files={files} onChange={onFilesChange} />
                <SupportAttachButton files={files} onChange={onFilesChange} onError={onAttachmentError} />
              </div>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-gray-600">Tags <span className="font-normal text-gray-400">(optional)</span></label>
            <div className="flex flex-wrap items-center gap-1.5 min-h-[38px] rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 focus-within:border-[#2548AB]/40 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2548AB]/15 transition-all">
              {draft.tags.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-[#2548AB]/10 px-2 py-0.5 text-[11px] font-medium text-[#2548AB]">
                  {tag}
                  <button type="button" onClick={() => removeTag(tag)} className="text-[#2548AB]/50 hover:text-[#2548AB] transition-colors">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </span>
              ))}
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ',') && tagInput.trim()) { e.preventDefault(); addTag(tagInput); }
                  if (e.key === 'Backspace' && !tagInput && draft.tags.length > 0) { removeTag(draft.tags[draft.tags.length - 1]); }
                }}
                onBlur={() => { if (tagInput.trim()) addTag(tagInput); }}
                placeholder={draft.tags.length === 0 ? 'Type and press Enter or comma to add tags…' : 'Enter or comma to add another…'}
                className="flex-1 min-w-[120px] bg-transparent text-[13px] text-gray-700 placeholder:text-gray-400 outline-none py-0.5"
              />
            </div>
          </div>
        </div>
        {error && (
          <div className="border-t border-red-100 bg-red-50 px-5 py-2.5 text-[12px] text-red-700">{error}</div>
        )}
        <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-5 py-4">
          <button onClick={onClose} className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-[12px] font-medium text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
          <button onClick={handleSubmit} disabled={submitting} className={`rounded-lg px-5 py-2 text-[12px] font-semibold transition-all shadow-sm ${submitting ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-[#2548AB] text-white hover:bg-[#1e3d8f]'}`}>{submitting ? 'Submitting…' : 'Submit ticket'}</button>
        </div>
      </div>
    </ModalOverlay>
  );
};
