import React, { useMemo, useState, useCallback, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../../../data/mockDashboardData';
import { StatusFilter } from './constants';
import { StatusFilterBar } from './components/StatusFilterBar';
import { TicketList } from './components/TicketList';
import { TicketConversation } from './components/TicketConversation';
import { TicketSidebar } from './components/TicketSidebar';
import { CreateTicketModal } from './dialogs/CreateTicketModal';
import { ForwardTicketModal } from './dialogs/ForwardTicketModal';
import {
  fetchMerchantTickets,
  createMerchantTicket,
  replyMerchantTicket,
  updateMerchantTicketStatus,
  updateMerchantTicket,
  ApiSupportTicket,
  ApiSupportTicketMessage,
} from '../../../services/support';
import { getGeminiResponse, AI_NOT_CONFIGURED_MESSAGE, AI_ERROR_MESSAGE } from '../../../services/gemini';
import InlineLoader from '../../../components/common/InlineLoader';
import { useLiveRefresh, SUPPORT_POLL_MS } from '../../../utils/useLiveRefresh';
import { fetchTeam } from '../../../services/team';

const API_ID_PREFIX = 'tkt_';

const apiIdToLocal = (id: number) => `${API_ID_PREFIX}${id}`;
const localIdToApi = (id: string): number | null => {
  const match = id.match(/^tkt_(\d+)$/);
  return match ? Number(match[1]) : null;
};

const mapMessage = (m: ApiSupportTicketMessage) => ({
  id: `msg_${m.id}`,
  author: m.author || 'Unknown',
  // Bucket by operator vs requester: the merchant console AND Routeit support are
  // both the "operator" side and render outgoing/right; customer/driver/system
  // are the requester and render incoming/left.
  role: (m.role === 'merchant' || m.role === 'support' ? 'merchant' : 'support') as 'merchant' | 'support',
  content: m.content,
  // What the customer/driver attached — the agent has to be able to see it.
  attachments: Array.isArray(m.attachments) ? m.attachments : [],
  internal: m.internal,
  createdAt: new Date(m.created_at),
});

const mapTicket = (t: ApiSupportTicket): SupportTicket => ({
  id: apiIdToLocal(t.id),
  ticketNumber: t.ticket_number,
  subject: t.subject,
  status: t.status,
  priority: t.priority,
  category: t.category,
  // Every source is carried now, not just customer/driver — a merchant can
  // raise a ticket for the admin team or a general one, and each needs its own
  // tag rather than falling through to no tag at all.
  source: t.source || undefined,
  about: t.about_type && t.about_id
    ? { type: t.about_type, id: t.about_id, name: t.about_name || '' }
    : undefined,
  createdAt: new Date(t.created_at),
  updatedAt: new Date(t.last_message_at || t.updated_at || t.created_at),
  requester: t.requester,
  assignedTo: t.assigned_to || 'Unassigned',
  orderRef: t.order_ref || undefined,
  firstResponseAt: t.first_response_at ? new Date(t.first_response_at) : undefined,
  firstResponseDeadline: t.first_response_deadline ? new Date(t.first_response_deadline) : undefined,
  slaStatus: t.sla_status || undefined,
  messages: (t.messages || []).map(mapMessage),
});

/* ── Component ── */
const SupportView: React.FC = () => {
  const location = useLocation();

  /* Tickets state */
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // The ticket LIST failed to load (as opposed to a failed reply/status change):
  // render an error state with Try again instead of "No tickets found".
  const [listFailed, setListFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<SupportTicketStatus[]>([]);
  const [sourceFilter, setSourceFilter] = useState<Array<'customer' | 'driver'>>([]);
  const [searchQuery, setSearchQuery] = useState('');
  // Seed the open ticket from navigation state when a dashboard panel row
  // deep-links here (RecentTickets passes the API id as `openTicketId`). The
  // `prev ||` guard in the load effect preserves this once tickets arrive.
  const [selectedTicketId, setSelectedTicketId] = useState<string>(() => {
    const openId = (location.state as any)?.openTicketId;
    return openId != null ? apiIdToLocal(Number(openId)) : '';
  });
  const [showCreateModal, setShowCreateModal] = useState(() => (location.state as any)?.openNewTicket || false);
  // Create-ticket error, shown inside the modal. The page-level `loadError`
  // banner renders behind the z-50 modal, so a failed submit there is invisible.
  const [createError, setCreateError] = useState<string | null>(null);
  // Forward-ticket error, shown inside the forward modal. Like createError, the
  // page-level loadError banner renders behind the z-50 modal and would be hidden.
  const [forwardError, setForwardError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  /** Files staged on the public-reply composer (a screenshot, a PDF the
   *  customer asked for). Private notes stay text-only. */
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  /** Files staged on the new-ticket form. The reply composer already accepted
   *  attachments; the create form did not, so a merchant opening a ticket had
   *  to send the screenshot in a follow-up message. */
  const [createFiles, setCreateFiles] = useState<File[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<SupportTicketPriority[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<SupportTicketCategory[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [showPrivateNotes, setShowPrivateNotes] = useState(false);
  const [privateNoteText, setPrivateNoteText] = useState('');
  const [showTicketMenu, setShowTicketMenu] = useState(false);
  const [showForwardModal, setShowForwardModal] = useState(false);
  const [generatingReply, setGeneratingReply] = useState(false);
  const [selectedStaffForForward, setSelectedStaffForForward] = useState<string[]>([]);
  const [forwardNote, setForwardNote] = useState('');
  const [showSidebar, setShowSidebar] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // The real staff of this tenant. This was a hardcoded list of five invented
  // names, so "Assign to" and "Forward" offered people who do not exist and
  // could never receive the ticket.
  const [staffMembers, setStaffMembers] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetchTeam()
      .then((payload) => {
        if (cancelled) return;
        setStaffMembers(
          payload.members
            .filter((m) => m.is_staff)
            .map((m) => m.name?.trim())
            .filter((n): n is string => !!n),
        );
      })
      // Non-fatal: the pickers just stay empty (showing only "Unassigned")
      // rather than falling back to invented names.
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const [draft, setDraft] = useState({
    subject: '',
    category: 'technical' as SupportTicketCategory,
    priority: 'medium' as SupportTicketPriority,
    source: 'customer' as 'customer' | 'driver' | 'admin' | 'staff' | 'system' | 'other',
    // Selected customer/driver for the "Ticket for" pick. Empty for
    // admin and general tickets, which name no party.
    aboutId: '',
    assignedTo: '' as string,
    orderRef: '',
    message: '',
    tags: [] as string[],
  });

  /* Load tickets from backend.
   *
   * `silent` is what the poll passes: it refreshes the data in place without
   * the loading state (which would blank the thread mid-read) and without
   * surfacing a transient network error over a list that is still perfectly
   * good on screen. */
  const loadTickets = useCallback(async (silent = false) => {
    try {
      if (!silent) { setLoading(true); setLoadError(null); }
      const result = await fetchMerchantTickets({ per_page: 100 });
      setListFailed(false);
      const mapped = result.tickets.map(mapTicket);
      setTickets(mapped);
      if (mapped.length > 0) {
        setSelectedTicketId((prev) => prev || mapped[0].id);
      }
    } catch (error) {
      if (!silent) {
        setLoadError(error instanceof Error ? error.message : 'Failed to load support tickets');
        setListFailed(true);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => { void loadTickets(); }, [loadTickets]);

  // Support is a two-sided conversation, so a fetch-once list goes stale the
  // moment the requester replies or a colleague changes the status. Neither
  // was visible without a manual reload.
  useLiveRefresh(() => { void loadTickets(true); }, SUPPORT_POLL_MS);

  /* ── Derived values ── */
  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch = !q || ticket.ticketNumber.toLowerCase().includes(q) || ticket.subject.toLowerCase().includes(q) || ticket.assignedTo.toLowerCase().includes(q);
      const matchesStatus = statusFilter.length === 0 || statusFilter.includes(ticket.status);
      const matchesSource = sourceFilter.length === 0 || (ticket.source !== undefined && (sourceFilter as string[]).includes(ticket.source));
      const matchesPriority = priorityFilter.length === 0 || priorityFilter.includes(ticket.priority);
      const matchesCategory = categoryFilter.length === 0 || categoryFilter.includes(ticket.category);
      return matchesSearch && matchesStatus && matchesSource && matchesPriority && matchesCategory;
    });
  }, [tickets, searchQuery, statusFilter, sourceFilter, priorityFilter, categoryFilter]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || filteredTickets[0] || null,
    [tickets, selectedTicketId, filteredTickets],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: tickets.length };
    tickets.forEach((t) => { counts[t.status] = (counts[t.status] || 0) + 1; });
    return counts;
  }, [tickets]);

  const activeFilterCount = (statusFilter.length > 0 ? 1 : 0) + (sourceFilter.length > 0 ? 1 : 0) + (priorityFilter.length > 0 ? 1 : 0) + (categoryFilter.length > 0 ? 1 : 0);

  // Scroll to bottom of messages when ticket changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedTicket?.messages.length, selectedTicketId]);

  /* ── Callbacks ── */
  const upsertTicket = useCallback((t: SupportTicket) => {
    setTickets((prev) => {
      const exists = prev.some((p) => p.id === t.id);
      if (exists) return prev.map((p) => (p.id === t.id ? t : p));
      return [t, ...prev];
    });
  }, []);

  const createTicket = useCallback(async () => {
    if (!draft.subject.trim() || !draft.message.trim() || submitting) return;
    try {
      setSubmitting(true);
      setCreateError(null);
      const result = await createMerchantTicket({
        subject: draft.subject.trim(),
        message: draft.message.trim(),
        category: draft.category,
        priority: draft.priority,
        source: draft.source,
        assigned_to: draft.assignedTo || null,
        order_ref: draft.orderRef.trim() || null,
        // Only the customer/driver picks name a party. The API drops an id
        // sent with admin/general too, but there's no reason to send one.
        about_type: (draft.source === 'customer' || draft.source === 'driver') && draft.aboutId
          ? draft.source
          : null,
        about_id: draft.aboutId ? Number(draft.aboutId) : null,
        tags: draft.tags,
        files: createFiles.length > 0 ? createFiles : undefined,
      });
      const mapped = mapTicket(result.ticket);
      upsertTicket(mapped);
      setSelectedTicketId(mapped.id);
      setShowCreateModal(false);
      setDraft({ subject: '', category: 'technical', priority: 'medium', source: 'customer', aboutId: '', assignedTo: '', orderRef: '', message: '', tags: [] });
      setCreateFiles([]);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to create ticket';
      // Surface inside the modal (which stays open), not the hidden page banner.
      setCreateError(msg);
    } finally {
      setSubmitting(false);
    }
  }, [draft, createFiles, submitting, upsertTicket]);

  const appendReply = useCallback(async () => {
    // A reply carrying only files is valid — an agent sending back a screenshot
    // needs no covering sentence.
    if (!selectedTicket || (!replyText.trim() && replyFiles.length === 0) || submitting) return;
    const apiId = localIdToApi(selectedTicket.id);
    if (apiId === null) return;
    try {
      setSubmitting(true);
      const result = await replyMerchantTicket(apiId, {
        content: replyText.trim(),
        files: replyFiles.length > 0 ? replyFiles : undefined,
      });
      const mapped = mapTicket(result.ticket);
      upsertTicket(mapped);
      setReplyText('');
      setReplyFiles([]);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to send reply';
      setLoadError(msg);
    } finally {
      setSubmitting(false);
    }
  }, [selectedTicket, replyText, replyFiles, submitting, upsertTicket]);

  const addPrivateNote = useCallback(async () => {
    if (!selectedTicket || !privateNoteText.trim() || submitting) return;
    const apiId = localIdToApi(selectedTicket.id);
    if (apiId === null) return;
    try {
      setSubmitting(true);
      const result = await replyMerchantTicket(apiId, { content: privateNoteText.trim(), internal: true });
      upsertTicket(mapTicket(result.ticket));
      setPrivateNoteText('');
      setShowPrivateNotes(false);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to add note';
      setLoadError(msg);
    } finally {
      setSubmitting(false);
    }
  }, [selectedTicket, privateNoteText, submitting, upsertTicket]);

  const generateAiReply = useCallback(async () => {
    if (!selectedTicket || generatingReply) return;
    try {
      setGeneratingReply(true);
      const transcript = selectedTicket.messages
        .map((m) => ({ role: (m.role === 'merchant' ? 'model' : 'user') as 'user' | 'model', text: m.content }));
      const prompt = `Draft a professional support reply for the merchant to send on ticket "${selectedTicket.subject}". Respond only with the reply body.`;
      const draftReply = await getGeminiResponse(transcript, prompt);
      // getGeminiResponse never throws — it returns fallback sentinels on failure.
      // Surface those as an error instead of dropping them into the composer.
      if (!draftReply.trim() || draftReply === AI_NOT_CONFIGURED_MESSAGE || draftReply === AI_ERROR_MESSAGE) {
        setLoadError('Could not generate a reply. Try again in a moment.');
        return;
      }
      setReplyText(draftReply);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to generate reply';
      setLoadError(msg);
    } finally {
      setGeneratingReply(false);
    }
  }, [selectedTicket, generatingReply]);

  const updateTicketStatus = useCallback(async (status: SupportTicketStatus) => {
    if (!selectedTicket) return;
    const apiId = localIdToApi(selectedTicket.id);
    if (apiId === null) return;
    try {
      const result = await updateMerchantTicketStatus(apiId, status);
      upsertTicket(mapTicket(result.ticket));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to update status';
      setLoadError(msg);
    }
  }, [selectedTicket, upsertTicket]);

  const openCount = statusCounts['open'] || 0;
  const inProgressCount = statusCounts['in_progress'] || 0;
  const waitingCount = statusCounts['waiting_customer'] || 0;
  const resolvedCount = statusCounts['resolved'] || 0;
  const closedCount = statusCounts['closed'] || 0;

  const statusFilterItems: Array<{ value: StatusFilter; label: string; count: number; dotColor: string }> = [
    { value: 'all', label: 'All', count: tickets.length, dotColor: '' },
    { value: 'open', label: 'Open', count: openCount, dotColor: 'bg-blue-500' },
    { value: 'in_progress', label: 'In progress', count: inProgressCount, dotColor: 'bg-violet-500' },
    { value: 'waiting_customer', label: 'Waiting', count: waitingCount, dotColor: 'bg-amber-500' },
    { value: 'resolved', label: 'Resolved', count: resolvedCount, dotColor: 'bg-emerald-500' },
    { value: 'closed', label: 'Closed', count: closedCount, dotColor: 'bg-gray-400' },
  ];

  // Open the forward modal via this wrapper so a stale error from a prior failed
  // submit is cleared before the modal reappears.
  const openForwardModal = useCallback((v: boolean) => {
    if (v) setForwardError(null);
    setShowForwardModal(v);
  }, []);

  const handleForwardClose = () => {
    setShowForwardModal(false);
    setSelectedStaffForForward([]);
    setForwardNote('');
    setForwardError(null);
  };

  const handleForwardSubmit = useCallback(async () => {
    if (!selectedTicket || selectedStaffForForward.length === 0 || submitting) return;
    const apiId = localIdToApi(selectedTicket.id);
    if (apiId === null) return;
    try {
      setSubmitting(true);
      setForwardError(null);
      const assignee = selectedStaffForForward[0];
      const result = await updateMerchantTicket(apiId, { assigned_to: assignee });
      let mapped = mapTicket(result.ticket);
      const noteParts: string[] = [`Forwarded to ${selectedStaffForForward.join(', ')}.`];
      if (forwardNote.trim()) noteParts.push(forwardNote.trim());
      const noteResult = await replyMerchantTicket(apiId, { content: noteParts.join(' '), internal: true });
      mapped = mapTicket(noteResult.ticket);
      upsertTicket(mapped);
      setShowForwardModal(false);
      setSelectedStaffForForward([]);
      setForwardNote('');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to forward ticket';
      // Surface inside the modal (which stays open), not the hidden page banner.
      setForwardError(msg);
    } finally {
      setSubmitting(false);
    }
  }, [selectedTicket, selectedStaffForForward, forwardNote, submitting, upsertTicket]);

  /* ══════════════════════════════════════════════════════════════════════ */
  /*  RENDER                                                                */
  /* ══════════════════════════════════════════════════════════════════════ */
  return (
    <div className="dashboard-page flex flex-col" style={{ height: 'calc(100vh - 72px)' }}>

      {/* ── Status filter bar ── */}
      <StatusFilterBar
        statusFilterItems={statusFilterItems}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        onCreateTicket={() => { setCreateError(null); setShowCreateModal(true); }}
      />

      {loadError && !(listFailed && tickets.length === 0) && (
        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[12px] text-red-700 flex items-center justify-between">
          <span>{loadError}</span>
          <button onClick={() => setLoadError(null)} className="text-red-500 hover:text-red-700 font-semibold">Dismiss</button>
        </div>
      )}

      {listFailed && tickets.length === 0 && !loading ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-white px-4 py-10 text-center shadow-sm">
          <p className="text-[13px] font-semibold text-red-700">Couldn't load tickets</p>
          {loadError && <p className="max-w-sm text-[12px] text-gray-500">{loadError}</p>}
          <button
            type="button"
            onClick={() => { void loadTickets(); }}
            className="rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#1e3d8f]"
          >
            Try again
          </button>
        </div>
      ) : (
      /* ── Main three-panel layout ── */
      <div className="flex flex-1 gap-3 min-h-0">

        {/* LEFT: Ticket list */}
        <TicketList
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
          sourceFilter={sourceFilter}
          setSourceFilter={setSourceFilter}
          priorityFilter={priorityFilter}
          setPriorityFilter={setPriorityFilter}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          statusCounts={statusCounts}
        />

        {/* CENTER: Conversation */}
        <div className="flex-1 flex flex-col min-w-0">
          {loading && tickets.length === 0 ? (
            <div className="flex-1 flex items-center justify-center bg-white rounded-xl border border-gray-200 shadow-sm">
              <InlineLoader message="Loading tickets…" />
            </div>
          ) : (
            <TicketConversation
              selectedTicket={selectedTicket}
              showSidebar={showSidebar}
              setShowSidebar={setShowSidebar}
              showTicketMenu={showTicketMenu}
              setShowTicketMenu={setShowTicketMenu}
              updateTicketStatus={updateTicketStatus}
              setShowForwardModal={openForwardModal}
              setReplyText={setReplyText}
              replyText={replyText}
              appendReply={appendReply}
              replyFiles={replyFiles}
              setReplyFiles={setReplyFiles}
              onAttachmentError={setLoadError}
              showPrivateNotes={showPrivateNotes}
              setShowPrivateNotes={setShowPrivateNotes}
              privateNoteText={privateNoteText}
              setPrivateNoteText={setPrivateNoteText}
              addPrivateNote={addPrivateNote}
              generateAiReply={generateAiReply}
              generatingReply={generatingReply}
              messagesEndRef={messagesEndRef}
            />
          )}
        </div>

        {/* RIGHT: Ticket details sidebar */}
        {selectedTicket && (
          <TicketSidebar
            selectedTicket={selectedTicket}
            showSidebar={showSidebar}
            setShowForwardModal={openForwardModal}
          />
        )}
      </div>
      )}

      {/* ── Modals ── */}
      {showCreateModal && (
        <CreateTicketModal
          draft={draft}
          setDraft={setDraft}
          staffMembers={staffMembers}
          files={createFiles}
          onFilesChange={setCreateFiles}
          onAttachmentError={setCreateError}
          submitting={submitting}
          error={createError}
          onClose={() => { setCreateError(null); setShowCreateModal(false); }}
          onSubmit={createTicket}
        />
      )}

      {showForwardModal && selectedTicket && (
        <ForwardTicketModal
          selectedTicket={selectedTicket}
          staffMembers={staffMembers}
          selectedStaffForForward={selectedStaffForForward}
          setSelectedStaffForForward={setSelectedStaffForForward}
          forwardNote={forwardNote}
          setForwardNote={setForwardNote}
          submitting={submitting}
          error={forwardError}
          onClose={handleForwardClose}
          onSubmit={handleForwardSubmit}
        />
      )}
    </div>
  );
};

export default SupportView;
