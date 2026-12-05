import React from 'react';
import EmptyState from '../../../../components/common/EmptyState';
import type { PlatformTicket } from '../../../../services/platformSupport';
import { STATUS_LABELS, formatRelativeTime, getPriorityDot, getStatusTone } from '../constants';

/** Left pane of the admin inbox: one row per ticket. */
const AdminTicketList: React.FC<{
  tickets: PlatformTicket[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}> = ({ tickets, selectedId, onSelect }) => {
  if (tickets.length === 0) {
    return (
      <EmptyState
        message="No tickets match"
        hint="Adjust the filters or search to see more requests."
      />
    );
  }

  return (
    <div className="space-y-1.5">
      {tickets.map((ticket) => {
        const active = ticket.id === selectedId;
        return (
          <button
            key={ticket.id}
            type="button"
            onClick={() => onSelect(ticket.id)}
            className={`w-full rounded-lg border p-3 text-left transition ${
              active
                ? 'border-[#2548AB]/30 bg-[#2548AB]/[0.04] ring-1 ring-[#2548AB]/20'
                : 'border-gray-100 bg-white hover:border-gray-200 hover:shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span data-no-sentence-case="true" className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-gray-400">
                <span className={`h-1.5 w-1.5 rounded-full ${getPriorityDot(ticket.priority)}`} aria-hidden="true" />
                {ticket.ticket_number}
              </span>
              <span className={`rounded-full border px-1.5 py-px text-[10px] font-bold leading-none ${getStatusTone(ticket.status)}`}>
                {STATUS_LABELS[ticket.status]}
              </span>
            </div>
            <p data-no-sentence-case="true" className={`mt-1 truncate text-[12px] font-semibold ${active ? 'text-[#2548AB]' : 'text-gray-900'}`}>{ticket.subject}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span data-no-sentence-case="true" className="flex min-w-0 items-center gap-1.5 truncate text-[11px] font-medium text-gray-500">
                <span className="truncate">{ticket.requester_name}</span>
                <span className="shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-500">
                  {ticket.tenant_code || ticket.tenant_name || 'Guest'}
                </span>
              </span>
              <span className="shrink-0 text-[10px] font-medium text-gray-400">
                {formatRelativeTime(ticket.last_message_at)}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default AdminTicketList;
