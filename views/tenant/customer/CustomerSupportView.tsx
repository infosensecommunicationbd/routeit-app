import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  createTenantTicket,
  fetchTenantTickets,
  replyTenantTicket,
} from '../../../services/support';
import { SUPPORT_POLL_MS, useLiveRefresh } from '../../../utils/useLiveRefresh';
import { EMPTY_TICKET_DRAFT, statusTones } from './support/constants';
import { mapTicket } from './support/helpers';
import type { CustomerTicket, CustomerTicketStatus, StatusFilter } from './support/types';

// Canonical order the status tabs render in — the leading "All" tab is added
// separately. Labels + dot colors come from the shared statusTones map so the
// three support surfaces stay visually identical.
const CUSTOMER_STATUS_ORDER: CustomerTicketStatus[] = [
  'open',
  'in_progress',
  'waiting_customer',
  'resolved',
  'closed',
];
import { StatusTabBar } from './support/components/StatusTabBar';
import { TicketListPanel } from './support/components/TicketListPanel';
import { ConversationPanel } from './support/components/ConversationPanel';
import { CreateTicketDialog } from './support/dialogs/CreateTicketDialog';

const CustomerSupportView: React.FC = () => {
  const [tickets, setTickets] = useState<CustomerTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [assignedAgentFilter, setAssignedAgentFilter] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [replyText, setReplyText] = useState('');
  /** Files staged on the composer for the next reply (photo of a damaged
   *  parcel, a receipt PDF). Cleared once the reply lands. */
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  // Create-ticket errors render INSIDE the dialog (not the page-level
  // banner, which would sit behind the modal's backdrop blur and be
  // unreadable).
  const [createError, setCreateError] = useState<string | null>(null);
  const [ticketDraft, setTicketDraft] = useState(EMPTY_TICKET_DRAFT);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // Deep-link from a support notification: "?ticket=<id>" (the DB id, which
  // maps to a ticket's `apiId`). Select that ticket once the list has loaded,
  // widening the status filter to "all" so it can't be hidden behind the
  // active tab, then strip the param so a later manual selection sticks.
  useEffect(() => {
    const ticketParam = searchParams.get('ticket');
    if (!ticketParam || tickets.length === 0) return;
    const target = tickets.find((t) => String(t.apiId) === ticketParam);
    if (target) {
      setStatusFilter('all');
      setSelectedTicketId(target.id);
    }
    setSearchParams((prev) => { prev.delete('ticket'); return prev; }, { replace: true });
  }, [tickets, searchParams, setSearchParams]);

  // Deep-link from the order-details "Report issue" button:
  // "?new=1&order=#icag-10478" opens the create dialog pre-filled with the
  // order reference (same contract as the driver support page's ?new=1).
  // Mount-only, and the params are stripped so a refresh doesn't re-open it.
  useEffect(() => {
    if (searchParams.get('new') === null) return;
    const orderRef = searchParams.get('order') ?? '';
    setTicketDraft((prev) => ({
      ...prev,
      orderRef: orderRef || prev.orderRef,
      subject: orderRef ? `Issue with order ${orderRef}` : prev.subject,
    }));
    setCreateError(null);
    setShowCreateModal(true);
    setSearchParams((prev) => { prev.delete('new'); prev.delete('order'); return prev; }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bumped when a reply or a new ticket starts sending and again when it
  // lands. A background refresh that overlaps one can come back with the
  // tickets as they were before the write, and applying it would make the
  // message just sent vanish until the next tick — so a refresh that straddles
  // a send is dropped.
  const sendSeqRef = useRef(0);

  /* `silent` is the poll's mode: refresh in place, without the loading state
   * (which would blank the thread being read) and without raising a transient
   * network error over a list that is still fine on screen. The open ticket
   * stays open — selection is by id — and the thread only scrolls when a new
   * message actually arrives. */
  const loadTickets = useCallback(async (silent = false) => {
    const sendSeq = sendSeqRef.current;
    try {
      if (!silent) { setLoading(true); setLoadError(null); }
      const result = await fetchTenantTickets({ per_page: 100 });
      if (silent && sendSeq !== sendSeqRef.current) return;
      const mapped = result.tickets.map(mapTicket);
      setTickets(mapped);
      if (mapped.length > 0) {
        setSelectedTicketId((prev) => prev || mapped[0].id);
      }
    } catch (error) {
      if (!silent) {
        setLoadError(error instanceof Error ? error.message : 'Failed to load support tickets');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => { void loadTickets(); }, [loadTickets]);

  // Without this the customer never saw the store's reply or a status change
  // until they reloaded the page by hand. Same refresh, at the same pace, as
  // the driver and merchant support views.
  useLiveRefresh(() => { void loadTickets(true); }, SUPPORT_POLL_MS);

  const upsertTicket = useCallback((t: CustomerTicket) => {
    setTickets((prev) => {
      const exists = prev.some((p) => p.id === t.id);
      if (exists) return prev.map((p) => (p.id === t.id ? t : p));
      return [t, ...prev];
    });
  }, []);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch = !q || t.ticketNumber.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
      const matchesAgent = assignedAgentFilter.length === 0 || assignedAgentFilter.includes(t.assignedTo);
      return matchesSearch && matchesStatus && matchesAgent;
    });
  }, [tickets, searchQuery, statusFilter, assignedAgentFilter]);

  const uniqueAgents = useMemo(
    () => [...new Set(tickets.map((t) => t.assignedTo))].sort(),
    [tickets],
  );

  const activeFilterCount = (statusFilter !== 'all' ? 1 : 0) + (assignedAgentFilter.length > 0 ? 1 : 0);

  const selectedTicket = useMemo(() => {
    const inFiltered = filteredTickets.find((t) => t.id === selectedTicketId);
    return inFiltered || filteredTickets[0] || null;
  }, [selectedTicketId, filteredTickets]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: tickets.length };
    tickets.forEach((t) => { counts[t.status] = (counts[t.status] || 0) + 1; });
    return counts;
  }, [tickets]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedTicket?.messages.length, selectedTicketId]);

  const appendReply = useCallback(async () => {
    // Either a message or an attachment is enough to send.
    if (!selectedTicket || (!replyText.trim() && replyFiles.length === 0) || submitting) return;
    sendSeqRef.current += 1;
    try {
      setSubmitting(true);
      const result = await replyTenantTicket(selectedTicket.apiId, {
        content: replyText.trim(),
        files: replyFiles.length > 0 ? replyFiles : undefined,
      });
      upsertTicket(mapTicket(result.ticket));
      setReplyText('');
      setReplyFiles([]);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to send reply';
      setLoadError(msg);
    } finally {
      setSubmitting(false);
      sendSeqRef.current += 1;
    }
  }, [selectedTicket, replyText, replyFiles, submitting, upsertTicket]);

  const createTicket = useCallback(async () => {
    if (!ticketDraft.subject.trim() || !ticketDraft.message.trim() || submitting) return;
    sendSeqRef.current += 1;
    try {
      setSubmitting(true);
      setCreateError(null);
      const result = await createTenantTicket({
        subject: ticketDraft.subject.trim(),
        message: ticketDraft.message.trim(),
        category: ticketDraft.category,
        order_ref: ticketDraft.orderRef.trim() || null,
      });
      const mapped = mapTicket(result.ticket);
      upsertTicket(mapped);
      setSelectedTicketId(mapped.id);
      setShowCreateModal(false);
      setTicketDraft(EMPTY_TICKET_DRAFT);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to create ticket';
      setCreateError(msg);
    } finally {
      setSubmitting(false);
      sendSeqRef.current += 1;
    }
  }, [ticketDraft, submitting, upsertTicket]);

  const statusTabs: Array<{ value: StatusFilter; label: string; count: number; dotColor: string }> = [
    { value: 'all', label: 'All', count: tickets.length, dotColor: '' },
    ...CUSTOMER_STATUS_ORDER.map((status) => ({
      value: status,
      label: statusTones[status].label,
      count: statusCounts[status] || 0,
      dotColor: statusTones[status].dot,
    })),
  ];

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 120px)' }}>
      {/* Top status tabs + Add button */}
      <StatusTabBar
        statusTabs={statusTabs}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        onCreate={() => { setCreateError(null); setShowCreateModal(true); }}
      />

      {loadError && (
        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[12px] text-red-700 flex items-center justify-between">
          <span>{loadError}</span>
          <button onClick={() => setLoadError(null)} className="text-red-500 hover:text-red-700 font-semibold">Dismiss</button>
        </div>
      )}

      {/* Main two-panel layout */}
      <div className="flex flex-1 gap-3 min-h-0">
        {/* LEFT: Ticket list */}
        <TicketListPanel
          loading={loading}
          tickets={tickets}
          filteredTickets={filteredTickets}
          selectedTicket={selectedTicket}
          setSelectedTicketId={setSelectedTicketId}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          showFilters={showFilters}
          setShowFilters={setShowFilters}
          activeFilterCount={activeFilterCount}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          statusCounts={statusCounts}
          assignedAgentFilter={assignedAgentFilter}
          setAssignedAgentFilter={setAssignedAgentFilter}
          uniqueAgents={uniqueAgents}
        />

        {/* CENTER: Conversation */}
        <ConversationPanel
          selectedTicket={selectedTicket}
          replyText={replyText}
          setReplyText={setReplyText}
          attachments={replyFiles}
          setAttachments={setReplyFiles}
          onAttachmentError={setLoadError}
          submitting={submitting}
          onSend={appendReply}
          messagesEndRef={messagesEndRef}
        />
      </div>

      {/* Create ticket modal */}
      <CreateTicketDialog
        open={showCreateModal}
        ticketDraft={ticketDraft}
        setTicketDraft={setTicketDraft}
        submitting={submitting}
        error={createError}
        onClose={() => { setShowCreateModal(false); setCreateError(null); }}
        onSubmit={createTicket}
      />
    </div>
  );
};

export default CustomerSupportView;
