import React from 'react';
import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
  fetchNotificationDestinations,
  type NotificationChannelMatrix,
  type NotificationPreferences,
} from '../../../../services/settings';
import { IconMail, IconBell, IconWhatsApp, IconTelegram } from '../components/Icons';
import { NOTIFICATION_EVENT_KEYS, defaultNotificationPreferences } from '../constants';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';

/** Channel columns, in display order. One meta list drives both the header row
 *  and the body cells, so the labels ("WhatsApp"/"Telegram" — brand-cased, not
 *  CSS-capitalized) and icons stay in sync and the array isn't duplicated. */
const CHANNELS: ReadonlyArray<{
  key: keyof Pick<NotificationPreferences, 'email' | 'push' | 'whatsapp' | 'telegram'>;
  label: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { key: 'email', label: 'Email', Icon: IconMail },
  { key: 'push', label: 'Push', Icon: IconBell },
  { key: 'whatsapp', label: 'WhatsApp', Icon: IconWhatsApp },
  { key: 'telegram', label: 'Telegram', Icon: IconTelegram },
];

/** Display copy per event row. Sentence case per docs/DEVELOPMENT_RULES.md. */
const EVENT_LABELS: Record<(typeof NOTIFICATION_EVENT_KEYS)[number], { label: string; desc: string }> = {
  order_created: { label: 'Order created', desc: 'A new order has been placed' },
  order_status_changed: { label: 'Order status changed', desc: 'Pickup, on the way, delivered, cancelled' },
  payment_received: { label: 'Payment received', desc: 'A customer payment has cleared' },
  driver_assigned: { label: 'Driver assigned', desc: 'A driver accepted or was assigned an order' },
  delivery_failed: { label: 'Delivery failed', desc: 'A delivery attempt failed' },
  refund_issued: { label: 'Refund issued', desc: 'A refund was processed' },
  review_received: { label: 'Review received', desc: 'A customer left a review' },
  payout_processed: { label: 'Payout processed', desc: 'A driver payout completed' },
};

/**
 * Merchant Settings -> Notifications. Self-contained: loads and saves the
 * server-backed channel x event matrix itself (no container state), and shows
 * its own inline toast.
 */
