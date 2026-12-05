import React, { useCallback, useEffect, useRef, useState } from 'react';
import { fetchConversation, fetchOrderDispatchConversation, fetchPublicConversation } from '../../../services/conversations';
import { logCallAttempt } from '../../../services/callLog';
import { getAuthSession } from '../../../services/auth';
import ChatPanel, { type ChatPanelRole, type ChatPanelThread } from './ChatPanel';

/*
 * Audit — Shared Call + Message row
 *   One component drives both the driver-side and customer-side Call/Message
 *   affordances. Owns:
 *     - `tel:` dial + call-log persistence
 *     - opening the ChatPanel (side drawer on sm+ / overlay on mobile)
 *     - unread-count polling while the panel is closed
 *
 *   `variant="compact"` renders small outlined pill buttons — dense rows.
 *   `variant="prominent"` matches the Driver card in the customer module:
 *     a 2-column grid with a filled blue Call button and an outlined white
 *     Message button. Use this in detail cards.
 */

type Variant = 'compact' | 'prominent';

interface Props {
  orderId: number;
  role: ChatPanelRole;
  /** Which of the order's two threads Message opens — the customer ↔ driver
   *  chat (default) or the merchant ↔ driver dispatch thread. */
  thread?: ChatPanelThread;
  phoneNumber: string | null | undefined;
  counterpartName: string;
  orderNumber?: string;
  trackingToken?: string;
  calleeRole: 'driver' | 'customer' | 'merchant';
  mobileOverlay?: boolean;
  avatarUrl?: string | null;
  variant?: Variant;
  /** When true, the Message button is hidden (e.g. when chat is closed post-delivery and only a read-only history would render). */
  disableMessage?: boolean;
}

const UNREAD_POLL_MS = 15_000;

const PhoneIcon: React.FC<{ className?: string; strokeWidth?: number }> = ({ className, strokeWidth = 2 }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a2 2 0 011.9 1.37l1.12 3.35a2 2 0 01-.45 2.05l-1.5 1.5a16 16 0 006.36 6.36l1.5-1.5a2 2 0 012.05-.45l3.35 1.12A2 2 0 0121 15.72V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
  </svg>
);

const ChatIcon: React.FC<{ className?: string; strokeWidth?: number }> = ({ className, strokeWidth = 2 }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.87 9.87 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
  </svg>
);

const CallAndChatActions: React.FC<Props> = ({
  orderId,
  role,
  thread = 'customer',
  phoneNumber,
  counterpartName,
  orderNumber,
  trackingToken,
  calleeRole,
  mobileOverlay,
  avatarUrl,
  variant = 'compact',
  disableMessage = false,
}) => {
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState<number>(0);
  const pollHandle = useRef<number | null>(null);

  // The public tracking page mounts this for guests who arrived via a
  // tracking link with no auth session. Reading the thread is token-authorized,
  // but the backend requires a logged-in user to SEND — a guest write is
  // rejected with 401 "Log in to send messages". Call/Message are therefore
  // shown only to authenticated users (logged-in customer, driver, merchant):
  // when there is no session token we render nothing at all rather than a
  // dead-end affordance. Every authenticated surface (driver card, merchant)
  // always has a session token, so `locked` is false there and the buttons
  // render normally. Read once at mount — login navigates away and remounts.
  const [locked] = useState(() => !getAuthSession()?.token);

  const fetchUnread = useCallback(async () => {
    try {
      // Dispatch threads poll the order's merchant ↔ driver conversation; the
      // customer thread is polled per role (token-authorized for guests).
      const convo = thread === 'dispatch'
        ? await fetchOrderDispatchConversation(orderId)
        : role === 'driver'
          ? await fetchConversation(orderId)
          : trackingToken
            ? await fetchPublicConversation(orderId, trackingToken)
            : await fetchConversation(orderId);
      if (convo) setUnread(convo.unread_count ?? 0);
    } catch {
      /* silent — the badge is non-essential */
    }
  }, [orderId, role, thread, trackingToken]);

  useEffect(() => {
    if (chatOpen || disableMessage || locked) {
      setUnread(0);
      if (pollHandle.current !== null) {
        window.clearInterval(pollHandle.current);
        pollHandle.current = null;
      }
      return;
    }
    void fetchUnread();
    pollHandle.current = window.setInterval(() => { void fetchUnread(); }, UNREAD_POLL_MS);
    return () => {
      if (pollHandle.current !== null) window.clearInterval(pollHandle.current);
      pollHandle.current = null;
    };
  }, [chatOpen, fetchUnread, disableMessage, locked]);

  const handleCall = () => {
    if (!phoneNumber) return;
    void logCallAttempt({
      order_id: orderId,
      callee_role: calleeRole,
      phone_number: phoneNumber,
      channel: 'tel',
      tracking_token: trackingToken,
    });
    window.location.href = `tel:${phoneNumber}`;
  };

  const callDisabled = !phoneNumber;

  /* ─────────────── Guest (no session) ───────────────
     Call/Message are authenticated-only. With no session the backend rejects
     any send with 401 and the driver phone is never surfaced publicly, so we
     render nothing rather than a dead-end affordance. The only guest surface
     is the public tracking page; every authenticated surface always has a
     session token, so this branch never fires there. */
  if (locked) return null;

  /* ─────────────── Compact variant ─────────────── */
  if (variant === 'compact') {
    return (
      <>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCall}
            disabled={callDisabled}
            title={callDisabled ? 'No phone number available' : `Call ${counterpartName}`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
              callDisabled
                ? 'border-gray-200 text-gray-300 cursor-not-allowed'
                : 'border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <PhoneIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            Call
          </button>

          {!disableMessage && (
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              <ChatIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              Message
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>
          )}
        </div>

        {chatOpen && (
          <ChatPanel
            orderId={orderId}
            role={role}
            thread={thread}
            trackingToken={trackingToken}
            counterpartName={counterpartName}
            orderNumber={orderNumber}
            avatarUrl={avatarUrl}
            layout={mobileOverlay ? 'overlay' : 'side'}
            onClose={() => setChatOpen(false)}
          />
        )}
      </>
    );
  }

  /* ─────────────── Prominent variant ─────────────── */
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleCall}
          disabled={callDisabled}
          title={callDisabled ? 'No phone number available' : `Call ${counterpartName}`}
          className={`inline-flex items-center justify-center gap-1.5 py-2 text-[12px] font-semibold rounded-lg transition-colors ${
            callDisabled
              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
              : 'bg-[#2548AB] text-white hover:bg-[#1e3d8f]'
          }`}
        >
          <PhoneIcon className="w-3.5 h-3.5" strokeWidth={2.25} />
          Call
        </button>

        <button
          type="button"
          onClick={() => setChatOpen(true)}
          disabled={disableMessage}
          className={`relative inline-flex items-center justify-center gap-1.5 py-2 text-[12px] font-semibold rounded-lg border transition-colors ${
            disableMessage
              ? 'border-gray-200 text-gray-300 cursor-not-allowed'
              : 'border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          <ChatIcon className="w-3.5 h-3.5" strokeWidth={2.25} />
          Message
          {unread > 0 && !disableMessage && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      </div>

      {chatOpen && (
        <ChatPanel
          orderId={orderId}
          role={role}
          thread={thread}
          trackingToken={trackingToken}
          counterpartName={counterpartName}
          orderNumber={orderNumber}
          avatarUrl={avatarUrl}
          layout={mobileOverlay ? 'overlay' : 'side'}
          onClose={() => setChatOpen(false)}
        />
      )}
    </>
  );
};

export default CallAndChatActions;
