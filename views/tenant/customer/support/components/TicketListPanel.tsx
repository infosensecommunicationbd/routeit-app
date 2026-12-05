import React from 'react';
import { FilterButton, MultiSelectDropdown, ClearAllButton } from '../../../../../components/common/FilterDropdown';
import { getPriorityTone } from '../../../../dashboard/support/constants';
import { statusTones } from '../constants';
import { formatRelativeTime } from '../helpers';
import type { CustomerTicket, CustomerTicketStatus, StatusFilter } from '../types';

interface TicketListPanelProps {
  loading: boolean;
  tickets: CustomerTicket[];
  filteredTickets: CustomerTicket[];
  selectedTicket: CustomerTicket | null;
  setSelectedTicketId: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  showFilters: boolean;
  setShowFilters: (v: boolean) => void;
  activeFilterCount: number;
  statusFilter: StatusFilter;
  setStatusFilter: (v: StatusFilter) => void;
  statusCounts: Record<string, number>;
  assignedAgentFilter: string[];
  setAssignedAgentFilter: (v: string[]) => void;
  uniqueAgents: string[];
}

export const TicketListPanel: React.FC<TicketListPanelProps> = ({
  loading,
  tickets,
  filteredTickets,
  selectedTicket,
  setSelectedTicketId,
  searchQuery,
  setSearchQuery,
  showFilters,
  setShowFilters,
  activeFilterCount,
  statusFilter,
  setStatusFilter,
  statusCounts,
  assignedAgentFilter,
  setAssignedAgentFilter,
  uniqueAgents,
}) => {
  return (
    <div className="w-[320px] flex-shrink-0 flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Search + filters */}
      <div className="p-3 border-b border-gray-100 space-y-2">
        <div className="flex items-center gap-2">
          <FilterButton
            showFilters={showFilters}
            onToggle={() => setShowFilters(!showFilters)}
            activeCount={activeFilterCount}
          />
          <div className="relative flex-1 min-w-0">
            <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search…"
              className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-[13px] text-gray-700 placeholder:text-gray-400 focus:border-[#2548AB]/40 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15"
            />
          </div>
        </div>

        {showFilters && (
          <div className="pt-2.5 border-t border-gray-100 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <MultiSelectDropdown
                label="Status"
                selected={statusFilter === 'all' ? [] : [statusFilter]}
                singleSelect
                options={(['open', 'in_progress', 'waiting_customer', 'resolved', 'closed'] as CustomerTicketStatus[]).map((v) => ({
                  value: v,
                  label: statusTones[v].label,
                  count: statusCounts[v],
                }))}
                onChange={(v) => setStatusFilter(v.length === 1 ? (v[0] as StatusFilter) : 'all')}
                placeholder="All statuses"
                allLabel="All statuses"
              />

              <MultiSelectDropdown
                label="Assigned to"
                selected={assignedAgentFilter}
                options={uniqueAgents.map((a) => ({ value: a, label: a }))}
                onChange={setAssignedAgentFilter}
                placeholder="All agents"
                allLabel="All agents"
                searchable
              />
            </div>
            {activeFilterCount > 0 && (
              <ClearAllButton
                count={activeFilterCount}
                onClear={() => { setStatusFilter('all'); setAssignedAgentFilter([]); }}
              />
            )}
          </div>
        )}
      </div>

      {/* List */}
      <div className="overflow-y-auto flex-1">
        {loading && tickets.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <div className="w-8 h-8 mx-auto mb-2 rounded-full border-2 border-gray-200 border-t-[#2548AB] animate-spin" />
            <p className="text-[12px] font-medium text-gray-500">Loading tickets…</p>
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <svg className="w-10 h-10 mx-auto mb-2 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
            <p className="text-[12px] font-medium text-gray-500">No tickets found</p>
            <p className="mt-0.5 text-[11px] text-gray-400">Click "Add support ticket" to create one</p>
          </div>
        ) : (
          <div className="p-2 space-y-2">
            {filteredTickets.map((ticket) => {
              const isActive = selectedTicket?.id === ticket.id;
              const tone = statusTones[ticket.status];
              return (
                <button
                  key={ticket.id}
                  onClick={() => setSelectedTicketId(ticket.id)}
                  className={`w-full text-left rounded-xl p-3 transition-all duration-200 border ${
                    isActive
                      ? 'bg-[#2548AB]/[0.04] border-[#2548AB]/30 ring-1 ring-[#2548AB]/20 shadow-sm'
                      : 'bg-white border-gray-100 hover:border-gray-200 hover:shadow-sm'
                  }`}
                >
                  <p className={`text-[12px] font-semibold leading-snug mb-1.5 ${isActive ? 'text-[#2548AB]' : 'text-gray-900'}`}>
                    {ticket.subject}
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-mono font-medium text-gray-400">{ticket.ticketNumber}</span>
                    <span className="text-gray-200">|</span>
                    <span className={`rounded-full border px-1.5 py-px text-[10px] font-semibold leading-none ${tone.text} ${tone.bg} ${tone.border}`}>
                      {tone.label}
                    </span>
                    <span className="text-gray-200">|</span>
                    <span className={`rounded-full border px-1.5 py-px text-[10px] font-semibold leading-none capitalize ${getPriorityTone(ticket.priority)}`}>
                      {ticket.priority}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-[10px] text-gray-400 truncate">{ticket.assignedTo}</span>
                    <span className="text-[10px] text-gray-400 shrink-0">{formatRelativeTime(ticket.updatedAt)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
