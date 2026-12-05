import type { ApiNotification } from '../../services/notifications';
import { formatRelativeTime } from '../../utils/relativeTime';

/*
 * Pure list arithmetic for the notifications page: turning API rows into the
 * rows the page renders, and folding a newly fetched page into what is already
 * on screen. Kept apart from the hook that owns the requests so the merge
 * rules can be read (and reasoned about) on their own.
 */

export type NotificationView = ApiNotification & { displayTime: string };

export const toNotificationView = (n: ApiNotification): NotificationView => ({
  ...n,
  displayTime: formatRelativeTime(n.created_at),
});

/** The server lists newest first by `created_at`, with the id as the tiebreak
 *  for rows written in the same moment. True when `a` sorts after `b`. */
const isOlder = (a: ApiNotification, b: ApiNotification): boolean => {
  const at = a.created_at ? Date.parse(a.created_at) : NaN;
  const bt = b.created_at ? Date.parse(b.created_at) : NaN;
  if (Number.isFinite(at) && Number.isFinite(bt) && at !== bt) return at < bt;
  return a.id < b.id;
};

/**
 * Fold a fresh copy of the NEWEST page into the rows already loaded.
 *
 * The fresh page is the truth for the span it covers: new rows appear on top,
 * and a loaded row inside that span that is no longer in it is gone. Rows
 * older than the page — earlier pages the reader loaded, or rows the new
 * arrivals pushed off the first page — are kept, so a background refresh never
 * takes away what "Load older" brought in. `freshHasMore === false` means the
 * page reached the end of the inbox, so nothing older exists to keep.
 */
export function mergeNewestPage(
  loaded: NotificationView[],
  fresh: ApiNotification[],
  freshHasMore: boolean | undefined,
): NotificationView[] {
  const page = fresh.map(toNotificationView);
  if (page.length === 0 || freshHasMore === false) return page;

  const oldestFresh = page[page.length - 1];
  const freshIds = new Set(page.map((n) => n.id));
  const older = loaded
    .filter((n) => !freshIds.has(n.id) && isOlder(n, oldestFresh))
    // Their "5 minutes ago" was worked out when they were fetched.
    .map(toNotificationView);
  return [...page, ...older];
}

/** Append the next (older) page, skipping any row already loaded. */
export function appendOlderPage(loaded: NotificationView[], older: ApiNotification[]): NotificationView[] {
  const loadedIds = new Set(loaded.map((n) => n.id));
  return [...loaded, ...older.filter((n) => !loadedIds.has(n.id)).map(toNotificationView)];
}
