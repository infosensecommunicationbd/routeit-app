import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { followNotificationLink } from '../../services/notifications';
import EmptyState from '../common/EmptyState';
import InlineLoader from '../common/InlineLoader';
import NotificationTypeIcon from '../common/NotificationTypeIcon';
import type { NotificationView } from './notificationsInbox';
import { useNotificationsInbox } from './useNotificationsInbox';

/*
 * Full-page notification center. Used by all three actor surfaces — merchant
 * /dashboard/notifications, driver /dashboard/notifications (tenant), and the
 * customer equivalent — because the underlying API is the same one (recipient
 * = $request->user()). Filter chips are derived from the actual rows so the
 * page only shows tabs that have data. The requests, paging and mark-read
 * state live in `useNotificationsInbox`.
 */

const FRIENDLY_TYPE_LABELS: Record<string, string> = {
  document_review_required: 'Document review',
  document_verified:        'Document verified',
  document_rejected:        'Document rejected',
  order:                    'Order',
  delivery:                 'Delivery',
  payment:                  'Payment',
  driver:                   'Driver',
  customer_created:         'New customer',
  product_created:          'New product',
  support:                  'Support',
  // Driver rows — the same words the driver app puts on these.
  order_assigned:           'Assigned',
  job_offer:                'Delivery offer',
  job_offer_withdrawn:      'Offer withdrawn',
  'driver.tip_received':    'Tip',
  tip_received:             'Tip',
  // A chat message waiting for a driver or a customer.
  chat_message:             'Message',
};