export const NotificationsTab: React.FC = () => {
  const [prefs, setPrefs] = React.useState<NotificationPreferences | null>(null);
  const [draft, setDraft] = React.useState<NotificationPreferences>(defaultNotificationPreferences);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [connected, setConnected] = React.useState<{ whatsapp: boolean; telegram: boolean }>({ whatsapp: false, telegram: false });
  // WhatsApp account connected, but no phone saved to receive the alerts yet.
  const [whatsappNeedsNumber, setWhatsappNeedsNumber] = React.useState(false);

  const [toast, setToast] = React.useState('');
  const toastTimer = React.useRef<number | null>(null);
  const postToast = React.useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2800);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchNotificationPreferences()
      .then((data) => {
        if (cancelled) return;
        setPrefs(data);
        setDraft(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load notification preferences');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Connection status gates the WhatsApp / Telegram columns — those channels
  // can only be toggled on once they are connected (Integrations tab).
  //
  // WhatsApp is connected when the store has connected its own WhatsApp
  // Business account. Telegram is connected when the store's own bot has a
  // linked chat, or a chat is linked to Routeit's shared bot — either one
  // delivers. (Looking only for the shared bot hid the Telegram switches from
  // every store that had set up a bot of its own.)
  React.useEffect(() => {
    let cancelled = false;
    fetchNotificationDestinations()
      .then((d) => {
        if (cancelled) return;
        setConnected({
          whatsapp: d.whatsapp_configured,
          telegram: d.telegram_connected || d.telegram_own_bot === true,
        });
        setWhatsappNeedsNumber(d.whatsapp_configured && d.whatsapp_to.trim() === '');
      })
      .catch(() => { /* leave both locked on failure */ });
    return () => { cancelled = true; };
  }, []);

  const dirty = React.useMemo(
    () => !!prefs && JSON.stringify(prefs) !== JSON.stringify(draft),
    [prefs, draft],
  );

  const setChannelEvent = (
    channel: (typeof CHANNELS)[number]['key'],
    eventKey: keyof NotificationChannelMatrix,
    value: boolean,
  ) => {
    setDraft((prev) => ({ ...prev, [channel]: { ...prev[channel], [eventKey]: value } }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await updateNotificationPreferences(draft);
      setPrefs(saved);
      setDraft(saved);
      postToast('Notification preferences saved');
    } catch (err) {
      postToast(err instanceof Error ? err.message : 'Failed to save notification preferences');
    } finally {
      setSaving(false);
    }
  };

  // WhatsApp / Telegram columns only appear once that channel is connected in
  // the Integrations tab — until then they're hidden, not just disabled.
  const visibleChannels = CHANNELS.filter(
    (c) =>
      c.key === 'email' ||
      c.key === 'push' ||
      (c.key === 'whatsapp' && connected.whatsapp) ||
      (c.key === 'telegram' && connected.telegram),
  );

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-[13px] font-semibold text-gray-900">Notification preferences</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">Choose which events you receive notifications for, and on which channels</p>
      </div>

      {loading && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-[12px] font-medium text-blue-700">
          Loading notification preferences...
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700">
          {error}
        </div>
      )}
      {toast && (
        <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-700">
          {toast}
        </div>
      )}

      {/* Channel x event matrix */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h4 className="text-[13px] font-semibold text-gray-900">Events and channels</h4>
          <p className="text-[11px] text-gray-500 mt-0.5">Toggle the channel you want each event to fire on</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-[12px]">
            <thead>
              <tr className="text-left text-[11px] font-semibold text-gray-500 bg-gray-50/60">
                <th className="px-6 py-3 tracking-wider">Event</th>
                {visibleChannels.map(({ key, label, Icon }) => (
                  <th key={key} className="px-3 py-3 tracking-wider text-center">
                    <span className="flex flex-col items-center gap-1">
                      <Icon className="w-4 h-4" />
                      <span>{label}</span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {NOTIFICATION_EVENT_KEYS.map((eventKey) => {
                const info = EVENT_LABELS[eventKey];
                return (
                  <tr key={eventKey} className="hover:bg-gray-50/30">
                    <td className="px-6 py-3">
                      <p className="text-[12px] font-medium text-gray-900">{info.label}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">{info.desc}</p>
                    </td>
                    {visibleChannels.map(({ key, label }) => {
                      const isOn = Boolean(draft[key]?.[eventKey]);
                      return (
                        <td key={key} className="px-3 py-3 text-center">
                          <ToggleSwitch
                            checked={isOn}
                            onChange={(v) => setChannelEvent(key, eventKey, v)}
                            label={`Toggle ${label} ${info.label}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {whatsappNeedsNumber && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-900" role="note">
          WhatsApp alerts have nowhere to go yet. In the Integrations tab, open WhatsApp and save the phone that
          receives the alerts (step 2).
        </p>
      )}

      {(!connected.whatsapp || !connected.telegram) && (
        <p className="text-[11px] text-gray-400">
          {!connected.whatsapp && !connected.telegram
            ? 'Connect WhatsApp or Telegram in the Integrations tab to add them as notification channels.'
            : !connected.whatsapp
              ? 'Connect WhatsApp in the Integrations tab to add it as a notification channel.'
              : 'Connect Telegram in the Integrations tab to add it as a notification channel.'}
        </p>
      )}

      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={handleSave}
          disabled={!dirty || saving}
          className="px-6 py-2 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        <button
          onClick={() => { if (prefs) setDraft(prefs); }}
          disabled={!dirty || saving}
          className="px-6 py-2 text-[12px] font-medium text-gray-700 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Reset
        </button>
      </div>
    </div>
  );
};
