import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import { fetchOrderDispatchConversation } from '../../../../../../services/conversations';
import { getAuthSession } from '../../../../../../services/auth';
import ChatPanel from '../../../../chat/ChatPanel';

/*
 * "Message dispatch" section in the driver's delivery detail panel — opens
 * THIS order's merchant ↔ driver dispatch thread, the counterpart of the
 * Message button the merchant has on the order modal's driver card. Sits
 * beside (not inside) CustomerCard so the customer chat and the dispatch
 * chat stay visibly separate threads. Unread badge polls every 15s while
 * the panel is closed; ChatPanel owns its own 3s poll once open.
 */

const UNREAD_POLL_MS = 15_000;

interface Props {
  orderId: number;
  orderNumber?: string;
}

const MessageDispatchButton: React.FC<Props> = ({ orderId, orderNumber }) => {
  const { t } = useTranslator();
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const pollHandle = useRef<number | null>(null);

  const storeName = getAuthSession()?.tenant?.name?.trim() || 'Dispatch';

  const fetchUnread = useCallback(async () => {
    try {
      const convo = await fetchOrderDispatchConversation(orderId);
      if (convo) setUnread(convo.unread_count ?? 0);
    } catch {
      /* silent — the badge is non-essential */
    }
  }, [orderId]);

  useEffect(() => {
    if (chatOpen) {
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
  }, [chatOpen, fetchUnread]);

  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-[13px] font-semibold text-gray-900 dark:text-white">{t('driver.dispatch.title')}</h4>
      </div>
      <button
        type="button"
        onClick={() => setChatOpen(true)}
        className="relative w-full inline-flex items-center justify-center gap-1.5 py-2 text-[12px] font-semibold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.87 9.87 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
        {t('driver.dispatch.message')}
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      <p className="mt-1.5 text-[10px] text-gray-400">{t('driver.dispatch.hint')}</p>

      {chatOpen && (
        <ChatPanel
          role="driver"
          thread="dispatch"
          orderId={orderId}
          counterpartName={storeName}
          orderNumber={orderNumber}
          layout="overlay"
          onClose={() => { setChatOpen(false); void fetchUnread(); }}
        />
      )}
    </div>
  );
};

export default MessageDispatchButton;
