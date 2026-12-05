import React, { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import EmptyState from '../../../../components/common/EmptyState';
import type { AuthSession } from '../../../../services/auth';
import {
  fetchMyPlatformTickets,
  PlatformSupportAuthError,
  replyMyPlatformTicket,
  resolveMyPlatformTicket,
  type PlatformTicket,
  type PlatformTicketStatus,
} from '../../../../services/platformSupport';
import { STATUS_LABELS, categoryLabel, getStatusTone } from '../constants';
import ConversationThread from './ConversationThread';
import ReplyComposer from './ReplyComposer';
import TicketForm from './TicketForm';
import TicketListPanel from './TicketListPanel';

/**
 * The logged-in merchant experience on /help-center/support: their
 * conversation history with Routeit support plus an inline new-request
 * form. Two panes on desktop, stacked on mobile.
 */
const MyTicketsPanel: React.FC<{
  session: AuthSession;
  /** Called instead of rendering an error when the backend rejects the stored
   *  token — the parent recovers the session or drops to the guest form. */
  onSessionExpired?: () => void;
}> = ({ session, onSessionExpired }) => {
  const [tickets, setTickets] = useState<PlatformTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<PlatformTicketStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);
  // "Mark as solved" is a status change the support team sees — confirm it
  // via the shared ConfirmDialog instead of firing on a single click.
  const [pendingResolveId, setPendingResolveId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMyPlatformTickets()
      .then((rows) => {
        if (cancelled) return;
        setTickets(rows);
        setSelectedId((current) => current ?? rows[0]?.id ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        // A dead apex token must not brick this page — it is a public support
        // entry point. Hand it back to the parent, which re-mints the session
        // from the SSO cookie or falls back to the guest form.
        if (err instanceof PlatformSupportAuthError && onSessionExpired) {
          onSessionExpired();
          return;
        }
        setLoadError(err instanceof Error ? err.message : 'Failed to load your tickets');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = useMemo(
    () => tickets.find((ticket) => ticket.id === selectedId) ?? null,
    [tickets, selectedId],
  );

  // Replace in place (or prepend when new), then restore the server's
  // last_message_at ordering — a status-only change like "mark as
  // solved" must not bump a ticket to the top of the list.
  const upsertTicket = (ticket: PlatformTicket) => {
    setTickets((current) => {
      const index = current.findIndex((row) => row.id === ticket.id);
      const next = index === -1 ? [ticket, ...current] : current.map((row, i) => (i === index ? ticket : row));
      return [...next].sort(
        (a, b) => new Date(b.last_message_at ?? 0).getTime() - new Date(a.last_message_at ?? 0).getTime(),
      );
    });
  };

  const handleCreated = (ticket: PlatformTicket | null) => {
    setShowForm(false);
    if (ticket) {
      upsertTicket(ticket);
      setSelectedId(ticket.id);
    }
  };

  // Original resolve mutation — runs only after the ConfirmDialog.
  const performResolve = (id: number) => {
    setResolvingId(id);
    setResolveError(null);
    resolveMyPlatformTicket(id)
      .then(upsertTicket)
      .catch((err) => setResolveError(err instanceof Error ? err.message : 'Failed to mark as solved'))
      .finally(() => setResolvingId((current) => (current === id ? null : current)));
  };

  if (loading) {
    return (
      <div className="rounded-[24px] border border-slate-100 bg-white p-10 text-center shadow-sm">
        <p className="text-sm font-semibold text-slate-400">Loading your tickets…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-[24px] border border-red-100 bg-red-50 p-10 text-center shadow-sm">
        <p className="text-sm font-semibold text-red-600">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">My tickets</h2>
          {/* Single dynamic text node, opted out of the runtime normalizer so
              the tenant/person name keeps its capitalization. */}
          <p data-no-sentence-case="true" className="text-[13px] font-medium text-slate-400">
            {`Conversations between ${session.tenant?.name || session.user.name} and Routeit support.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((value) => !value)}
          className="rounded-[15px] bg-brand-gradient px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:opacity-90"
        >
          {showForm ? 'Back to tickets' : 'New ticket'}
        </button>
      </div>

      {showForm ? (
        <div className="rounded-[24px] border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
          <TicketForm
            initialName={session.user.name || ''}
            initialEmail={session.user.email || ''}
            lockIdentity
            onSubmitted={handleCreated}
            onCancel={() => setShowForm(false)}
          />
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-[24px] border border-slate-100 bg-white p-10 shadow-sm">
          <EmptyState
            message="No tickets yet"
            hint="Use the new ticket button to start a conversation with Routeit support."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
          <div className="rounded-[24px] border border-slate-100 bg-white p-4 shadow-sm lg:h-[620px]">
            <TicketListPanel
              tickets={tickets}
              selectedId={selectedId}
              onSelect={(id) => {
                setSelectedId(id);
                setResolveError(null);
              }}
              statusFilter={statusFilter}
              onStatusFilter={setStatusFilter}
              search={search}
              onSearch={setSearch}
            />
          </div>
          <div className="flex flex-col rounded-[24px] border border-slate-100 bg-white shadow-sm lg:h-[620px]">
            {selected ? (
              <>
                <div className="border-b border-slate-100 px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p data-no-sentence-case="true" className="truncate text-[15px] font-bold text-slate-900">{selected.subject}</p>
                      <p data-no-sentence-case="true" className="text-[11px] font-medium text-slate-400">
                        <span className="font-mono">{selected.ticket_number}</span>
                        {` · ${categoryLabel(selected.category)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {selected.status !== 'resolved' && selected.status !== 'closed' && (
                        <button
                          type="button"
                          disabled={resolvingId === selected.id}
                          onClick={() => setPendingResolveId(selected.id)}
                          className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {resolvingId === selected.id ? 'Marking…' : 'Mark as solved'}
                        </button>
                      )}
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${getStatusTone(selected.status)}`}>
                        {STATUS_LABELS[selected.status]}
                      </span>
                    </div>
                  </div>
                  {resolveError && (
                    <p className="mt-2 text-[12px] font-semibold text-red-600">{resolveError}</p>
                  )}
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/50 px-6 py-5">
                  <ConversationThread ticket={selected} />
                </div>
                <div className="border-t border-slate-100 px-6 py-4">
                  <ReplyComposer
                    key={selected.id}
                    closed={selected.status === 'closed'}
                    onSend={async (text, images) => {
                      const updated = await replyMyPlatformTicket(selected.id, text, images);
                      upsertTicket(updated);
                    }}
                  />
                </div>
              </>
            ) : (
              <EmptyState message="Select a ticket" hint="Pick a conversation from the list to read it." />
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingResolveId !== null}
        title="Mark this ticket as solved?"
        message="The support team sees it as resolved. You can still reply here if you need more help."
        confirmLabel="Mark as solved"
        variant="primary"
        onConfirm={() => {
          const id = pendingResolveId;
          setPendingResolveId(null);
          if (id !== null) performResolve(id);
        }}
        onCancel={() => setPendingResolveId(null)}
      />
    </div>
  );
};

export default MyTicketsPanel;
