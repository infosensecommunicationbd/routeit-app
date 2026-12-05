import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchConversation,
  fetchOrderDispatchConversation,
  fetchPublicConversation,
  markConversationRead,
  markOrderDispatchRead,
  markPublicConversationRead,
  sendConversationMessage,
  sendOrderDispatchMessage,
  sendPublicConversationMessage,
  type Conversation,
  type ConversationMessage,
} from '../../../services/conversations';
import { formatMerchantTime, parseServerDate } from '../../../utils/date';
import ChatAvatar from './ChatAvatar';

/*
 * Audit — Shared chat panel
 *   One component used by the merchant order modal + driver detail chat list,
 *   the Driver module (deliveries + dispatch), the customer portal, and the
 *   public tracking page. Every thread is order-scoped: `thread` picks the
 *   conversation on the order — 'customer' (customer ↔ driver, default) or
 *   'dispatch' (merchant ↔ driver). Role switches the bubble colors and the
 *   client path (authenticated vs. tracking-token).
 *
 *   Real-time: 3s polling while the panel is open. The polling halts once
 *   the panel is closed and resumes on re-open. The thread is marked read on
 *   open, and again by any poll that finds unread messages while the tab is
 *   on screen — so a message read as it arrives turns "Read" for its sender.
 *   There is no delivery receipt: the server records `read_at` and nothing
 *   earlier, so a sent message says "Sent" until it says "Read".
 */

const POLL_INTERVAL_MS = 3000;

export type ChatPanelRole = 'driver' | 'customer' | 'merchant';
export type ChatPanelThread = 'customer' | 'dispatch';
export type ChatPanelLayout = 'side' | 'overlay';

interface Props {
  /** Every thread is scoped to an order. */
  orderId: number;
  /** Driver-side uses the authenticated endpoints; customer-side public endpoints; merchant always targets dispatch threads. */
  role: ChatPanelRole;
  /** Which of the order's two threads to open — customer ↔ driver (default) or the merchant ↔ driver dispatch thread. */
  thread?: ChatPanelThread;
  /** Customer-side token-scoped requests (public tracking page). Omit for a
   *  logged-in customer inside the portal — the authenticated order-scoped
   *  endpoints are used instead. */
  trackingToken?: string;
  /** Friendly name shown in the header (e.g. the counterpart's name). */
  counterpartName: string;
  /** Who the name belongs to, e.g. "Dispatcher" or "Driver". A workspace name
   *  alone doesn't tell the reader who is on the other end — the dispatch
   *  thread is answered by whichever ops staff picks it up, so the role is the
   *  honest label. Rendered as a chip beside the name. */
  counterpartRole?: string;
  /** Shown under the name (e.g. order number). */
  orderNumber?: string;
  /** Optional avatar URL for the counterpart. */
  avatarUrl?: string | null;
  /** Layout — `side` keeps the list visible on desktop, `overlay` fills mobile. */
  layout?: ChatPanelLayout;
  onClose: () => void;
}

const bubbleStyles = {
  self: 'bg-[#2548AB] text-white rounded-tr-md',
  other: 'bg-white border border-gray-200 text-gray-700 rounded-tl-md shadow-sm',
  system: 'bg-amber-50 text-amber-900 border border-amber-200 text-center',
};

/**
 * Never surface a raw backend error to a chat user. A 500 arrives as
 * "Server error (QueryException). Check the API log for details." (the app's
 * runtime sentence-case pass lowercases it to "queryexception") — that leaked
 * straight into the dispatch chat, top and bottom. Any internal-server
 * signature is swapped for a friendly, actionable line; genuinely user-facing
 * messages (e.g. "This conversation is closed.") pass through unchanged.
 */
