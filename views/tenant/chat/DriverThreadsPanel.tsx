import React, { useCallback, useEffect, useState } from 'react';
import { fetchDriverOrderThreads, type ConversationSummary } from '../../../services/conversations';
import { orderStatusBadge, orderStatusLabel } from '../../../services/orderStatus';
import { formatRelativeTime } from '../../../utils/relativeTime';
import EmptyState from '../../../components/common/EmptyState';
import ChatPanel from './ChatPanel';
import ChatAvatar from './ChatAvatar';

/*
 * Audit — Merchant driver-chat list
 *   Opened from the driver detail page's "Message driver" button. Every
 *   merchant ↔ driver conversation is scoped to an order, so this drawer
 *   lists the driver's per-order dispatch threads (order number, status,
 *   preview, unread badge); picking one opens that order's ChatPanel stacked
 *   above the list. 15s refresh while the list is visible, paused while a
 *   thread is open (ChatPanel owns its own 3s poll), refetched on chat close
 *   so read/unread state is current.
 */

const LIST_POLL_MS = 15_000;

interface Props {
  driverId: number;
  driverName: string;
  avatarUrl?: string | null;
  onClose: () => void;
}

const DriverThreadsPanel: React.FC<Props> = ({ driverId, driverName, avatarUrl, onClose }) => {
  const [threads, setThreads] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ConversationSummary | null>(null);
  /** Finished orders' chats auto-archive out of this list (a tenant can hold
   *  thousands); this flips the drawer to the archive, still fully readable. */
  const [showArchived, setShowArchived] = useState(false);
  const [archivedCount, setArchivedCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const { conversations, archived_count } = await fetchDriverOrderThreads(driverId, showArchived);
      setThreads(conversations);
      setArchivedCount(archived_count);
      setError(null);
    } catch {
      setError('Could not load conversations. Please try again.');
    }
  }, [driverId, showArchived]);

  useEffect(() => {
    if (selected) return;
    void load();
    const interval = window.setInterval(() => { void load(); }, LIST_POLL_MS);
    return () => window.clearInterval(interval);
  }, [load, selected]);

  return (
    <>
      <div className="fixed inset-0 z-[70] bg-black/30" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 z-[80] w-full sm:w-[420px] bg-white shadow-2xl flex flex-col border-l border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <div className="flex items-center gap-3 min-w-0">
            <ChatAvatar name={driverName} avatarUrl={avatarUrl} />
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-gray-900 truncate" data-no-sentence-case="true">{driverName}</p>
              <p className="text-[11px] text-gray-500 truncate">{showArchived ? 'Archived order chats' : 'Order chats'}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1"
            aria-label="Close chat list"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Active ↔ archived switch. Chats for finished orders auto-archive
            so the drawer only lists what's in motion; the archive stays one
            tap away and every old message remains readable. */}
        {(showArchived || archivedCount > 0) && (
          <div className="px-4 py-2 border-b border-gray-100 bg-gray-50/60">
            <button
              type="button"
              onClick={() => { setThreads(null); setShowArchived((v) => !v); }}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2548AB] hover:underline"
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
          </div>
        )}

        {/* Thread list */}
        <div className="flex-1 overflow-y-auto">
          {threads === null && !error ? (
            <div className="text-[12px] text-gray-400 text-center py-8">Loading conversations…</div>
          ) : error ? (
            <div className="text-[12px] text-rose-600 text-center py-8">{error}</div>
          ) : threads !== null && threads.length === 0 ? (
            <EmptyState
              message={showArchived ? 'No archived chats yet.' : 'No active order chats with this driver.'}
              hint={showArchived
                ? 'Chats move here once their order is delivered, failed, or cancelled.'
                : 'Open an order and use Message to start one.'}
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
                        <p className={`text-[11px] truncate ${t.unread_count > 0 ? 'text-gray-700 font-medium' : 'text-gray-500'}`}>
                          {t.last_message_preview ?? 'No messages yet'}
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
      </div>

      {selected && (
        <ChatPanel
          role="merchant"
          thread="dispatch"
          orderId={selected.order_id}
          counterpartName={driverName}
          orderNumber={selected.order_number ?? undefined}
          avatarUrl={avatarUrl}
          layout="side"
          onClose={() => { setSelected(null); void load(); }}
        />
      )}
    </>
  );
};

export default DriverThreadsPanel;
