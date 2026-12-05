import React from 'react';
import { Link } from 'react-router-dom';
import type {
  PlatformTicket,
  PlatformTicketPriority,
  PlatformTicketStatus,
} from '../../../../services/platformSupport';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  PRIORITY_OPTIONS,
  STATUS_LABELS,
  STATUS_OPTIONS,
  formatDateTime,
  formatRelativeTime,
} from '../constants';

const selectClass =
  'w-full rounded-lg border border-gray-200 bg-white px-2.5 py-[7px] text-[12px] font-semibold text-gray-800 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 disabled:opacity-50';

const cardClass = 'rounded-xl border border-gray-200 bg-white p-3 shadow-sm';
const labelClass = 'text-[10px] font-bold uppercase tracking-wider text-gray-400';

/** Right pane: requester details plus the admin controls. */
const AdminTicketSidebar: React.FC<{
  ticket: PlatformTicket;
  busy: boolean;
  onStatusChange: (status: PlatformTicketStatus) => void;
  onPriorityChange: (priority: PlatformTicketPriority) => void;
  onDelete: () => void;
}> = ({ ticket, busy, onStatusChange, onPriorityChange, onDelete }) => (
  <div className="space-y-3">
    <div className={cardClass}>
      <p className={labelClass}>Requester</p>
      <p data-no-sentence-case="true" className="mt-1.5 text-[13px] font-bold text-gray-900">{ticket.requester_name}</p>
      {ticket.requester_email && (
        <a
          data-no-sentence-case="true"
          href={`mailto:${ticket.requester_email}`}
          className="mt-0.5 block truncate text-[12px] font-semibold text-[#2548AB] hover:underline"
        >
          {ticket.requester_email}
        </a>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {ticket.tenant_name ? (
          <>
            {ticket.tenant_code && (
              <span data-no-sentence-case="true" className="inline-flex rounded-md bg-gray-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white" title="Merchant code">
                {ticket.tenant_code}
              </span>
            )}
            <span data-no-sentence-case="true" className="inline-flex items-center gap-1 rounded-full bg-[#2548AB]/10 px-2 py-0.5 text-[10px] font-bold text-[#2548AB]">
              {ticket.tenant_name}
              {ticket.tenant_domain && <span className="font-medium text-[#2548AB]/60">· {ticket.tenant_domain}</span>}
            </span>
          </>
        ) : (
          <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-500">
            Guest
          </span>
        )}
      </div>
      {/* Straight into this merchant's admin profile — the ticket carries the
          tenant id, so the admin never has to hunt for the row. */}
      {ticket.tenant_id && (
        <Link
          to={`/admin/merchants?merchant=${encodeURIComponent(ticket.tenant_id)}`}
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#2548AB] hover:underline"
        >
          View merchant profile
          <span aria-hidden="true">→</span>
        </Link>
      )}
    </div>

    <div className={cardClass}>
      <p className={labelClass}>Ticket</p>
      <dl className="mt-1.5 space-y-2.5">
        <div>
          <dt className="text-[10px] font-bold text-gray-400">Category</dt>
          <dd className="text-[12px] font-semibold text-gray-800">{CATEGORY_LABELS[ticket.category]}</dd>
        </div>
        <div>
          <dt className="mb-1 text-[10px] font-bold text-gray-400">Status</dt>
          <dd>
            <select
              value={ticket.status}
              onChange={(e) => onStatusChange(e.target.value as PlatformTicketStatus)}
              disabled={busy}
              aria-label="Ticket status"
              className={selectClass}
            >
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </dd>
        </div>
        <div>
          <dt className="mb-1 text-[10px] font-bold text-gray-400">Priority</dt>
          <dd>
            <select
              value={ticket.priority}
              onChange={(e) => onPriorityChange(e.target.value as PlatformTicketPriority)}
              disabled={busy}
              aria-label="Ticket priority"
              className={selectClass}
            >
              {PRIORITY_OPTIONS.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABELS[priority]}
                </option>
              ))}
            </select>
          </dd>
        </div>
      </dl>
    </div>

    <div className={cardClass}>
      <p className={labelClass}>Timeline</p>
      <dl className="mt-1.5 space-y-1.5 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <dt className="font-bold text-gray-400">Created</dt>
          <dd className="font-semibold text-gray-700">{formatDateTime(ticket.created_at)}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-bold text-gray-400">First response</dt>
          <dd className="font-semibold text-gray-700">{formatDateTime(ticket.first_response_at)}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-bold text-gray-400">Last activity</dt>
          <dd className="font-semibold text-gray-700">{formatRelativeTime(ticket.last_message_at) || '—'}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-bold text-gray-400">Messages</dt>
          <dd className="font-semibold text-gray-700">{ticket.messages.length}</dd>
        </div>
      </dl>
    </div>

    <button
      type="button"
      onClick={onDelete}
      disabled={busy}
      className="w-full rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-[12px] font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
    >
      Delete ticket
    </button>
  </div>
);

export default AdminTicketSidebar;
