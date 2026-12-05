import React from 'react';
import { DIRTY_RING_CLASS } from '../constants';
import type { NotificationsState } from '../types';
import EditingBadge from './EditingBadge';
import UnsavedReminder from './UnsavedReminder';
import ErrorBanner from './ErrorBanner';
import ToggleRow from './ToggleRow';

interface Props {
  notifications: NotificationsState;
  setNotifications: React.Dispatch<React.SetStateAction<NotificationsState>>;
  notificationsDirty: boolean;
  notificationsSaving: boolean;
  notificationsError: string | null;
  handleSaveNotifications: () => void | Promise<void>;
  discardNotifications: () => void;
}

const NotificationsTab: React.FC<Props> = ({
  notifications,
  setNotifications,
  notificationsDirty,
  notificationsSaving,
  notificationsError,
  handleSaveNotifications,
  discardNotifications,
}) => (
  <div className="space-y-6">
    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${notificationsDirty ? DIRTY_RING_CLASS : ''}`}>
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-gray-900">Alerts</h3>
            {notificationsDirty && <EditingBadge />}
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">Choose what you want to be alerted about</p>
        </div>
      </div>
      <div className="p-6 divide-y divide-gray-100">
        <ToggleRow
          title="New job alerts"
          description="Get notified when a new delivery is assigned to you"
          value={notifications.newJob}
          onChange={(v) => setNotifications(n => ({ ...n, newJob: v }))}
        />
        <ToggleRow
          title="Earnings updates"
          description="Weekly payouts and tip notifications"
          value={notifications.earnings}
          onChange={(v) => setNotifications(n => ({ ...n, earnings: v }))}
        />
        <ToggleRow
          title="Customer messages"
          description="Chat messages from customers about active deliveries"
          value={notifications.customerMessages}
          onChange={(v) => setNotifications(n => ({ ...n, customerMessages: v }))}
        />
        <ToggleRow
          title="Promotions and bonuses"
          description="Occasional notifications about bonus opportunities"
          value={notifications.promotions}
          onChange={(v) => setNotifications(n => ({ ...n, promotions: v }))}
        />
        <ToggleRow
          title="System updates"
          description="Important platform announcements and policy changes"
          value={notifications.systemUpdates}
          onChange={(v) => setNotifications(n => ({ ...n, systemUpdates: v }))}
        />
      </div>
    </div>

    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-shadow ${notificationsDirty ? DIRTY_RING_CLASS : ''}`}>
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="text-[13px] font-semibold text-gray-900">Delivery channels</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">How you want to receive these notifications</p>
      </div>
      <div className="p-6 divide-y divide-gray-100">
        <ToggleRow
          title="Push notifications"
          description="Real-time alerts on your mobile device"
          value={notifications.channelPush}
          onChange={(v) => setNotifications(n => ({ ...n, channelPush: v }))}
        />
        <ToggleRow
          title="Email"
          description="Summaries and receipts sent to your email"
          value={notifications.channelEmail}
          onChange={(v) => setNotifications(n => ({ ...n, channelEmail: v }))}
        />
        <ToggleRow
          title="SMS"
          description="Text messages for critical alerts only"
          value={notifications.channelSms}
          onChange={(v) => setNotifications(n => ({ ...n, channelSms: v }))}
        />
      </div>
    </div>

    <div className="space-y-2 pt-2">
      {notificationsError && <ErrorBanner message={notificationsError} />}
      {notificationsDirty && <UnsavedReminder />}
      <div className="flex items-center gap-3">
        <button
          onClick={() => void handleSaveNotifications()}
          disabled={notificationsSaving}
          className="px-6 py-2 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60"
        >
          {notificationsSaving ? 'Saving…' : 'Save'}
        </button>
        {notificationsDirty && (
          <button
            onClick={discardNotifications}
            disabled={notificationsSaving}
            className="px-6 py-2 text-[12px] font-medium text-gray-700 border border-gray-300 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Discard
          </button>
        )}
      </div>
    </div>
  </div>
);

export default NotificationsTab;
