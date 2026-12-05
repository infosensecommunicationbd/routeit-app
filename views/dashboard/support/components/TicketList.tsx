import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../../../../data/mockDashboardData';

type SourceValue = 'customer' | 'driver';
import {
  statusOptions,
  categoryOptions,
  priorityOptions,
  formatRelativeTime,
  getStatusTone,
  getPriorityTone,
  getPriorityRowAccent,
  sourceTag,
} from '../constants';
import {
  MultiSelectDropdown,
  ClearAllButton,
  FilterButton,
} from '../../../../components/common/FilterDropdown';
import TablePagination from '../../../../components/common/TablePagination';

interface TicketListProps {
  filteredTickets: SupportTicket[];
  selectedTicket: SupportTicket | null;
  setSelectedTicketId: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  showFilters: boolean;
  setShowFilters: (v: boolean) => void;
  activeFilterCount: number;
  statusFilter: SupportTicketStatus[];
  setStatusFilter: (v: SupportTicketStatus[]) => void;
  sourceFilter: SourceValue[];
  setSourceFilter: (v: SourceValue[]) => void;
  priorityFilter: SupportTicketPriority[];
  setPriorityFilter: (v: SupportTicketPriority[]) => void;
  categoryFilter: SupportTicketCategory[];
  setCategoryFilter: (v: SupportTicketCategory[]) => void;
  statusCounts: Record<string, number>;
}

