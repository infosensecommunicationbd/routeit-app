import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import SEO from '../../../components/common/SEO';
import {
  fetchGuestPlatformTicket,
  replyGuestPlatformTicket,
  resolveGuestPlatformTicket,
  type PlatformTicket,
} from '../../../services/platformSupport';
import { STATUS_LABELS, categoryLabel, getStatusTone } from './constants';
import ConversationThread from './components/ConversationThread';
import ReplyComposer from './components/ReplyComposer';

/**
 * /help-center/support/t/:token — the magic-link thread page. The token
 * from the confirmation email is the only credential; no login needed.
 */
const GuestTicketView: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [ticket, setTicket] = useState<PlatformTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  // "Mark as solved" is a status change the support team sees — confirm it
  // via the shared ConfirmDialog instead of firing on a single click.
  const [pendingResolve, setPendingResolve] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Ticket not found');
      setLoading(false);
      return;
    }
    let cancelled = false;
    fetchGuestPlatformTicket(token)
      .then((row) => {
        if (!cancelled) setTicket(row);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Ticket not found');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Original resolve mutation — runs only after the ConfirmDialog.
  const performResolve = () => {
    if (!token) return;
    setResolving(true);
    setResolveError(null);
    resolveGuestPlatformTicket(token)
      .then(setTicket)
      .catch((err) => setResolveError(err instanceof Error ? err.message : 'Failed to mark as solved'))
      .finally(() => setResolving(false));
  };

  return (
    <div className="min-h-screen bg-white pt-8 pb-16">
      <SEO
        title="Your support ticket | Routeit"
        description="Follow your Routeit support conversation — read replies from our team and respond."
        keywords="Routeit support ticket"
      />
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {loading ? (
          <div className="rounded-[24px] border border-slate-100 bg-white p-10 text-center shadow-sm">
            <p className="text-sm font-semibold text-slate-400">Loading your ticket…</p>
          </div>
        ) : error || !ticket ? (
          <div className="rounded-[24px] border border-slate-100 bg-white p-10 shadow-sm">
            <EmptyState
              message="We couldn't find that ticket"
              hint="The link may be incomplete — copy it from your email again, or start a new request."
            />
            <div className="mt-4 text-center">
              <Link
                to="/help-center/support"
                className="rounded-[15px] bg-brand-gradient px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:opacity-90"
              >
                Contact support
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="text-center">
              <span className="inline-flex items-center gap-2 rounded-[15px] border border-cyan-100 bg-cyan-50 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-[#00B7D1]">
                Support ticket
              </span>
              <h1 data-no-sentence-case="true" className="mt-4 text-2xl font-bold tracking-tight text-slate-900 font-['Space_Grotesk'] lg:text-3xl">
                {ticket.subject}
              </h1>
              <p data-no-sentence-case="true" className="mt-2 text-[13px] font-medium text-slate-400">
                <span className="font-mono">{ticket.ticket_number}</span>
                {` · ${categoryLabel(ticket.category)} · `}
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${getStatusTone(ticket.status)}`}>
                  {STATUS_LABELS[ticket.status]}
                </span>
              </p>
              {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                <button
                  type="button"
                  disabled={resolving}
                  onClick={() => setPendingResolve(true)}
                  className="mt-3 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-[12px] font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                >
                  {resolving ? 'Marking…' : 'Mark as solved'}
                </button>
              )}
              {resolveError && (
                <p className="mt-2 text-[12px] font-semibold text-red-600">{resolveError}</p>
              )}
            </div>

            <div className="rounded-[24px] border border-slate-100 bg-slate-50/50 p-5 shadow-sm sm:p-6">
              <ConversationThread ticket={ticket} />
            </div>

            <div className="rounded-[24px] border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
              <ReplyComposer
                closed={ticket.status === 'closed'}
                onSend={async (text, images) => {
                  if (!token) return;
                  const updated = await replyGuestPlatformTicket(token, text, images);
                  setTicket(updated);
                }}
              />
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingResolve}
        title="Mark this ticket as solved?"
        message="The support team sees it as resolved. You can still reply here if you need more help."
        confirmLabel="Mark as solved"
        variant="primary"
        onConfirm={() => {
          setPendingResolve(false);
          performResolve();
        }}
        onCancel={() => setPendingResolve(false)}
      />
    </div>
  );
};

export default GuestTicketView;
