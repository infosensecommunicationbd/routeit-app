import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ApiSupportTicket, SupportTicketPriority } from '../../../../services/support';
import { statusOptions, getStatusTone } from '../../support/constants';
import { formatRelativeTime } from '../../../../utils/relativeTime';

const getPriorityDot = (priority: SupportTicketPriority | string) => {
  switch (priority) {
    case 'urgent': return 'bg-red-500';
    case 'high': return 'bg-orange-500';
    case 'medium': return 'bg-amber-400';
    case 'low': return 'bg-emerald-400';
    default: return 'bg-gray-300';
  }
};

interface Props {
  tickets: ApiSupportTicket[];
  isLoading?: boolean;
}

export const RecentTickets: React.FC<Props> = ({ tickets, isLoading = false }) => {
  const navigate = useNavigate();
  const openTickets = tickets
    .filter(t => ['open', 'in_progress', 'waiting_customer'].includes(t.status))
    .slice(0, 5);

  const openCount = tickets.filter(t => !['resolved', 'closed'].includes(t.status)).length;

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-[#2548AB]/[0.03]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-rose-50 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
          </div>
          <div>
            <h2 className="text-[14px] font-bold text-gray-900">Support tickets</h2>
            <p className="text-[11px] text-gray-400 font-normal mt-0.5">{openCount} need attention</p>
          </div>
        </div>
        <Link to="/dashboard/support" className="text-xs font-medium text-[#2548AB] hover:text-[#1a3278] flex items-center gap-1 transition-colors">
          View all <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </Link>
      </div>
      <div className="flex-1 divide-y divide-gray-200">
        {isLoading ? (
          <div className="px-5 py-6 text-center">
            <p className="text-xs text-gray-400">Loading tickets…</p>
          </div>
        ) : openTickets.length > 0 ? (
          openTickets.map((ticket) => (
            <div
              key={ticket.id}
              role="button"
              tabIndex={0}
              onClick={() => navigate('/dashboard/support', { state: { openTicketId: ticket.id } })}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate('/dashboard/support', { state: { openTicketId: ticket.id } }); } }}
              className="px-5 py-3 hover:bg-gray-50/50 transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                <span className={`mt-1.5 inline-block h-2 w-2 rounded-full flex-shrink-0 ${getPriorityDot(ticket.priority)}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-normal text-gray-900 truncate">{ticket.subject}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[10px] font-mono text-gray-400">{ticket.ticket_number}</span>
                    <span className="text-gray-200">|</span>
                    <span className={`text-[10px] font-normal px-1.5 py-0.5 rounded border ${getStatusTone(ticket.status)}`}>
                      {statusOptions.find(o => o.value === ticket.status)?.label}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] text-gray-400 shrink-0 mt-0.5">{formatRelativeTime(ticket.updated_at)}</span>
              </div>
            </div>
          ))
        ) : (
          <div className="px-5 py-6 text-center">
            <p className="text-xs text-gray-500">No open tickets. All clear!</p>
          </div>
        )}
      </div>
    </div>
  );
};