const INTERNAL_ERROR_RE = /server error \(|check the api log|queryexception|sqlstate|\bexception\b/i;
function friendlyChatError(err: unknown, fallback: string): string {
  const message = err instanceof Error ? err.message.trim() : '';
  if (!message || INTERNAL_ERROR_RE.test(message)) return fallback;
  return message;
}

const ChatPanel: React.FC<Props> = ({
  orderId,
  role,
  thread = 'customer',
  trackingToken,
  counterpartName,
  counterpartRole,
  orderNumber,
  avatarUrl,
  layout = 'side',
  onClose,
}) => {
  const isDispatch = thread === 'dispatch';
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const fetchOne = useCallback(async (): Promise<Conversation | null> => {
    try {
      const next = isDispatch
        ? await fetchOrderDispatchConversation(orderId)
        : role === 'driver'
          ? await fetchConversation(orderId)
          : trackingToken
            ? await fetchPublicConversation(orderId, trackingToken)
            : await fetchConversation(orderId);
      setConversation(next);
      setError(null);
      return next;
    } catch (err) {
      setError(friendlyChatError(err, 'Could not load messages. Please try again.'));
      return null;
    } finally {
      setLoading(false);
    }
  }, [isDispatch, orderId, role, trackingToken]);

  const markRead = useCallback(async () => {
    try {
      if (isDispatch) {
        await markOrderDispatchRead(orderId);
      } else if (role === 'driver') {
        await markConversationRead(orderId);
      } else if (trackingToken) {
        await markPublicConversationRead(orderId, trackingToken);
      } else {
        await markConversationRead(orderId);
      }
    } catch {
      /* best effort */
    }
  }, [isDispatch, orderId, role, trackingToken]);

  // Initial load + mark-read.
  useEffect(() => {
    setLoading(true);
    void fetchOne().then(() => void markRead());
  }, [fetchOne, markRead]);

  // Polling while the panel is open. A message that arrives while the thread
  // is on screen has been read, so mark it — the mark used to run only when
  // the panel opened, and the sender's "Read" never showed until this side
  // closed the chat and opened it again. Skipped in a hidden tab: nobody is
  // looking, and the first poll after the tab returns marks it then.
  useEffect(() => {
    // One attempt per newest message. If the write is refused, the next poll
    // finds the same unread count, and without this it would ask again every
    // three seconds for as long as the panel stayed open.
    let attemptedFor: number | null = null;
    const interval = window.setInterval(() => {
      void fetchOne().then((next) => {
        if (!next || next.unread_count <= 0 || document.visibilityState !== 'visible') return;
        const newestId = next.messages[next.messages.length - 1]?.id ?? null;
        if (newestId === attemptedFor) return;
        attemptedFor = newestId;
        void markRead();
      });
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [fetchOne, markRead]);

  // Auto-scroll to the bottom when the message list grows.
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [conversation?.messages.length]);

  // Auto-grow textarea.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [draft]);

  const isClosed = Boolean(conversation?.is_closed);
  const canSend = !isClosed && draft.trim().length > 0 && !sending;

  const handleSend = async () => {
    if (!canSend) return;
    setSending(true);
    const content = draft.trim();
    setDraft('');
    try {
      const next = isDispatch
        ? await sendOrderDispatchMessage(orderId, content)
        : role === 'driver'
          ? await sendConversationMessage(orderId, content)
          : trackingToken
            ? await sendPublicConversationMessage(orderId, content, trackingToken)
            : await sendConversationMessage(orderId, content);
      setConversation(next);
    } catch (err) {
      setError(friendlyChatError(err, 'Could not send your message. Please try again.'));
      setDraft(content);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const container =
    layout === 'overlay'
      ? 'fixed inset-0 z-[80] flex flex-col bg-white'
      : 'fixed inset-y-0 right-0 z-[80] w-full sm:w-[420px] bg-white shadow-2xl flex flex-col border-l border-gray-200';

  const messages = conversation?.messages ?? [];
  const lastSelfMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender_role === role) return messages[i];
    }
    return null;
  }, [messages, role]);

  return (
    <>
      {layout === 'side' && (
        <div className="fixed inset-0 z-[70] bg-black/30" />
      )}
      <div className={container}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <div className="flex items-center gap-3 min-w-0">
            <ChatAvatar name={counterpartName} avatarUrl={avatarUrl} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-[13px] font-bold text-gray-900 truncate">{counterpartName}</p>
                {counterpartRole && (
                  <span className="flex-shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-500">
                    {counterpartRole}
                  </span>
                )}
              </div>
              {orderNumber ? (
                <p className="text-[11px] text-gray-500 truncate">
                  Order {orderNumber.startsWith('#') ? orderNumber : `#${orderNumber}`}
                </p>
              ) : (
                <p className="text-[11px] text-gray-500 truncate">{isDispatch ? 'Dispatch' : 'Order chat'}</p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1"
            aria-label="Close chat"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Messages */}
        <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-2 bg-gradient-to-b from-gray-50/50 to-white">
          {loading && !conversation ? (
            <div className="text-[12px] text-gray-400 text-center py-8">Loading messages…</div>
          ) : error && !conversation ? (
            <div className="text-[12px] text-rose-600 text-center py-8">{error}</div>
          ) : messages.length === 0 ? (
            <div className="text-[12px] text-gray-400 text-center py-8">
              {isDispatch
                ? role === 'merchant'
                  ? 'No messages yet. Message the driver about this order.'
                  : 'No messages yet. Message your dispatcher about this order.'
                : role === 'driver'
                  ? 'No messages yet. Say hello to your customer.'
                  : 'No messages yet.'}
            </div>
          ) : (
            messages.map((m: ConversationMessage) => {
              const isSelf = m.sender_role === role;
              const isSystem = m.sender_role === 'system';
              const bubble = isSystem ? bubbleStyles.system : isSelf ? bubbleStyles.self : bubbleStyles.other;
              return (
                <div
                  key={m.id}
                  className={`flex ${isSystem ? 'justify-center' : isSelf ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-[12px] ${bubble}`}>
                    <p className="whitespace-pre-wrap break-words">{m.content}</p>
                    <p className={`text-[10px] mt-1 ${isSystem ? 'text-amber-700' : isSelf ? 'text-white/70' : 'text-gray-500'}`}>
                      {m.created_at ? formatMerchantTime(parseServerDate(m.created_at)) : ''}
                      {isSelf && lastSelfMessage?.id === m.id && (
                        <span className="ml-1.5">
                          {m.read_at ? 'Read' : 'Sent'}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Composer */}
        <div className="border-t border-gray-100 px-4 py-3">
          {isClosed ? (
            <p className="text-[11px] text-gray-500 text-center py-2">
              Delivery completed - chat is now closed.
            </p>
          ) : (
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Write a message…"
                rows={1}
                className="flex-1 resize-none px-3 py-2 text-[12px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]"
              />
              <button
                onClick={() => { void handleSend(); }}
                disabled={!canSend}
                className={`flex-shrink-0 px-4 py-2 text-[12px] font-semibold rounded-lg transition-colors ${
                  canSend ? 'bg-[#2548AB] text-white hover:bg-[#1e3d8f]' : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
              >
                Send
              </button>
            </div>
          )}
          {error && !loading && (
            <p className="mt-2 text-[10px] text-rose-600">{error}</p>
          )}
        </div>
      </div>
    </>
  );
};

export default ChatPanel;
