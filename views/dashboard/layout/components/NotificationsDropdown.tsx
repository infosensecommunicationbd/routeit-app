import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { AppNotification } from '../types';
import NotificationTypeIcon from '../../../../components/common/NotificationTypeIcon';
import { followNotificationLink } from '../../../../services/notifications';

export const NotificationsDropdown: React.FC<{
  notifications: AppNotification[];
  /**
   * Authoritative unread total from the API (response.unread_count). When
   * provided it drives the bell dot; otherwise we fall back to counting the
   * unread rows currently loaded. Every layout threads it through — the bell
   * only holds the newest rows, so the computed count goes quiet once the
   * unread ones are further down the inbox.
   */
  unreadCount?: number;
  showNotifications: boolean;
  notifRef: React.RefObject<HTMLDivElement | null>;
  presentation?: 'popover' | 'overlay';
  onToggle: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (id: number) => void;
  onClose: () => void;
  /**
   * Required so a wrong-portal default can't sneak through prop drilling.
   * Every caller (merchant DashboardLayout, CustomerDashboardLayout,
   * DriverDashboardLayout) passes its own portal-scoped path.
   */
  viewAllPath: string;
}> = ({ notifications, unreadCount, showNotifications, notifRef, presentation = 'popover', onToggle, onMarkAllRead, onMarkRead, onClose, viewAllPath }) => {
  const navigate = useNavigate();
  const computedUnread = notifications.filter((n) => n.unread).length;
  const effectiveUnread = unreadCount ?? computedUnread;
  const isOverlay = presentation === 'overlay';

  /**
   * Click-through behaviour: mark the row read, navigate to its link if
   * one is set, then close the dropdown. Rows without a link (purely
   * informational) just mark as read in place.
   */
  const handleItemClick = (n: AppNotification) => {
    onMarkRead(n.id);
    if (n.link) {
      followNotificationLink(n.link, navigate);
      onClose();
    }
  };

  // Shared list body for both presentations (overlay + popover) so the row
  // markup lives in one place. Falls back to an inline empty state when the
  // bell has no notifications rather than rendering a blank scroll area.
  const renderList = () =>
    notifications.length === 0 ? (
      <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-400 dark:bg-slate-700 dark:text-slate-500">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
        </div>
        <p className="mt-3 text-xs font-medium text-gray-500 dark:text-slate-400">No notifications yet</p>
        <p className="mt-0.5 text-[11px] text-gray-400 dark:text-slate-500">You're all caught up</p>
      </div>
    ) : (
      notifications.map((notif) => (
        <div key={notif.id} onClick={() => handleItemClick(notif)} className={`flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-slate-700/50 ${notif.unread ? 'bg-blue-50/40 dark:bg-blue-500/10' : ''}`}>
          <NotificationTypeIcon type={notif.type} size="sm" />
          <div className="min-w-0 flex-1">
            <p className={`text-sm ${notif.unread ? 'font-semibold text-gray-900 dark:text-slate-100' : 'text-gray-600 dark:text-slate-300'}`}>{notif.message}</p>
            <p className="mt-0.5 text-xs text-gray-400 dark:text-slate-500">{notif.time}</p>
          </div>
          {/* Read/unread envelope. Unread → a closed envelope button that
              marks the row read without navigating (the whole-row click does
              both). Read → a muted open envelope that's a static indicator,
              not a control. stopPropagation on the button so it doesn't trigger
              the row's click-through. */}
          {notif.unread ? (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onMarkRead(notif.id); }}
              aria-label="Mark as read"
              title="Mark as read"
              className="mt-0.5 shrink-0 rounded-md p-1 text-gray-400 transition-colors hover:bg-[#2548AB]/10 hover:text-[#2548AB] dark:text-slate-400 dark:hover:bg-blue-500/15 dark:hover:text-blue-300"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </button>
          ) : (
            <span
              aria-label="Read"
              title="Read"
              className="mt-0.5 shrink-0 p-1 text-gray-300 dark:text-slate-600"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 9v.906a2.25 2.25 0 01-1.183 1.981l-6.478 3.488M2.25 9v.906a2.25 2.25 0 001.183 1.981l6.478 3.488m8.839 2.51l-4.66-2.51m0 0l-1.023-.55a2.25 2.25 0 00-2.134 0l-1.022.55m0 0l-4.661 2.51M21.75 19.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V8.844a2.25 2.25 0 011.183-1.98l7.5-4.04a2.25 2.25 0 012.134 0l7.5 4.04a2.25 2.25 0 011.183 1.98V19.5z" />
              </svg>
            </span>
          )}
        </div>
      ))
    );

  return (
    <div className="relative" ref={notifRef}>
      <button
        onClick={onToggle}
        className="relative rounded-lg p-2.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
        aria-label="Notifications"
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {effectiveUnread > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" />}
      </button>

      {showNotifications && (
        isOverlay ? (
          <div className="fixed inset-x-0 top-14 bottom-0 z-50">
            <button
              type="button"
              aria-label="Close notifications"
              onClick={onClose}
              className="absolute inset-0 bg-black/10 backdrop-blur-[1px]"
            />
            <div className="absolute right-4 top-3 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-700 px-4 py-3">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100">Notifications</h3>
                <button onClick={onMarkAllRead} className="dashboard-accent-link text-xs font-semibold transition-colors">Mark all as read</button>
              </div>
              <div className="max-h-[calc(100vh-9rem)] overflow-y-auto">
                {renderList()}
              </div>
              <div className="border-t border-gray-100 dark:border-slate-700 px-4 py-2.5">
                <button onClick={() => { navigate(viewAllPath); onClose(); }} className="dashboard-accent-link w-full text-center text-xs font-semibold transition-colors">View all</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="absolute right-0 mt-1 w-80 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800 shadow-xl z-50">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-700 px-4 py-3">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100">Notifications</h3>
              <button onClick={onMarkAllRead} className="dashboard-accent-link text-xs font-semibold transition-colors">Mark all as read</button>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {renderList()}
            </div>
            <div className="border-t border-gray-100 dark:border-slate-700 px-4 py-2.5">
              <button onClick={() => { navigate(viewAllPath); onClose(); }} className="dashboard-accent-link w-full text-center text-xs font-semibold transition-colors">View all</button>
            </div>
          </div>
        )
      )}
    </div>
  );
};
