import { useCallback, useEffect, useState } from 'react';
import { fetchMyDispatchThreads } from '../../../../services/conversations';
import { useLiveRefresh } from '../../../../utils/useLiveRefresh';

/** Fired by the Messages page after each list load, carrying the unread total
 *  it just read, so the sidebar badge follows the page instead of lagging a
 *  poll behind it (most visibly when a chat is closed after being read). */
export const DRIVER_MESSAGES_UNREAD_EVENT = 'routeit-driver-messages-unread';

/** How often the sidebar re-reads the unread total. A dispatcher's message is
 *  usually about the delivery in the driver's hands right now, so the badge
 *  keeps the same pace as the Messages list itself. */
const MESSAGES_UNREAD_POLL_MS = 15_000;

export const announceDispatchUnread = (unreadTotal: number): void => {
  window.dispatchEvent(new CustomEvent<number>(DRIVER_MESSAGES_UNREAD_EVENT, { detail: unreadTotal }));
};

/**
 * Unread messages across the driver's dispatch chats — the number on the
 * "Messages" sidebar item. Polls while the tab is visible, refreshes on
 * return, and takes the figure straight from the Messages page when that page
 * has a fresher one.
 */
export function useDispatchUnreadCount(): number {
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const { unread_total } = await fetchMyDispatchThreads();
      setCount(Number(unread_total) || 0);
    } catch {
      /* keep the last figure; the next tick retries */
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useLiveRefresh(() => { void refresh(); }, MESSAGES_UNREAD_POLL_MS);

  useEffect(() => {
    const onUnread = (event: Event) => {
      const detail = (event as CustomEvent<number>).detail;
      if (typeof detail === 'number') setCount(Math.max(0, detail));
    };
    window.addEventListener(DRIVER_MESSAGES_UNREAD_EVENT, onUnread);
    return () => window.removeEventListener(DRIVER_MESSAGES_UNREAD_EVENT, onUnread);
  }, []);

  return count;
}
