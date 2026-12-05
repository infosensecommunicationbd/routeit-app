import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

// ----- Types -----
//
// Mirrors the routeit-api endpoint:
//   GET /api/auth/security-summary
//
// One authoritative payload that powers the dashboard's "System alerts"
// (security) panel, so the dashboard makes a single call instead of
// stitching together 2FA-status + activity-log + sessions.

export interface SecuritySummaryLogin {
  /** ISO 8601 timestamp of the most recent successful sign-in. */
  created_at: string | null;
  ip_address: string | null;
  /** Short device label such as "Chrome on Windows". */
  user_agent_short: string | null;
  /** True when this sign-in came from a device the account hadn't used
   *  before (and the account already had a known device). */
  is_new_device: boolean;
}

export interface SecuritySummary {
  /** Whether two-factor authentication is enabled (TOTP confirmed). */
  two_factor_enabled: boolean;
  /** Remaining unused 2FA recovery codes. */
  recovery_codes_remaining: number;
  /** ISO 8601 timestamp of the most recent password change/reset, or null. */
  password_changed_at: string | null;
  /** The most recent successful sign-in, or null if none recorded yet. */
  latest_login: SecuritySummaryLogin | null;
  /** Failed sign-in attempts recorded in the run-up to the current session. */
  failed_login_attempts_since_last_login: number;
}

// ----- Internal helpers -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function authHeaders(): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  const tenantDomain = session.tenant?.domain;
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;
  return headers;
}

// ----- Exported API functions -----

/**
 * Fetch the signed-in user's account-security snapshot. Backed by
 * `GET /auth/security-summary` (same tenant-token guard as the 2FA /
 * sessions reads, so it works for the merchant dashboard session).
 */
export async function fetchSecuritySummary(): Promise<SecuritySummary> {
  const url = `${API_BASE_URL}/auth/security-summary`;
  const response = await fetchWithDiagnostics(
    url,
    { method: 'GET', headers: authHeaders() },
    { label: 'security summary get' },
  );

  const payload = await parseApiEnvelope<SecuritySummary>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to load security status');
  }
  return payload.data;
}
