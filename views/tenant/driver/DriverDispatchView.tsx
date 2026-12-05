import React, { useCallback, useEffect, useState } from 'react';
import { fetchMyDispatchThreads, type ConversationSummary } from '../../../services/conversations';
import { orderStatusBadge, orderStatusLabel } from '../../../services/orderStatus';
import { formatRelativeTime } from '../../../utils/relativeTime';
import { getAuthSession } from '../../../services/auth';
import EmptyState from '../../../components/common/EmptyState';
import ChatPanel from '../chat/ChatPanel';
import { announceDispatchUnread } from './hooks/useDispatchUnreadCount';

/*
 * Driver "Messages" page (the route is still `/dispatch`) — every merchant ↔
 * driver conversation is scoped to an order, so this page lists the driver's
 * per-order dispatch threads (order number, status, preview, unread badge).
 * The API only returns a thread once it holds a message, so a row always has
 * something to preview. Picking one opens that order's ChatPanel. 15s refresh
 * while the list is visible, paused while a thread is open (ChatPanel owns
 * its own 3s poll), refetched on chat close.
 */

const LIST_POLL_MS = 15_000;

const DriverDispatchView: React.FC = () => {
  const [threads, setThreads] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ConversationSummary | null>(null);
  /** Finished orders' chats auto-archive out of this inbox; the toggle flips
   *  to the archive, where every old thread stays fully readable. */
  const [showArchived, setShowArchived] = useState(false);
  const [archivedCount, setArchivedCount] = useState(0);

  // The counterpart is the merchant/store (the dispatcher). Use the tenant name
  // from the session for the header; fall back to "Dispatch" when absent.
  const storeName = getAuthSession()?.tenant?.name?.trim() || 'Dispatch';

  const load = useCallback(async () => {
    try {
      const data = await fetchMyDispatchThreads(showArchived);
      setThreads(data.conversations);
      setArchivedCount(data.archived_count);
      setError(null);
      // Hand the sidebar badge the figure just read, so it drops as soon as a
      // chat is closed. The archive's own total is not what the badge counts.
      if (!showArchived) announceDispatchUnread(Number(data.unread_total) || 0);
    } catch {
      setError('Could not load conversations. Please try again.');
    }
  }, [showArchived]);

  useEffect(() => {
    if (selected) return;
    void load();
    const interval = window.setInterval(() => { void load(); }, LIST_POLL_MS);
    return () => window.clearInterval(interval);
  }, [load, selected]);

  return (
    <div className="dashboard-page space-y-4 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-[18px] font-bold text-gray-900">Messages</h1>
          <p className="text-[12px] text-gray-500 mt-0.5">
            {showArchived ? 'Archived chats — orders that are finished.' : 'Chat with your dispatch team about a delivery.'}
          </p>
        </div>
        {/* Chats for finished orders auto-archive; the archive stays one tap
            away and every old message remains readable. */}
        {(showArchived || archivedCount > 0) && (
          <button
            type="button"
            onClick={() => { setThreads(null); setShowArchived((v) => !v); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-gray-50"
          >
            {showArchived ? (
              <>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to active chats
              </>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                </svg>
                Show archived ({archivedCount})
              </>
            )}
          </button>
        )}
      </div>

      {/* Thread list */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {threads === null && !error ? (
          <div className="text-[12px] text-gray-400 text-center py-10">Loading conversations…</div>
        ) : error ? (
          <div className="text-[12px] text-rose-600 text-center py-10">{error}</div>
        ) : threads !== null && threads.length === 0 ? (
          <EmptyState
            className="py-10"
            message={showArchived ? 'No archived chats yet.' : 'No messages yet'}
            hint={showArchived
              ? 'Chats move here once their order is delivered, failed, or cancelled.'
              : 'Open a delivery and choose Message dispatch to start a chat.'}
          />
        ) : (
          <ul className="divide-y divide-gray-100">
            {(threads ?? []).map((t) => {
              const badge = orderStatusBadge(t.order_status);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(t)}
                    className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12px] font-semibold text-gray-900 truncate">
                        {t.order_number
                          ? `Order ${t.order_number.startsWith('#') ? t.order_number : `#${t.order_number}`}`
                          : `Order #${t.order_id}`}
                      </p>
                      <span className="flex items-center gap-2 flex-shrink-0">
                        {t.unread_count > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                            {t.unread_count > 9 ? '9+' : t.unread_count}
                          </span>
                        )}
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold ${badge.bg} ${badge.text}`}>
                          {t.is_closed ? 'Closed' : orderStatusLabel(t.order_status)}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      {/* Every listed thread has a message; an empty preview
                          (a blank or unsupported message) renders as nothing
                          rather than claiming the chat is empty. */}
                      <p className={`min-w-0 text-[11px] truncate ${t.unread_count > 0 ? 'text-gray-700 font-medium' : 'text-gray-500'}`}>
                        {t.last_message_preview?.trim() || null}
                      </p>
                      {t.last_message_at && (
                        <p className="text-[10px] text-gray-400 flex-shrink-0">{formatRelativeTime(t.last_message_at)}</p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {selected && (
        <ChatPanel
          role="driver"
          thread="dispatch"
          orderId={selected.order_id}
          counterpartName={storeName}
          counterpartRole="Dispatcher"
          orderNumber={selected.order_number ?? undefined}
          layout="side"
          onClose={() => { setSelected(null); void load(); }}
        />
      )}
    </div>
  );
};

export default DriverDispatchView;
