import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  createTenantTicket,
  fetchTenantTickets,
  replyTenantTicket,
} from '../../../services/support';
import { StatusTabsBar } from './support/components/StatusTabsBar';
import { TicketList } from './support/components/TicketList';
import { TicketConversation } from './support/components/TicketConversation';
import { CreateTicketModal } from './support/dialogs/CreateTicketModal';
import { statusTones } from './support/constants';
import { mapTicket } from './support/helpers';
import type { DriverTicket, DriverTicketCategory, DriverTicketStatus, StatusFilter } from './support/types';
import { useLiveRefresh, SUPPORT_POLL_MS } from '../../../utils/useLiveRefresh';

const DriverSupportView: React.FC = () => {
  const [tickets, setTickets] = useState<DriverTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<DriverTicketCategory[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [replyText, setReplyText] = useState('');
  /** Files staged on the reply composer — a photo of the dropoff, a fuel
   *  receipt — sent with the next reply. Same envelope the endpoint enforces. */
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [draftSubject, setDraftSubject] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [draftCategory, setDraftCategory] = useState<DriverTicketCategory>('delivery');
  const [draftOrderRef, setDraftOrderRef] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Deep-link: `?new` (e.g. the dashboard's "Report issue" quick action) opens
  // the create-ticket dialog straight away, then strips the param so a refresh
  // doesn't re-open it.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('new') !== null) {
      setShowCreateModal(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* `silent` is the poll's mode: refresh in place, without the loading state
   * (which would blank the thread being read) and without raising a transient
   * network error over a list that is still fine on screen. */
  const loadTickets = useCallback(async (silent = false) => {
    try {
      if (!silent) { setLoading(true); setLoadError(null); }
      const result = await fetchTenantTickets({ per_page: 100 });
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

  // Without this the driver never sees a merchant's reply or a status change
  // until they reload the page by hand.
  useLiveRefresh(() => { void loadTickets(true); }, SUPPORT_POLL_MS);

  const upsertTicket = useCallback((t: DriverTicket) => {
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
      const matchesCategory = categoryFilter.length === 0 || categoryFilter.includes(t.category);
      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [tickets, searchQuery, statusFilter, categoryFilter]);

  const activeFilterCount = (statusFilter !== 'all' ? 1 : 0) + (categoryFilter.length > 0 ? 1 : 0);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || filteredTickets[0] || null,
    [tickets, selectedTicketId, filteredTickets],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: tickets.length };
    tickets.forEach((t) => { counts[t.status] = (counts[t.status] || 0) + 1; });
    return counts;
  }, [tickets]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedTicket?.messages.length, selectedTicketId]);

  const appendReply = useCallback(async () => {
    // A reply carrying only files is valid — a photo of the dropoff needs no
    // covering sentence.
    if (!selectedTicket || (!replyText.trim() && replyFiles.length === 0) || submitting) return;
    try {
      setSubmitting(true);
      const result = await replyTenantTicket(selectedTicket.apiId, {
        content: replyText.trim(),
        files: replyFiles.length > 0 ? replyFiles : undefined,
      });
      upsertTicket(mapTicket(result.ticket));
      setReplyText('');
      setReplyFiles([]);
      window.dispatchEvent(new Event('routeit-driver-tickets-updated'));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to send reply';
      setLoadError(msg);
    } finally {
      setSubmitting(false);
    }
  }, [selectedTicket, replyText, replyFiles, submitting, upsertTicket]);

  const createTicket = useCallback(async () => {
    if (!draftSubject.trim() || !draftMessage.trim() || submitting) return;
    try {
      setSubmitting(true);
      setCreateError(null);
      const result = await createTenantTicket({
        subject: draftSubject.trim(),
        message: draftMessage.trim(),
        category: draftCategory,
        order_ref: draftOrderRef.trim() || null,
      });
      const mapped = mapTicket(result.ticket);
      upsertTicket(mapped);
      setSelectedTicketId(mapped.id);
      setShowCreateModal(false);
      setDraftSubject('');
      setDraftMessage('');
      setDraftOrderRef('');
      setDraftCategory('delivery');
      window.dispatchEvent(new Event('routeit-driver-tickets-updated'));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to create ticket';
      setCreateError(msg);
    } finally {
      setSubmitting(false);
    }
  }, [draftSubject, draftMessage, draftCategory, draftOrderRef, submitting, upsertTicket]);

  // Labels + dot colors come from the shared status-tone map so the tab bar,
  // conversation badge, and merchant/customer surfaces never drift apart.
  const statusTabs: Array<{ value: StatusFilter; label: string; count: number; dotColor: string }> = [
    { value: 'all', label: 'All', count: tickets.length, dotColor: '' },
    ...(Object.keys(statusTones) as DriverTicketStatus[]).map((s) => ({
      value: s as StatusFilter,
      label: statusTones[s].label,
      count: statusCounts[s] || 0,
      dotColor: statusTones[s].dot,
    })),
  ];

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 120px)' }}>
      {/* Top status tabs + Add button */}
      <StatusTabsBar
        statusTabs={statusTabs}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        onRequestSupport={() => setShowCreateModal(true)}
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
        <TicketList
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
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          statusCounts={statusCounts}
        />

        {/* CENTER: Conversation */}
        <TicketConversation
          selectedTicket={selectedTicket}
          replyText={replyText}
          setReplyText={setReplyText}
          appendReply={appendReply}
          attachments={replyFiles}
          setAttachments={setReplyFiles}
          onAttachmentError={setLoadError}
          submitting={submitting}
          loading={loading}
          messagesEndRef={messagesEndRef}
        />
      </div>

      {/* Create ticket modal */}
      <CreateTicketModal
        open={showCreateModal}
        onClose={() => { setShowCreateModal(false); setCreateError(null); }}
        draftSubject={draftSubject}
        setDraftSubject={setDraftSubject}
        draftMessage={draftMessage}
        setDraftMessage={setDraftMessage}
        draftCategory={draftCategory}
        setDraftCategory={setDraftCategory}
        draftOrderRef={draftOrderRef}
        setDraftOrderRef={setDraftOrderRef}
        submitting={submitting}
        error={createError}
        onSubmit={createTicket}
      />
    </div>
  );
};

export default DriverSupportView;