export const TicketList: React.FC<TicketListProps> = ({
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
  sourceFilter,
  setSourceFilter,
  priorityFilter,
  setPriorityFilter,
  categoryFilter,
  setCategoryFilter,
  statusCounts,
}) => {
  // Paged client-side: the rail keeps every filtered ticket in memory (the
  // status chips above count them) but only mounts one page of cards at a time.
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  // A changed filter/search reshapes the list, so start over at page 1.
  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, sourceFilter, priorityFilter, categoryFilter, perPage]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / perPage));
  // Clamp instead of writing state back, so a refresh that shrinks the list
  // can't loop.
  const currentPage = Math.min(page, totalPages);
  const pagedTickets = useMemo(
    () => filteredTickets.slice((currentPage - 1) * perPage, currentPage * perPage),
    [filteredTickets, currentPage, perPage],
  );

  // The selected ticket can sit on a page that isn't mounted (opened from the
  // status chips, or auto-selected on load) — follow it, but only when the
  // selection itself changes, never on a background list refresh.
  const lastPagedSelectionRef = useRef<string | null>(null);
  useEffect(() => {
    const id = selectedTicket?.id ?? null;
    if (id === lastPagedSelectionRef.current) return;
    lastPagedSelectionRef.current = id;
    if (!id) return;
    const idx = filteredTickets.findIndex(t => t.id === id);
    if (idx >= 0) setPage(Math.floor(idx / perPage) + 1);
  }, [selectedTicket?.id, filteredTickets, perPage]);

  return (
    <div className="w-[340px] flex-shrink-0 flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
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

        {/* Filter panel */}
        {showFilters && (
          <div className="pt-2.5 border-t border-gray-100 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <MultiSelectDropdown
                label="Status"
                selected={statusFilter}
                options={statusOptions.filter(opt => opt.value !== 'all').map(opt => ({
                  value: opt.value,
                  label: opt.label,
                  count: statusCounts[opt.value],
                }))}
                onChange={(v) => setStatusFilter(v as SupportTicketStatus[])}
                placeholder="All statuses"
                allLabel="All statuses"
              />

              <MultiSelectDropdown
                label="Source"
                selected={sourceFilter}
                options={[
                  { value: 'customer', label: 'Customer' },
                  { value: 'driver', label: 'Driver' },
                ]}
                onChange={(v) => setSourceFilter(v as SourceValue[])}
                placeholder="All sources"
                allLabel="All sources"
              />

              <MultiSelectDropdown
                label="Priority"
                selected={priorityFilter}
                options={priorityOptions.map(opt => ({
                  value: opt.value,
                  label: opt.label,
                  dotColor: opt.value === 'urgent' ? 'bg-red-500' : opt.value === 'high' ? 'bg-orange-500' : opt.value === 'medium' ? 'bg-amber-400' : 'bg-emerald-400',
                }))}
                onChange={(v) => setPriorityFilter(v as SupportTicketPriority[])}
                placeholder="All"
                allLabel="All priorities"
              />

              <MultiSelectDropdown
                label="Category"
                selected={categoryFilter}
                options={categoryOptions.map(opt => ({
                  value: opt.value,
                  label: opt.label,
                }))}
                onChange={(v) => setCategoryFilter(v as SupportTicketCategory[])}
                placeholder="All"
                allLabel="All categories"
              />
            </div>
            {activeFilterCount > 0 && (
              <ClearAllButton
                count={activeFilterCount}
                onClear={() => { setStatusFilter([]); setSourceFilter([]); setPriorityFilter([]); setCategoryFilter([]); }}
              />
            )}
          </div>
        )}
      </div>

      {/* Ticket list */}
      <div className="overflow-y-auto flex-1">
        {filteredTickets.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <svg className="w-10 h-10 mx-auto mb-2 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
            <p className="text-[12px] font-medium text-gray-500">No tickets found</p>
            <p className="mt-0.5 text-[11px] text-gray-400">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="p-2 space-y-2">
          {pagedTickets.map((ticket) => {
            const isActive = selectedTicket?.id === ticket.id;
            return (
              <button
                key={ticket.id}
                onClick={() => setSelectedTicketId(ticket.id)}
                className={`w-full text-left rounded-xl p-3 transition-all duration-200 border ${getPriorityRowAccent(ticket.priority)} ${
                  isActive
                    ? 'bg-[#2548AB]/[0.04] border-[#2548AB]/30 ring-1 ring-[#2548AB]/20 shadow-sm'
                    : 'bg-white border-gray-100 hover:border-gray-200 hover:shadow-sm'
                }`}
              >
                <p className={`text-[12px] font-semibold leading-snug mb-1.5 ${isActive ? 'text-[#2548AB]' : 'text-gray-900'}`}>
                  {ticket.subject}
                </p>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[12px] font-mono font-medium text-gray-500">{ticket.ticketNumber}</span>
                  {sourceTag(ticket.source) && (
                    <>
                      <span className="text-gray-200">|</span>
                      {/* Tag every source, not just customer/driver — an admin
                          or general ticket used to show no tag at all. */}
                      <span className={`rounded-full px-1.5 py-px text-[10px] font-semibold leading-none ${sourceTag(ticket.source)!.tone}`}>
                        {sourceTag(ticket.source)!.label}
                      </span>
                      {/* Named party, when the merchant raised this about
                          someone specific. */}
                      {ticket.about?.name && (
                        <span data-no-sentence-case="true" className="text-[10px] font-medium text-gray-500 truncate max-w-[120px]">
                          {ticket.about.name}
                        </span>
                      )}
                    </>
                  )}
                  <span className="text-gray-200">|</span>
                  <span className={`rounded-full border px-1.5 py-px text-[10px] font-semibold leading-none ${getStatusTone(ticket.status)}`}>
                    {statusOptions.find((o) => o.value === ticket.status)?.label ?? ticket.status}
                  </span>
                  <span className="text-gray-200">|</span>
                  <span className={`rounded-full border px-1.5 py-px text-[10px] leading-none capitalize ${ticket.priority === 'urgent' || ticket.priority === 'high' ? 'font-bold' : 'font-semibold'} ${getPriorityTone(ticket.priority)}`}>
                    {ticket.priority}
                  </span>
                  {(ticket.slaStatus === 'approaching' || ticket.slaStatus === 'breached') && (
                    <span
                      title={ticket.slaStatus === 'breached' ? 'SLA breached' : 'Approaching SLA deadline'}
                      className={`w-1.5 h-1.5 rounded-full ${ticket.slaStatus === 'breached' ? 'bg-red-500' : 'bg-amber-500'}`}
                    />
                  )}
                </div>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[12px] text-gray-500 truncate">{ticket.assignedTo}</span>
                  <span className="text-[12px] text-gray-400 shrink-0">{formatRelativeTime(ticket.updatedAt)}</span>
                </div>
              </button>
            );
          })}
          </div>
        )}
      </div>

      {/* Pager — pinned below the scrolling rail. */}
      <TablePagination
        compact
        className="shrink-0 border-t border-gray-100"
        currentPage={currentPage}
        totalPages={totalPages}
        pageSize={perPage}
        totalRows={filteredTickets.length}
        pageSizeLabel="Tickets per page"
        onPageChange={setPage}
        onPageSizeChange={setPerPage}
      />
    </div>
  );
};
