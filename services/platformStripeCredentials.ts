import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * The platform's Stripe keys, and the sandbox/live switch.
 *
 * Replaces editing `.env` on the server. Keys are stored encrypted and never
 * come back out — reads return a mask (`sk_test_••••4242`), which is enough to
 * confirm the right key is in the right slot and useless to anyone who
 * intercepts the response.
 *
 * The prefix is kept in the mask deliberately: it is the part that shows a
 * LIVE key sitting in the test slot, which is the mistake worth catching.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export type StripeMode = 'test' | 'live';

/** One mode's keys, as the console is allowed to see them. */
export interface StripeCredentialSlot {
  mode: StripeMode;
  /** Masked, or null when unset. Never a usable key. */
  publishable_key: string | null;
  secret_key: string | null;
  webhook_secret: string | null;
  has_publishable_key: boolean;
  has_secret_key: boolean;
  has_webhook_secret: boolean;
  /** The Stripe account the secret key belongs to, read back at verification. */
  account_name: string | null;
  last_verified_at: string | null;
  last_verification_error: string | null;
  updated_at: string | null;
}

export interface StripeCredentialsPayload {
  mode: StripeMode;
  modes: Record<StripeMode, StripeCredentialSlot>;
  /** 'database' | 'environment' | 'none' — where the keys in use came from. */
  active_source: 'database' | 'environment' | 'none';
  environment_fallback: {
    has_secret_key: boolean;
    has_publishable_key: boolean;
    has_webhook_secret: boolean;
  };
  /** The URL to paste into Stripe when creating the webhook endpoint. */
  webhook_url: string;
  billing_enabled: boolean;
}

export interface SaveCredentialsInput {
  publishable_key?: string;
  secret_key?: string;
  webhook_secret?: string;
}

export interface ModeSwitchResult {
  mode: StripeMode;
  plans_resynced: number;
  plans_failed: number;
  /** Merchants whose Stripe subscription lives in the mode we just left. */
  stranded_subscriptions: number;
}

/**
 * A rejected save, with the field-level messages attached.
 *
 * Carried as a typed error rather than flattened into a string because the
 * form puts each message under the field it belongs to — "this is a live key"
 * next to the key, not in a banner at the top.
 */
export class StripeCredentialError extends Error {
  constructor(
    message: string,
    public readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = 'StripeCredentialError';
  }
}

function authHeaders(): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/admin/billing${path}`,
    { ...init, headers: authHeaders() },
    { label: `stripe-credentials ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new StripeCredentialError(payload.message || 'Request failed', payload.errors ?? {});
  }

  return payload.data as T;
}

export function fetchStripeCredentials(): Promise<StripeCredentialsPayload> {
  return api<StripeCredentialsPayload>('/stripe/credentials');
}

/**
 * Save one mode's keys. Omitted or blank fields are left as they were, so the
 * webhook secret can be updated without re-pasting a secret key nobody can
 * read back.
 */
export function saveStripeCredentials(
  mode: StripeMode,
  input: SaveCredentialsInput,
): Promise<StripeCredentialSlot> {
  return api<StripeCredentialSlot>(`/stripe/credentials/${mode}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

/** Re-check a stored key against Stripe. The button to press when checkout starts failing. */
export function verifyStripeCredentials(mode: StripeMode): Promise<StripeCredentialSlot> {
  return api<StripeCredentialSlot>(`/stripe/credentials/${mode}/verify`, { method: 'POST' });
}

/**
 * Switch between sandbox and live.
 *
 * Going live requires `confirm: 'live'` — the backend refuses without it,
 * because real money starts moving the moment it lands.
 */
export function setStripeMode(mode: StripeMode, confirm?: string): Promise<ModeSwitchResult> {
  return api<ModeSwitchResult>('/stripe/mode', {
    method: 'PUT',
    body: JSON.stringify({ mode, confirm }),
  });
}

/** "Verified 2 hours ago", or a plain never. */
export function describeVerification(slot: StripeCredentialSlot): string {
  if (slot.last_verification_error) return 'Last check failed';
  if (!slot.last_verified_at) return 'Never checked';

  const when = new Date(slot.last_verified_at);
  if (Number.isNaN(when.getTime())) return 'Never checked';

  const minutes = Math.floor((Date.now() - when.getTime()) / 60_000);
  if (minutes < 2) return 'Checked just now';
  if (minutes < 60) return `Checked ${minutes} minutes ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Checked ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;

  const days = Math.floor(hours / 24);
  return `Checked ${days} ${days === 1 ? 'day' : 'days'} ago`;
}

/**
 * What is still missing before merchants can be charged in this mode.
 *
 * Ordered by what blocks what: without a secret key nothing works at all;
 * without a webhook secret payments succeed but plans never activate, which is
 * the more confusing failure and so worth naming separately.
 */
export function describeReadiness(slot: StripeCredentialSlot): { ready: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!slot.has_secret_key) missing.push('Secret key');
  if (!slot.has_webhook_secret) missing.push('Webhook signing secret');
  if (!slot.has_publishable_key) missing.push('Publishable key');

  return { ready: missing.length === 0, missing };
}
