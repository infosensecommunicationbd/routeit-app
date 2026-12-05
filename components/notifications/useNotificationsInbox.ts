import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notifications';
import { NOTIFICATIONS_POLL_MS, useLiveRefresh } from '../../utils/useLiveRefresh';
import {
  appendOlderPage,
  mergeNewestPage,
  toNotificationView,
  type NotificationView,
} from './notificationsInbox';

/** Rows per request — for the first page, each "Load older" page, and the
 *  newest page the background refresh re-reads. */
const PAGE_SIZE = 50;

interface InboxState {
  /** Every row loaded so far, newest first. */
  rows: NotificationView[];
  /** Rows in the whole inbox per the server; null against an older API. */
  total: number | null;
  /** Whether the server has rows older than the oldest one loaded. */
  olderRemain: boolean;
}

const EMPTY_INBOX: InboxState = { rows: [], total: null, olderRemain: false };

/**
 * Data side of the notifications page: the loaded rows, the server's counts,
 * paging backwards through the inbox, the background refresh, and the
 * optimistic mark-read actions.
 */
export function useNotificationsInbox() {
  const [inbox, setInbox] = useState<InboxState>(EMPTY_INBOX);
  // Authoritative unread total from the API (response.unread_count) — counting
  // the unread rows on screen only sees what has been loaded, so this is seeded
  // from the API and kept in step optimistically.
  const [unreadCount, setUnreadCount] = useState(0);
  // Start in the loading state so the first paint shows the loader rather
  // than flashing the "No notifications" empty state before the fetch lands.
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Bumped when a local change to the list — a mark-read, or loading an older
  // page — starts and again when it settles. A background refresh that
  // overlaps one can come back with the rows as they were before the write,
  // and applying it would flip them back to unread until the next tick — so a
  // refresh that straddles a local change is dropped.
  const localChangeSeqRef = useRef(0);

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetchNotifications(PAGE_SIZE);
      setInbox({
        rows: res.notifications.map(toNotificationView),
        total: res.total ?? null,
        olderRemain: res.has_more === true,
      });
      setUnreadCount(res.unread_count);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load notifications.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // The background refresh: no loader, no error banner, and a failed read
  // leaves the list on screen exactly as it was. It re-reads only the newest
  // page and folds it into what is loaded, so new rows land on top while the
  // older pages — and the reader's place in them — stay put. Rows keep their
  // ids as keys, so the page holds its scroll position across it.
  const refresh = useCallback(async () => {
    const seq = localChangeSeqRef.current;
    try {
      const res = await fetchNotifications(PAGE_SIZE);
      if (seq !== localChangeSeqRef.current) return;
      setInbox((prev) => {
        let rows = mergeNewestPage(prev.rows, res.notifications, res.has_more);
        // Nothing is unread anywhere, so no kept row can be — they were read
        // from another device since their page was loaded.
        if (res.unread_count === 0) rows = rows.map((n) => (n.unread ? { ...n, unread: false } : n));
        // With older rows kept, the fresh page's own `has_more` describes the
        // wrong edge: what matters is what lies beyond the oldest row loaded.
        const keptOlder = rows.length > res.notifications.length;
        return {
          rows,
          total: res.total ?? null,
          olderRemain: keptOlder ? prev.olderRemain : res.has_more === true,
        };
      });
      setUnreadCount(res.unread_count);
      setLoadError(null);
    } catch {
      /* keep what is on screen; the next tick retries */
    }
  }, []);

  // The page used to fetch once on mount, so a notification that arrived
  // while it was open only showed after a manual reload.
  useLiveRefresh(() => { void refresh(); }, NOTIFICATIONS_POLL_MS);

  /** Fetch the page below the oldest row loaded. */
  const loadOlder = async () => {
    const oldest = inbox.rows[inbox.rows.length - 1];
    if (!oldest || isLoadingOlder) return;
    localChangeSeqRef.current += 1;
    setIsLoadingOlder(true);
    setLoadError(null);
    try {
      const res = await fetchNotifications(PAGE_SIZE, oldest.id);
      setInbox((prev) => ({
        rows: appendOlderPage(prev.rows, res.notifications),
        total: res.total ?? prev.total,
        olderRemain: res.has_more === true,
      }));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load older notifications.');
    } finally {
      setIsLoadingOlder(false);
      localChangeSeqRef.current += 1;
    }
  };

  const setUnread = (ids: Set<number>, unread: boolean) =>
    setInbox((prev) => ({
      ...prev,
      rows: prev.rows.map((n) => (ids.has(n.id) && n.unread !== unread ? { ...n, unread } : n)),
    }));

  // Let the header bell drop its badge without waiting for its poll tick. Sent
  // only once the server has the change: the bell answers by re-reading its
  // list, and when this fired before the write that read raced it and could
  // bring the old unread count straight back.
  const announceRead = () => window.dispatchEvent(new Event('routeit-notifications-changed'));

  // Both mark-read actions are optimistic and undo themselves if the write
  // fails. Re-reading the list instead would only cover the newest page, and
  // would leave an older row showing as read when it is not.
  const markAllRead = async () => {
    const unreadIds = new Set(inbox.rows.filter((n) => n.unread).map((n) => n.id));
    const previousCount = unreadCount;
    localChangeSeqRef.current += 1;
    setUnread(unreadIds, false);
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
      announceRead();
    } catch {
      setUnread(unreadIds, true);
      setUnreadCount(previousCount);
    } finally {
      localChangeSeqRef.current += 1;
    }
  };

  const markAsRead = async (id: number) => {
    const wasUnread = inbox.rows.some((n) => n.id === id && n.unread);
    // Already read: nothing to write, and nothing for the bell to re-read.
    if (!wasUnread) return;
    const ids = new Set([id]);
    localChangeSeqRef.current += 1;
    setUnread(ids, false);
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await markNotificationRead(id);
      announceRead();
    } catch {
      setUnread(ids, true);
      setUnreadCount((c) => c + 1);
    } finally {
      localChangeSeqRef.current += 1;
    }
  };

  return {
    notifications: inbox.rows,
    /** Server total, falling back to what is loaded against an older API (and
     *  never below it, so the footer cannot read "Showing 51 of 50"). */
    total: Math.max(inbox.total ?? 0, inbox.rows.length),
    hasMore: inbox.olderRemain,
    unreadCount,
    isLoading,
    isLoadingOlder,
    loadError,
    loadOlder,
    markAllRead,
    markAsRead,
  };
}
