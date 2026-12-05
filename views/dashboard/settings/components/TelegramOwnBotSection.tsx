import React from 'react';
import {
  fetchTelegramBot,
  connectTelegramBot,
  createTelegramBotLink,
  disconnectTelegramBot,
  repairTelegramBot,
  unlinkTelegramBotChat,
  type TelegramBotStatus,
} from '../../../../services/telegramBot';
import { can } from '../../../../services/team';
import { copyText } from '../../../../utils/copyText';
import RequiredMark from '../../../../components/common/RequiredMark';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { IconCheck } from './Icons';

/**
 * Connect a store's OWN Telegram bot (made with BotFather): alerts, commands
 * and messages to drivers and customers from a chat. Self-contained — loads
 * and saves its own state and tells the parent only whether it is connected.
 * The bot token is typed once; the server keeps it and never sends it back.
 */
const TelegramOwnBotSection: React.FC<{ onConnectedChange?: (connected: boolean) => void }> = ({ onConnectedChange }) => {
  const [bot, setBot] = React.useState<TelegramBotStatus | null>(null);
  const [token, setToken] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [note, setNote] = React.useState('');
  const [deepLink, setDeepLink] = React.useState<string | null>(null);
  const [linkCopied, setLinkCopied] = React.useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = React.useState(false);
  const canManage = can('notifications.manage');

  const apply = React.useCallback((next: TelegramBotStatus) => {
    setBot(next);
    onConnectedChange?.(next.connected);
  }, [onConnectedChange]);

  const load = React.useCallback(async () => {
    try {
      apply(await fetchTelegramBot());
    } catch {
      // Leave null — the section stays hidden when the state can't be loaded.
    }
  }, [apply]);

  React.useEffect(() => { void load(); }, [load]);

  // A bot can be connected here and still hear nothing: Telegram sends its
  // messages to whatever address it was registered with, and if that is not
  // this store, every command typed to it disappears. Telegram says so when
  // asked, and registering again puts it right — so that is done as soon as
  // it is seen, once, for someone allowed to change the bot.
  const deliveryProblem = bot?.connected ? bot.delivery?.problem ?? null : null;
  const autoRepairTried = React.useRef(false);

  const repair = React.useCallback(async () => {
    setBusy(true);
    setNote('');
    try {
      const next = await repairTelegramBot();
      apply(next);
      setNote(
        next.chats.length === 0
          ? 'Your bot was not receiving messages from Telegram. That is fixed now. Link a chat below, then send it a command.'
          : 'Your bot was not receiving messages from Telegram. That is fixed now. Send it a command to try it.',
      );
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not reconnect the bot');
    } finally {
      setBusy(false);
    }
  }, [apply]);

  React.useEffect(() => {
    if (deliveryProblem !== 'address' || !canManage || autoRepairTried.current) return;
    autoRepairTried.current = true;
    void repair();
  }, [deliveryProblem, canManage, repair]);

  const run = async (action: () => Promise<void>, failure: string) => {
    setBusy(true);
    setNote('');
    try {
      await action();
    } catch (e) {
      setNote(e instanceof Error ? e.message : failure);
    } finally {
      setBusy(false);
    }
  };

  const connect = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const next = await connectTelegramBot(token.trim());
      setToken('');
      setDeepLink(next.link?.deep_link ?? null);
      apply(next);
      setNote('Bot connected. Open it in Telegram and press Start to link your chat.');
    }, 'Could not connect the bot');
  };

  // The link is for whoever should be in the chat, which is often not the
  // person setting the bot up: copy it and send it to them.
  const copyLink = async () => {
    if (!deepLink) return;
    if (await copyText(deepLink)) {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } else {
      setNote('Could not copy the link. Open it instead, or copy it from the address bar.');
    }
  };

  const newLink = () => run(async () => {
    const link = await createTelegramBotLink();
    setDeepLink(link.deep_link);
  }, 'Could not create a link');

  const disconnect = () => run(async () => {
    apply(await disconnectTelegramBot());
    setDeepLink(null);
    setNote('Telegram bot disconnected');
  }, 'Could not disconnect');

  const removeChat = (index: number) => run(async () => {
    apply(await unlinkTelegramBotChat(index, bot?.chats[index]?.linked_at));
  }, 'Could not remove the chat');

  if (!bot) return null;

  return (
    <div>
      <p className="text-[12px] font-semibold text-gray-900">Your own Telegram bot</p>
      <p className="text-[11px] text-gray-500 mt-0.5 mb-3">
        Get alerts, check orders and message drivers and customers from Telegram, with a bot that carries your store name.
      </p>

      {bot.connected ? (
        <>
          <p className="text-[11px] text-emerald-600 mb-3 flex items-center gap-1">
            <IconCheck className="w-3.5 h-3.5" /> Connected as @{bot.username}
          </p>

          {deliveryProblem && !busy && (
            <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
              <p className="text-[11px] leading-relaxed text-amber-900">
                {deliveryProblem === 'address'
                  ? 'Telegram is not sending your bot’s messages to Routeit, so it cannot answer commands.'
                  : 'Telegram could not deliver your bot’s last messages to Routeit. Wait a few minutes and send the command again.'}
                {' '}
                {canManage ? 'If it keeps happening, reconnect it.' : 'Ask the account owner to open this page.'}
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => void repair()}
                  className="mt-1.5 text-[11px] font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950"
                >
                  Reconnect to Telegram
                </button>
              )}
            </div>
          )}

          {bot.chats.length === 0 ? (
            <p className="text-[11px] text-gray-500 mb-2">No chat is linked yet, so nothing can be sent. Open your bot and press Start.</p>
          ) : (
            <ul className="mb-3 space-y-1">
              {bot.chats.map((chat, index) => (
                <li key={`${chat.name}-${index}`} className="flex items-center justify-between gap-2 text-[11px] text-gray-700">
                  <span className="min-w-0 flex-1 truncate">
                    {chat.name || 'Telegram chat'}
                    {chat.muted && (
                      <span className="ml-1.5 text-gray-400" title="Somebody in this chat sent /mute. Sending /unmute there turns alerts back on.">
                        Alerts off
                      </span>
                    )}
                  </span>
                  {canManage && (
                    <button type="button" onClick={() => void removeChat(index)} disabled={busy} className="text-gray-400 hover:text-red-600 disabled:opacity-50">
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {/* The same commands the bot shows in Telegram (its menu, and as
              buttons under the chat once it is linked), so whoever sets it
              up can see here what it will answer. */}
          {(bot.commands?.length ?? 0) > 0 && (
            <div className="mb-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2">
              <p className="text-[11px] font-semibold text-gray-700 mb-1">Commands your bot understands</p>
              <ul className="space-y-0.5">
                {bot.commands!.map((c) => (
                  <li key={c.command} className="text-[11px] text-gray-600">
                    <span data-no-sentence-case="true" className="font-mono text-gray-900">/{c.command}</span>
                    {' '}
                    <span data-no-sentence-case="true">{c.description}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[10px] leading-relaxed text-gray-500">
                Assigning a driver or cancelling an order only happens after the same chat answers yes. Anyone in a linked
                chat can use these commands, so link only chats your team controls.
              </p>
            </div>
          )}

          {canManage && (
            <div className="flex flex-col gap-2">
              {deepLink ? (
                <a
                  href={deepLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 text-center text-[12px] font-medium rounded-lg bg-[#2548AB] text-white hover:bg-[#1a3278] shadow-sm transition-colors"
                >
                  Open your bot and press Start
                </a>
              ) : null}
              {deepLink ? (
                <>
                  <button
                    type="button"
                    onClick={() => void copyLink()}
                    className="w-full py-2 text-[12px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    {linkCopied ? 'Link copied' : 'Copy link'}
                  </button>
                  <p className="text-[10px] leading-relaxed text-gray-500">
                    Send the link to a teammate to link their chat. Whoever opens it and presses Start is linked. It works once
                    and stops working after 15 minutes.
                  </p>
                  <button
                    type="button"
                    onClick={() => void newLink()}
                    disabled={busy}
                    className="w-full py-2 text-[12px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Create a new link
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void newLink()}
                  disabled={busy}
                  className="w-full py-2 text-[12px] font-medium rounded-lg bg-[#2548AB] text-white hover:bg-[#1a3278] shadow-sm transition-colors disabled:opacity-50"
                >
                  Link a chat
                </button>
              )}
              <button
                type="button"
                onClick={() => void load()}
                disabled={busy}
                className="w-full py-2 text-[12px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={() => setConfirmDisconnect(true)}
                disabled={busy}
                className="w-full py-2 text-[12px] font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Disconnect bot
              </button>
            </div>
          )}

          <p className="text-[10px] text-gray-400 mt-3 leading-tight">
            Choose which alerts go to Telegram in the Telegram column of the notification settings. In the chat, send /help to see the commands.
          </p>
        </>
      ) : !canManage ? (
        <p className="text-[11px] text-gray-500">Ask the account owner to connect a bot.</p>
      ) : (
        <form onSubmit={connect}>
          {bot.revoked && (
            <p className="text-[11px] text-red-600 mb-3">Telegram no longer accepts your bot token, so alerts and commands have stopped. Paste a new token to connect again.</p>
          )}
          <ol className="list-decimal pl-4 mb-3 space-y-1 text-[11px] text-gray-600">
            <li>Open <span data-no-sentence-case="true">@BotFather</span> in Telegram and send <span data-no-sentence-case="true">/newbot</span>.</li>
            <li>Choose a name, then a username that ends in "bot". Copy the token it gives you.</li>
            <li>Paste the token here and press Connect.</li>
            <li>Then link a chat, so your bot knows where to send alerts and who may send it commands.</li>
          </ol>
          <label htmlFor="telegram-bot-token" className="block text-[11px] font-semibold text-gray-700 mb-1 tracking-wide">
            Bot token<RequiredMark />
          </label>
          <input
            id="telegram-bot-token"
            type="password"
            required
            autoComplete="off"
            spellCheck={false}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="123456789:AA…"
            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all"
          />
          <button
            type="submit"
            disabled={busy || token.trim() === ''}
            className="mt-3 w-full py-2 text-[12px] font-medium rounded-lg bg-[#2548AB] text-white hover:bg-[#1a3278] shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? 'Connecting…' : 'Connect'}
          </button>
        </form>
      )}

      {note && <p className="text-[11px] text-gray-500 mt-3">{note}</p>}

      <ConfirmDialog
        open={confirmDisconnect}
        title="Disconnect your Telegram bot?"
        message="Alerts and commands stop immediately and the linked chats are removed. You can connect a bot again at any time."
        confirmLabel="Disconnect"
        variant="danger"
        onConfirm={() => { setConfirmDisconnect(false); void disconnect(); }}
        onCancel={() => setConfirmDisconnect(false)}
      />
    </div>
  );
};

export default TelegramOwnBotSection;
