import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * A store's own Telegram bot (created with BotFather). The browser only ever
 * sees the bot's username, whether it is connected and the linked chat names —
 * the token is sent once on connect and never comes back.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');
const PATH = '/platform/merchant/settings/telegram-bot';

export interface TelegramBotStatus {
  connected: boolean;
  /** Telegram stopped accepting the token (cancelled in BotFather). */
  revoked: boolean;
  username: string | null;
  linked_chats: number;
  /** `muted`: somebody in that chat sent /mute, so it gets answers but no alerts. */
  chats: Array<{ name: string; linked_at: string; muted?: boolean }>;
  /** What the bot understands — the same list it registers with Telegram. */
  commands?: Array<{ command: string; description: string }>;
  /** Present right after connecting. */
  link?: { deep_link: string; expires_in: number } | null;
  /**
   * Whether Telegram is really handing the bot's messages to this store, by
   * Telegram's own account. `problem` is 'address' when the bot is registered
   * somewhere else (nothing sent to it arrives) and 'failing' when Telegram
   * was turned away in the last hour. Null when there is no live bot; absent
   * on an API that predates the check.
   */
  delivery?: { ok: boolean; problem: 'address' | 'failing' | null } | null;
}

function headers(): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  const h: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (session.tenant?.domain) h['X-Tenant-Domain'] = session.tenant.domain;
  return h;
}

async function call<T>(method: string, suffix: string, label: string, body?: Record<string, unknown>): Promise<T> {
  const tenantId = getAuthSession()?.tenant?.id;
  const qs = tenantId && method !== 'POST' ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
  const payload = method === 'POST' ? { ...(body ?? {}), ...(tenantId ? { tenant_id: tenantId } : {}) } : undefined;
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${PATH}${suffix}${qs}`, {
    method,
    headers: headers(),
    body: payload ? JSON.stringify(payload) : undefined,
  }, { label });
  const envelope = await parseApiEnvelope<T>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'Telegram bot request failed');
  }
  return envelope.data;
}

export const fetchTelegramBot = () => call<TelegramBotStatus>('GET', '', 'telegram bot get');
export const connectTelegramBot = (token: string) => call<TelegramBotStatus>('POST', '/connect', 'telegram bot connect', { token });
export const createTelegramBotLink = () => call<{ deep_link: string; expires_in: number }>('POST', '/link', 'telegram bot link');
/** Register the bot with Telegram again at this store's address. Token, linked chats and settings are kept. */
export const repairTelegramBot = () => call<TelegramBotStatus>('POST', '/repair', 'telegram bot repair');
export const disconnectTelegramBot = () => call<TelegramBotStatus>('DELETE', '', 'telegram bot disconnect');
/** `linkedAt` is the time shown beside the chat, so a list that changed since it loaded cannot remove another chat. */
export const unlinkTelegramBotChat = (index: number, linkedAt?: string) =>
  call<TelegramBotStatus>(
    'DELETE',
    `/chats/${index}${linkedAt ? `?linked_at=${encodeURIComponent(linkedAt)}` : ''}`,
    'telegram bot unlink chat',
  );
