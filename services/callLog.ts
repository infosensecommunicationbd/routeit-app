/*
 * Audit — Call log client
 *   Persists a breadcrumb every time a driver or customer taps the `tel:`
 *   call button. Authenticated callers POST to /calls/log; guest customers
 *   on the public tracking page POST to /public/calls/log with their
 *   tracking token.
 */

import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export type CallCalleeRole = 'driver' | 'customer' | 'merchant';

export interface CallLogPayload {
  order_id?: number;
  callee_role: CallCalleeRole;
  phone_number?: string;
  channel?: 'tel' | 'in_app_attempt';
  tracking_token?: string;
}

export async function logCallAttempt(payload: CallLogPayload): Promise<void> {
  const session = getAuthSession();
  const isGuest = !session?.token || Boolean(payload.tracking_token);
  const path = isGuest ? '/public/calls/log' : '/calls/log';
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (session?.token) headers['Authorization'] = `Bearer ${session.token}`;
  if (session?.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;

  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  }, { label: `callLog post ${path}` });

  // Don't let a logging failure block the tel: jump — swallow errors but
  // still surface them in dev diagnostics.
  try {
    await parseApiEnvelope(response);
  } catch {
    /* ignore */
  }
}
