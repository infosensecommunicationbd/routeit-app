import React from 'react';
import { Link } from 'react-router-dom';
import { useOrderIdForRef } from '../hooks/useOrderIdForRef';
import { SupportTicket } from '../../../../data/mockDashboardData';
import { formatMerchantDateTime } from '../../../../utils/date';
import {
  categoryOptions,
  getPriorityDot,
  getPriorityTone,
  formatRelativeTime,
  formatTimeUntil,
  getInitials,
  getAvatarColor,
  getCategoryIcon,
  sourceTag,
} from '../constants';

interface TicketSidebarProps {
  selectedTicket: SupportTicket;
  showSidebar: boolean;
  setShowForwardModal: (v: boolean) => void;
}

export const TicketSidebar: React.FC<TicketSidebarProps> = ({
  selectedTicket,
  showSidebar,
  setShowForwardModal,
}) => {
  const orderId = useOrderIdForRef(selectedTicket.orderRef);
  if (!showSidebar) return null;

  return (
    <div className="w-[260px] flex-shrink-0 bg-white rounded-xl border border-gray-200 shadow-sm overflow-y-auto">
      <div className="p-4 border-b border-gray-100">
        <h3 className="text-[12px] font-bold text-gray-900 mb-0.5">Ticket details</h3>
        <p className="text-[10px] text-gray-400">{selectedTicket.ticketNumber}</p>
      </div>

      <div className="p-4 space-y-4">
        {/* Requester */}
        <div>
          <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-1.5">Requester</label>
          <div className="rounded-lg border border-gray-100 bg-gray-50/50 p-2.5">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold ${getAvatarColor(selectedTicket.requester)}`}>
                {getInitials(selectedTicket.requester)}
              </div>
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-gray-900 truncate">{selectedTicket.requester}</p>
                <p className="text-[10px] text-gray-400 capitalize">{selectedTicket.source || 'Unknown'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Who the ticket is about — only merchant-raised tickets that named a
            customer or driver carry this. On a customer's or driver's own
            ticket the Requester block above already says who they are. */}
        {selectedTicket.about?.name && (
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-1.5">
              {selectedTicket.about.type === 'customer' ? 'Customer' : 'Driver'}
            </label>
            <div className="rounded-lg border border-gray-100 bg-gray-50/50 p-2.5">
              <div className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold ${getAvatarColor(selectedTicket.about.name)}`}>
                  {getInitials(selectedTicket.about.name)}
                </div>
                <p data-no-sentence-case="true" className="text-[12px] font-semibold text-gray-900 truncate">{selectedTicket.about.name}</p>
              </div>
            </div>
          </div>
        )}

        {/* Assigned to */}
        <div>
          <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-1.5">Assigned to</label>
          <div className="rounded-lg border border-gray-100 bg-gray-50/50 p-2.5">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold ${getAvatarColor(selectedTicket.assignedTo)}`}>
                {getInitials(selectedTicket.assignedTo)}
              </div>
              <p className="text-[12px] font-medium text-gray-700 truncate">{selectedTicket.assignedTo}</p>
            </div>
          </div>
        </div>

        {/* Priority */}
        <div>
          <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-1.5">Priority</label>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${getPriorityTone(selectedTicket.priority)}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${getPriorityDot(selectedTicket.priority)}`} />
            {selectedTicket.priority}
          </span>
        </div>

        {/* Ticket for — the same tag the ticket list shows, so the chip there
            and the details here always agree. */}
        {sourceTag(selectedTicket.source) && (
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-1.5">Ticket for</label>
            <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${sourceTag(selectedTicket.source)!.tone}`}>
              {sourceTag(selectedTicket.source)!.label}
            </span>
          </div>
        )}

        {/* Category */}
        <div>
          <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-1.5">Category</label>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-700 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5">
            <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">{getCategoryIcon(selectedTicket.category)}</svg>
            <span>{categoryOptions.find((o) => o.value === selectedTicket.category)?.label ?? selectedTicket.category}</span>
          </span>
        </div>

        {/* Order ref */}
        {selectedTicket.orderRef && (
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-1.5">Order reference</label>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-700">
              <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
              {orderId !== null ? (
                <Link to={`/dashboard/orders/${orderId}`} className="text-[#2548AB] hover:underline">{selectedTicket.orderRef}</Link>
              ) : (
                selectedTicket.orderRef
              )}
            </span>
          </div>
        )}

        {/* First response (SLA) */}
        {selectedTicket.slaStatus && (
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-1.5">First response</label>
            {selectedTicket.slaStatus === 'responded' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                Responded
              </span>
            )}
            {selectedTicket.slaStatus === 'on_track' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-semibold text-gray-600">
                <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                {selectedTicket.firstResponseDeadline ? `${formatTimeUntil(selectedTicket.firstResponseDeadline)} left` : 'On track'}
              </span>
            )}
            {selectedTicket.slaStatus === 'approaching' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Approaching deadline{selectedTicket.firstResponseDeadline ? ` · ${formatTimeUntil(selectedTicket.firstResponseDeadline)} left` : ''}
              </span>
            )}
            {selectedTicket.slaStatus === 'breached' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                SLA breached
              </span>
            )}
          </div>
        )}

        {/* Dates */}
        <div className="pt-3 border-t border-gray-100 space-y-2">
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-0.5">Created</label>
            <p className="text-[11px] text-gray-600">{formatMerchantDateTime(selectedTicket.createdAt)}</p>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-0.5">Last updated</label>
            <p className="text-[11px] text-gray-600">{formatRelativeTime(selectedTicket.updatedAt)}</p>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block mb-0.5">Messages</label>
            <p className="text-[11px] text-gray-600">{selectedTicket.messages.length} message{selectedTicket.messages.length !== 1 ? 's' : ''}</p>
          </div>
        </div>

        {/* Quick actions */}
        <div className="pt-3 border-t border-gray-100">
          <button onClick={() => setShowForwardModal(true)} className="w-full flex items-center gap-2 px-3 py-2 text-[11px] font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors">
            <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" /></svg>
            Forward ticket
          </button>
        </div>
      </div>
    </div>
  );
};
