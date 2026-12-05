import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * A store's own WhatsApp Business account (set up by the store with Meta).
 * It is the only way a store's WhatsApp alerts are sent: Routeit provides no
 * number of its own.
 * The browser only ever sees the number, its name and the template names —
 * the access token is sent once on connect and never comes back.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');
const PATH = '/platform/merchant/settings/whatsapp-account';

/** Where one alert's template stands on the store's account, by Meta's account. */
export type WhatsAppTemplateState =
  | 'approved'
  | 'pending'
  | 'rejected'
  | 'paused'
  | 'missing'
  | 'wrong_language'
  | 'wrong_variables'
  | 'malformed'
  | 'off'
  | 'unknown';

export interface WhatsAppAccountTemplate {
  event: string;
  label: string;
  template: string;
}

export interface WhatsAppAccountReport {
  /** Whether Meta lets the account start conversations right now. */
  can_send: 'available' | 'limited' | 'blocked' | 'unknown' | string;
  /** What Meta says is wrong, in Meta's own words. */
  problems: string[];
  templates: Array<WhatsAppAccountTemplate & { state: WhatsAppTemplateState; detail: string | null }>;
}

export interface WhatsAppAccountStatus {
  connected: boolean;
  display_phone_number: string | null;
  verified_name: string | null;
  phone_number_id: string | null;
  language: string;
  templates: WhatsAppAccountTemplate[];
  /** Present after "Check with Meta". */
  report?: WhatsAppAccountReport | null;
  /** Present after "Create missing templates". */
  created?: string[];
  failed?: Array<{ template: string; reason: string }>;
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

/** Every call answers with the account's state and, on success, the server's own sentence. */
async function call(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  suffix: string,
  label: string,
  body?: Record<string, unknown>,
): Promise<{ status: WhatsAppAccountStatus; message: string }> {
  const tenantId = getAuthSession()?.tenant?.id;
  const sendsBody = method === 'POST' || method === 'PUT';
  const qs = tenantId && !sendsBody ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
  const payload = sendsBody ? { ...(body ?? {}), ...(tenantId ? { tenant_id: tenantId } : {}) } : undefined;
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${PATH}${suffix}${qs}`, {
    method,
    headers: headers(),
    body: payload ? JSON.stringify(payload) : undefined,
  }, { label });
  const envelope = await parseApiEnvelope<WhatsAppAccountStatus>(response);
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.message || 'WhatsApp account request failed');
  }
  return { status: envelope.data, message: envelope.message || '' };
}

export const fetchWhatsAppAccount = () => call('GET', '', 'whatsapp account get');
export const connectWhatsAppAccount = (accessToken: string, phoneNumberId: string) =>
  call('POST', '/connect', 'whatsapp account connect', { access_token: accessToken, phone_number_id: phoneNumberId });
/** Ask Meta whether the account can send and where each alert's template stands. */
export const checkWhatsAppAccount = () => call('POST', '/check', 'whatsapp account check');
export const saveWhatsAppTemplates = (templates: Record<string, string>, language?: string) =>
  call('PUT', '/templates', 'whatsapp account templates', { templates, ...(language ? { language } : {}) });
/** Create, on the store's account, the alert templates that are not there yet. */
export const createWhatsAppTemplates = () => call('POST', '/templates/create', 'whatsapp account create templates');
export const sendWhatsAppTest = (to: string, event: string) =>
  call('POST', '/test', 'whatsapp account test', { to, event });
export const disconnectWhatsAppAccount = () => call('DELETE', '', 'whatsapp account disconnect');