const friendlyType = (type: string) => {
  const known = FRIENDLY_TYPE_LABELS[type];
  if (known) return known;
  // Sentence-case the unknown-type fallback here (was previously relying on a
  // `capitalize` CSS class on the badge). First char up, rest as-is. Dots
  // separate a namespace in some type strings ("driver.tip_received"), so they
  // become spaces too rather than reading "Driver.tip received".
  const words = type.replace(/[._]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    notifications,
    total,
    hasMore,
    unreadCount,
    isLoading,
    isLoadingOlder,
    loadError,
    loadOlder,
    markAllRead,
    markAsRead,
  } = useNotificationsInbox();
  const [activeFilter, setActiveFilter] = useState<string>('all');

  // Build filter chips from the actual rows present, not a static list — old
  // surfaces hard-coded "Orders / Deliveries / Payments / Drivers" and that
  // list got stale as new event types were added (documents, etc.). This
  // way the chips reflect what's actually in the inbox.
  const filters = useMemo(() => {
    const types = new Set<string>(notifications.map((n) => n.type));
    return [
      { key: 'all', label: 'All' },
      ...Array.from(types).map((t) => ({ key: t, label: friendlyType(t) })),
    ];
  }, [notifications]);

  // A background refresh can take away the last row of the type being
  // filtered on, and its chip goes with it. Fall back to "All" rather than
  // strand the page on an empty list with nothing selected.
  const currentFilter = notifications.some((n) => n.type === activeFilter) ? activeFilter : 'all';

  const filteredNotifications = useMemo(() => {
    if (currentFilter === 'all') return notifications;
    return notifications.filter((n) => n.type === currentFilter);
  }, [notifications, currentFilter]);

  const handleClick = (n: NotificationView) => {
    void markAsRead(n.id);
    if (n.link) followNotificationLink(n.link, navigate);
  };

  return (
    <div className="dashboard-page mx-auto max-w-4xl space-y-6 p-6">
      {/* Action buttons */}
      <div className="mb-6 flex items-center gap-3">
        {unreadCount > 0 && (
          <span className="inline-flex items-center rounded-full bg-[#2548AB] px-2.5 py-0.5 text-[11px] font-semibold text-white">
            {unreadCount} unread
          </span>
        )}
        {unreadCount > 0 && (
          <button
            onClick={() => { void markAllRead(); }}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-[12px] font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
            Mark all as read
          </button>
        )}
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] font-medium text-rose-700">{loadError}</div>
      )}

      {/* Filter tabs */}
      {filters.length > 1 && (
        <div className="flex gap-1 rounded-xl bg-gray-100 p-1 overflow-x-auto">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setActiveFilter(f.key)}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-[12px] font-medium transition-colors ${
                currentFilter === f.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {f.label}
              {f.key !== 'all' && (
                <span className="ml-1.5 text-xs text-gray-400">
                  {notifications.filter((n) => n.type === f.key).length}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Notifications list */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        {isLoading && notifications.length === 0 ? (
          <InlineLoader message="Loading notifications…" className="py-16" />
        ) : filteredNotifications.length === 0 ? (
          <EmptyState
            message="No notifications"
            hint="You're all caught up!"
            className="py-16"
            icon={
              <svg className="h-8 w-8 text-gray-300 dark:text-slate-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            }
          />
        ) : (
          <>
          <div className="divide-y divide-gray-100 dark:divide-slate-700">
            {filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                role="button"
                tabIndex={0}
                onClick={() => handleClick(notif)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleClick(notif);
                  }
                }}
                className={`group flex cursor-pointer items-start gap-4 px-5 py-4 transition-colors hover:bg-gray-50 ${
                  notif.unread ? 'bg-blue-50/40' : ''
                }`}
              >
                <NotificationTypeIcon type={notif.type} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className={`text-[12px] ${notif.unread ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                    {notif.title}
                  </p>
                  {notif.body && (
                    <p className="text-[11px] text-gray-500 mt-0.5">{notif.body}</p>
                  )}
                  <div className="mt-1 flex items-center gap-2">
                    <p className="text-xs text-gray-500">{notif.displayTime}</p>
                    <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">
                      {friendlyType(notif.type)}
                    </span>
                  </div>
                </div>
                {/* Read/unread envelope. Unread → a closed envelope button
                    that marks the row read without following its link (the
                    whole-row click does both). Read → a muted open envelope
                    that's a static indicator, not a control. */}
                {notif.unread ? (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); void markAsRead(notif.id); }}
                    aria-label="Mark as read"
                    title="Mark as read"
                    className="mt-0.5 shrink-0 rounded-md p-1 text-gray-400 transition-colors hover:bg-[#2548AB]/10 hover:text-[#2548AB] dark:text-slate-400 dark:hover:bg-blue-500/15 dark:hover:text-blue-300"
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </button>
                ) : (
                  <span
                    aria-label="Read"
                    title="Read"
                    className="mt-0.5 shrink-0 p-1 text-gray-300 dark:text-slate-600"
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 9v.906a2.25 2.25 0 01-1.183 1.981l-6.478 3.488M2.25 9v.906a2.25 2.25 0 001.183 1.981l6.478 3.488m8.839 2.51l-4.66-2.51m0 0l-1.023-.55a2.25 2.25 0 00-2.134 0l-1.022.55m0 0l-4.661 2.51M21.75 19.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V8.844a2.25 2.25 0 011.183-1.98l7.5-4.04a2.25 2.25 0 012.134 0l7.5 4.04a2.25 2.25 0 011.183 1.98V19.5z" />
                    </svg>
                  </span>
                )}
              </div>
            ))}
          </div>
          {/* The list is one page of the inbox at a time. This fetches the
              next page down — every type, whichever chip is selected, since
              the chips only filter what has been loaded. */}
          {hasMore && (
            <div className="border-t border-gray-100 px-5 py-3 text-center dark:border-slate-700">
              <button
                type="button"
                onClick={() => { void loadOlder(); }}
                disabled={isLoadingOlder}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-[12px] font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoadingOlder ? 'Loading…' : 'Load older notifications'}
              </button>
            </div>
          )}
          </>
        )}
      </div>

      {/* Summary footer — against the server's total, not the rows loaded so
          far, so the reader can tell how much of the inbox is still below. */}
      <p className="text-center text-xs text-gray-400">
        Showing {filteredNotifications.length} of {total} notifications
      </p>
    </div>
  );
};

export default NotificationsPage;
