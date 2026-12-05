import React from 'react';
import {
  fetchNotificationDestinations,
  updateNotificationDestinations,
  createTelegramLink,
  unlinkTelegramDestination,
  type NotificationDestinations,
} from '../../../../services/settings';
import { IconWhatsApp, IconTelegram, IconCheck } from './Icons';
import ConnectionStatusBadge from '../../../../components/common/ConnectionStatusBadge';
import CollapseChevron from '../../../../components/common/CollapseChevron';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import TelegramOwnBotSection from './TelegramOwnBotSection';
import WhatsAppOwnAccountSection from './WhatsAppOwnAccountSection';

/**
 * WhatsApp + Telegram receive destinations, rendered as two connect cards that
 * match the integration grid. Self-contained: loads and saves its own state.
 * The matching WhatsApp/Telegram columns on the Notifications tab only unlock
 * once a destination here is connected.
 */
const NotificationDestinationsPanel: React.FC = () => {
  const [dest, setDest] = React.useState<NotificationDestinations | null>(null);
  const [whatsapp, setWhatsapp] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [savingWa, setSavingWa] = React.useState(false);
  const [linkBusy, setLinkBusy] = React.useState(false);
  const [note, setNote] = React.useState('');
  const [waOpen, setWaOpen] = React.useState(false);
  const [tgOpen, setTgOpen] = React.useState(false);
  // A store's own BotFather bot also counts as Telegram being connected.
  const [ownBotConnected, setOwnBotConnected] = React.useState(false);
  // Disconnecting Telegram stops alert delivery, so it waits for confirmation
  // in the shared ConfirmDialog before the unlink fires.
  const [confirmDisconnect, setConfirmDisconnect] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const d = await fetchNotificationDestinations();
      setDest(d);
      setWhatsapp(d.whatsapp_to);
    } catch {
      // Leave null — the section hides when destinations can't be loaded.
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const tgConnected = !!dest && (dest.telegram_connected || ownBotConnected);
  // WhatsApp alerts are sent from the store's own WhatsApp Business number —
  // Routeit provides none — so a number can only receive alerts once the store
  // has connected its account (step 1 of the card).
  const waConfigured = !!dest && dest.whatsapp_configured;
  const waConnected = waConfigured && dest.whatsapp_to.trim() !== '';
  const waDirty = dest ? whatsapp.trim() !== dest.whatsapp_to : false;

  const saveWhatsapp = async () => {
    setSavingWa(true);
    try {
      const d = await updateNotificationDestinations({ whatsapp_to: whatsapp.trim() });
      setDest(d);
      setWhatsapp(d.whatsapp_to);
      setNote('WhatsApp number saved');
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSavingWa(false);
    }
  };

  const connectTelegram = async () => {
    setLinkBusy(true);
    setNote('');
    try {
      const { deep_link } = await createTelegramLink();
      window.open(deep_link, '_blank', 'noopener');
      setNote('Opened Telegram — press Start there, then refresh to confirm');
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Telegram is not available yet');
    } finally {
      setLinkBusy(false);
    }
  };

  const disconnectTelegram = async () => {
    setLinkBusy(true);
    try {
      const d = await unlinkTelegramDestination();
      setDest(d);
      setNote('Telegram disconnected');
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Failed to disconnect');
    } finally {
      setLinkBusy(false);
    }
  };

  if (loading || !dest) return null;

  return (
    <div>
      <div className="mb-4">
        <h3 className="text-[13px] font-semibold text-gray-900">Messaging channels</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">Connect where WhatsApp and Telegram alerts are delivered</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* WhatsApp */}
        <div className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all ${waConnected ? 'border-gray-200' : 'border-dashed border-gray-300'}`}>
          <button
            type="button"
            onClick={() => setWaOpen((o) => !o)}
            aria-expanded={waOpen}
            // Where the setup guide puts the focus.
            data-setup-anchor="integration-whatsapp"
            className="w-full flex items-center gap-3 p-5 text-left hover:bg-gray-50/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/30"
          >
            <span className="w-9 h-9 rounded-lg bg-green-50 flex items-center justify-center shrink-0 text-green-600"><IconWhatsApp className="w-5 h-5" /></span>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-semibold text-gray-900">WhatsApp</p>
              <p className="text-[11px] text-gray-500 mt-0.5 truncate">{waConnected ? dest.whatsapp_to : 'Receive alerts on WhatsApp'}</p>
            </div>
            <ConnectionStatusBadge connected={waConnected} />
            <CollapseChevron open={waOpen} />
          </button>
          {waOpen && (
            <div className="px-5 pb-5 border-t border-gray-100 pt-4">
              <p className="text-[12px] font-semibold text-gray-900">Get alerts on WhatsApp</p>
              <p className="text-[11px] text-gray-500 mt-0.5 mb-4 leading-relaxed">
                Your store's alerts are sent from your own WhatsApp Business number to a phone your team reads. It takes
                three steps.
              </p>

              <WhatsAppOwnAccountSection onChange={load} title="Step 1. Connect your WhatsApp Business number" />

              <div className="mt-4 border-t border-gray-100 pt-4">
                <p className="text-[12px] font-semibold text-gray-900">Step 2. Choose the phone that receives the alerts</p>
                <p className="text-[11px] text-gray-500 mt-0.5 mb-3 leading-relaxed">
                  {waConfigured
                    ? 'A phone with WhatsApp that your team reads. It must be a different number from the one in step 1.'
                    : 'Finish step 1 first. Then enter a phone with WhatsApp that your team reads.'}
                </p>
              </div>
              <label htmlFor="wa-receiving-number" className="block text-[11px] font-semibold text-gray-700 mb-1 tracking-wide">WhatsApp number</label>
              <input
                id="wa-receiving-number"
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+1 555 123 4567"
                disabled={!waConfigured}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <p className="text-[10px] text-gray-400 mt-1 leading-tight">With its country code, for example +1 555 123 4567.</p>
              <button
                type="button"
                onClick={saveWhatsapp}
                disabled={!waConfigured || !waDirty || savingWa}
                className="mt-3 w-full py-2 text-[12px] font-medium rounded-lg bg-[#2548AB] text-white hover:bg-[#1a3278] shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingWa ? 'Saving…' : 'Save'}
              </button>
              {waConfigured && dest.whatsapp_commands && (
                <p className="text-[11px] text-gray-500 mt-3 leading-relaxed" role="note">
                  This number can also ask about the store and act on orders: send it a message such as{' '}
                  <span data-no-sentence-case="true">orders</span>, <span data-no-sentence-case="true">find maria</span> or{' '}
                  <span data-no-sentence-case="true">assign 1042 sam</span>, or <span data-no-sentence-case="true">help</span> for
                  the full list. A change such as assigning a driver or cancelling an order only happens after you answer yes.
                  Only this number is answered, so save a phone your team controls.
                </p>
              )}
              <div className="mt-4 border-t border-gray-100 pt-4">
                <p className="text-[12px] font-semibold text-gray-900">Step 3. Choose the alerts</p>
                <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                  Open your notification settings and tick the WhatsApp column for each alert you want. An alert is sent
                  once its message template in step 1 shows Approved.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Telegram */}
        <div className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all ${tgConnected ? 'border-gray-200' : 'border-dashed border-gray-300'}`}>
          <button
            type="button"
            onClick={() => setTgOpen((o) => !o)}
            aria-expanded={tgOpen}
            data-setup-anchor="integration-telegram"
            className="w-full flex items-center gap-3 p-5 text-left hover:bg-gray-50/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/30"
          >
            <span className="w-9 h-9 rounded-lg bg-sky-50 flex items-center justify-center shrink-0 text-sky-500"><IconTelegram className="w-5 h-5" /></span>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-semibold text-gray-900">Telegram</p>
              <p className="text-[11px] text-gray-500 mt-0.5 truncate">Alerts, commands and messages on Telegram</p>
            </div>
            <ConnectionStatusBadge connected={tgConnected} />
            <CollapseChevron open={tgOpen} />
          </button>
          {tgOpen && (
            <div className="px-5 pb-5 border-t border-gray-100 pt-4">
              <TelegramOwnBotSection onConnectedChange={setOwnBotConnected} />
              {(dest.telegram_bot_username || dest.telegram_connected) && (
              <div className="mt-5 pt-4 border-t border-gray-100">
              <p className="text-[12px] font-semibold text-gray-900 mb-2">Routeit bot</p>
              {dest.telegram_connected ? (
                <>
                  <p className="text-[11px] text-emerald-600 mb-3 flex items-center gap-1"><IconCheck className="w-3.5 h-3.5" /> Connected to your Telegram</p>
                  <button
                    type="button"
                    onClick={() => setConfirmDisconnect(true)}
                    disabled={linkBusy}
                    className="w-full py-2 text-[12px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Disconnect
                  </button>
                </>
              ) : (
                <>
                  <p className="text-[11px] text-gray-500 mb-3">Press connect, then Start the bot in Telegram to link this account.</p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={connectTelegram}
                      disabled={linkBusy || !dest.telegram_bot_username}
                      className="flex-1 py-2 text-[12px] font-medium rounded-lg bg-[#2548AB] text-white hover:bg-[#1a3278] shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {linkBusy ? 'Opening…' : 'Connect Telegram'}
                    </button>
                    <button
                      type="button"
                      onClick={load}
                      className="px-4 py-2 text-[12px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      Refresh
                    </button>
                  </div>
                </>
              )}
              </div>
              )}
            </div>
          )}
        </div>
      </div>

      {note && <p className="text-[11px] text-gray-500 mt-3">{note}</p>}

      <ConfirmDialog
        open={confirmDisconnect}
        title="Disconnect Telegram?"
        message="You stop receiving Telegram alerts immediately. Reconnect any time by linking the bot again."
        confirmLabel="Disconnect"
        variant="danger"
        onConfirm={() => { setConfirmDisconnect(false); void disconnectTelegram(); }}
        onCancel={() => setConfirmDisconnect(false)}
      />
    </div>
  );
};

export default NotificationDestinationsPanel;
