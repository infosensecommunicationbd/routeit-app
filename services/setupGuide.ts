import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * The store setup guide: how far a new store has got with its first steps.
 *
 * The server works every step out from the store's own data (is there a
 * location, is Stripe connected, has an order been created), so nothing here
 * is ticked by hand and the progress is the same on every device.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');
const PATH = '/platform/merchant/setup-guide';

export interface SetupGuideStep {
  /** Stable step id, e.g. `location`. Unknown ids are ignored by the dashboard. */
  key: string;
  /** Required steps make up the percentage; optional ones never hold it back. */
  required: boolean;
  done: boolean;
}

export interface SetupGuideStatus {
  /** Every required step was done at least once. Stays true from then on. */
  complete: boolean;
  completed_at: string | null;
  /** The one-time welcome screen has been shown for this store. */
  welcome_seen: boolean;
  /** Share of required steps done, 0 to 100. */
  percent: number;
  required_done: number;
  required_total: number;
  steps: SetupGuideStep[];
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

async function call(method: 'GET' | 'POST', suffix: string, label: string): Promise<SetupGuideStatus> {
  const tenantId = getAuthSession()?.tenant?.id;
  const qs = tenantId && method === 'GET' ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
  const body = method === 'POST' ? JSON.stringify(tenantId ? { tenant_id: tenantId } : {}) : undefined;
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${PATH}${suffix}${qs}`, {
    method,
    headers: headers(),
    body,
  }, { label });
  const envelope = await parseApiEnvelope<SetupGuideStatus>(response);
  if (!response.ok || !envelope.success || !envelope.data || !Array.isArray(envelope.data.steps)) {
    throw new Error(envelope.message || 'Could not load the setup guide');
  }
  return envelope.data;
}

export const fetchSetupGuide = () => call('GET', '', 'setup guide get');

/** Record that the welcome screen was shown, so it is not shown again. */
export const markSetupWelcomeSeen = () => call('POST', '/welcome-seen', 'setup guide welcome seen');
