import React, { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../../components/common/SEO';
import { forgetLocalAuthSession, getAuthSession, trySsoExchange, type AuthSession } from '../../../services/auth';
import type { PlatformTicket } from '../../../services/platformSupport';
import MyTicketsPanel from './components/MyTicketsPanel';
import TicketForm from './components/TicketForm';

/**
 * /help-center/support — the platform support entry point (apex domain).
 * Logged-in merchants see their ticket history with Routeit support;
 * everyone else gets the guest form and follows the conversation via
 * the magic link we email them.
 *
 * This page is PUBLIC, so a stale apex session must never be able to break
 * it. The apex origin keeps its own `merchant_owner` token in localStorage
 * and never re-validates it, so a token revoked elsewhere (logout on another
 * device, the one-session-per-device sweep) used to leave the whole page as
 * a red "Unauthenticated." card with no way forward. When the ticket list
 * reports that, we drop the dead session, try once to re-mint it from the
 * shared `.routeit.live` SSO cookie, and otherwise fall back to the guest
 * form so the visitor can still reach support.
 */
const HelpSupportView: React.FC = () => {
  const [session, setSession] = useState<AuthSession | null>(() => getAuthSession());
  const [sessionExpired, setSessionExpired] = useState(false);
  // Bumping the key remounts the panel so it refetches with the new token.
  const [panelKey, setPanelKey] = useState(0);
  const recoveryAttempted = useRef(false);
  const isMerchant = session?.actorType === 'merchant_owner';
  const [submitted, setSubmitted] = useState<{ ticket: PlatformTicket | null; email: string } | null>(null);

  const handleSessionExpired = useCallback(() => {
    // The token is provably dead — clear it locally only (no logout broadcast:
    // the merchant's dashboard origin may hold a perfectly valid session).
    forgetLocalAuthSession();
    const dropToGuest = () => {
      setSession(null);
      setSessionExpired(true);
    };
    if (recoveryAttempted.current) {
      dropToGuest();
      return;
    }
    recoveryAttempted.current = true;
    void trySsoExchange('platform').then((recovered) => {
      const next = recovered ? getAuthSession() : null;
      if (next?.actorType === 'merchant_owner') {
        setSession(next);
        setPanelKey((value) => value + 1);
        return;
      }
      dropToGuest();
    }).catch(dropToGuest);
  }, []);

  return (
    <div className="min-h-screen bg-white pt-8 pb-16">
      <SEO
        title="Contact support | Routeit"
        description="Contact the Routeit support team — report a bug, ask a question, or request a feature. We reply by email and you can follow the conversation online."
        keywords="Routeit support, contact support, report a bug, delivery software help"
      />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {isMerchant && session ? (
          <MyTicketsPanel key={panelKey} session={session} onSessionExpired={handleSessionExpired} />
        ) : submitted ? (
          <div className="mx-auto max-w-2xl rounded-[24px] border border-slate-100 bg-white p-8 text-center shadow-sm sm:p-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
              <svg className="h-7 w-7 text-emerald-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900">Request received</h2>
            {submitted.ticket && (
              <p className="mt-2 text-sm font-medium text-slate-500">
                Your ticket number is <span data-no-sentence-case="true" className="font-mono font-bold text-slate-700">{submitted.ticket.ticket_number}</span>.
              </p>
            )}
            <p className="mt-2 text-sm font-medium leading-relaxed text-slate-500">
              We emailed a private link to <span className="font-bold text-slate-700">{submitted.email}</span> where you
              can follow replies and respond. Keep that email — the link is your access to this conversation.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setSubmitted(null)}
                className="rounded-[15px] border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
              >
                Send another request
              </button>
              <Link
                to="/help-center"
                className="rounded-[15px] bg-brand-gradient px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:opacity-90"
              >
                Back to help center
              </Link>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl">
            {sessionExpired && (
              <div className="mb-6 rounded-[15px] border border-amber-100 bg-amber-50 px-4 py-3">
                <p className="text-[13px] font-semibold text-amber-800">
                  Your session expired, so we couldn't load your ticket history.{' '}
                  <Link to="/login" className="underline">Sign in</Link> to see it again — or send a new request below and
                  we'll email you a private link to the conversation.
                </p>
              </div>
            )}
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-['Space_Grotesk']">
                Contact <span className="text-brand-gradient">Routeit support</span>
              </h1>
              <p className="mt-1.5 text-sm font-medium text-slate-500">
                Report a bug, ask a question, or share an idea — we reply by email.
              </p>
            </div>
            <div className="relative rounded-[24px] border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
              <TicketForm onSubmitted={(ticket, email) => setSubmitted({ ticket, email })} />
            </div>
            <p className="mt-4 text-center text-[12px] font-medium text-slate-400">
              Already have a ticket? Open the private link from your confirmation email to view replies.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default HelpSupportView;
