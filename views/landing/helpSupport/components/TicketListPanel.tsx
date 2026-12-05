import React, { useState } from 'react';
import EmptyState from '../../../../components/common/EmptyState';
import { ClearAllButton, FilterButton, MultiSelectDropdown } from '../../../../components/common/FilterDropdown';
import type { PlatformTicket, PlatformTicketStatus } from '../../../../services/platformSupport';
import { STATUS_LABELS, formatRelativeTime, getStatusTone } from '../constants';

type StatusFilter = PlatformTicketStatus | 'all';

const STATUS_VALUES: PlatformTicketStatus[] = ['open', 'in_progress', 'waiting_requester', 'resolved', 'closed'];

/**
 * Left pane of "My tickets": search, a shared filter dropdown (the same
 * FilterButton + MultiSelectDropdown used across the dashboard/support
 * inboxes), and the ticket rows. Status is single-select so the toolbar
 * stays a single compact line instead of a wrapping chip row.
 */
const TicketListPanel: React.FC<{
  tickets: PlatformTicket[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  statusFilter: StatusFilter;
  onStatusFilter: (filter: StatusFilter) => void;
  search: string;
  onSearch: (value: string) => void;
}> = ({ tickets, selectedId, onSelect, statusFilter, onStatusFilter, search, onSearch }) => {
  const [showFilters, setShowFilters] = useState(false);

  const counts = tickets.reduce<Record<string, number>>((acc, ticket) => {
    acc[ticket.status] = (acc[ticket.status] ?? 0) + 1;
    return acc;
  }, {});

  const visible = tickets.filter((ticket) => {
    if (statusFilter !== 'all' && ticket.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return (
      ticket.subject.toLowerCase().includes(needle)
      || ticket.ticket_number.toLowerCase().includes(needle)
    );
  });

  const activeFilterCount = statusFilter === 'all' ? 0 : 1;

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center gap-2">
        <FilterButton
          showFilters={showFilters}
          onToggle={() => setShowFilters((value) => !value)}
          activeCount={activeFilterCount}
        />
        <div className="relative min-w-0 flex-1">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search tickets…"
            aria-label="Search tickets"
            className="w-full rounded-[15px] border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-800 shadow-sm placeholder:text-slate-400 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20"
          />
        </div>
      </div>

      {showFilters && (
        <div className="mb-3 space-y-2.5 border-t border-slate-100 pt-3">
          <MultiSelectDropdown
            label="Status"
            singleSelect
            selected={statusFilter === 'all' ? [] : [statusFilter]}
            options={STATUS_VALUES.map((value) => ({
              value,
              label: STATUS_LABELS[value],
              count: counts[value] ?? 0,
            }))}
            onChange={(next) => onStatusFilter(next.length === 1 ? (next[0] as StatusFilter) : 'all')}
            placeholder="All statuses"
            allLabel="All statuses"
          />
          {activeFilterCount > 0 && (
            <ClearAllButton count={activeFilterCount} onClear={() => onStatusFilter('all')} />
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {visible.length === 0 && (
          <EmptyState message="No tickets match" hint="Try a different status or search." />
        )}
        {visible.map((ticket) => {
          const active = ticket.id === selectedId;
          return (
            <button
              key={ticket.id}
              type="button"
              onClick={() => onSelect(ticket.id)}
              className={`w-full rounded-[15px] border p-3.5 text-left transition ${
                active
                  ? 'border-[#00B7D1] bg-cyan-50/60 ring-2 ring-[#00B7D1]/15'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span data-no-sentence-case="true" className="font-mono text-[11px] font-bold text-slate-400">{ticket.ticket_number}</span>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getStatusTone(ticket.status)}`}>
                  {STATUS_LABELS[ticket.status]}
                </span>
              </div>
              <p data-no-sentence-case="true" className="mt-1 truncate text-[13px] font-bold text-slate-800">{ticket.subject}</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                {formatRelativeTime(ticket.last_message_at)}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default TicketListPanel;
