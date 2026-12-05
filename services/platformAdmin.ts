import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Platform console services: the admin team roster, the audit trail, and the
 * permission helpers the console's navigation filters itself with.
 *
 * Permission checks here are a UI convenience, not a security boundary. Every
 * endpoint behind them is independently gated server-side by the
 * `platform.can` middleware, so a tampered localStorage copy hides nothing
 * and grants nothing — it only makes the console lie to the person holding it.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

// ---------------------------------------------------------------- //
// Permissions                                                       //
// ---------------------------------------------------------------- //

export const PLATFORM_SUPER_ADMIN = 'platform_super_admin';

/** The console role the signed-in admin holds, or null on legacy sessions. */
export function adminRole(): string | null {
  return getAuthSession()?.platformRole ?? null;
}

/**
 * True when the signed-in admin holds this platform permission.
 *
 * Super admin passes everything by definition — the server agrees, so the two
 * sides never disagree about what a super admin can see.
 *
 * A session with no permission list at all is treated as permitted. That is
 * deliberate and matches `can()` on the dashboard side: sessions minted before
 * this shipped carry no list, and a permissive default shows them the console
 * while the server decides each request. Being wrong here costs a 403 toast;
 * being restrictive would blank the console for every admin mid-session.
 */
export function adminCan(permission: string): boolean {
  const session = getAuthSession();
  if (!session) return false;
  if (session.platformRole === PLATFORM_SUPER_ADMIN) return true;

  const perms = session.permissions;
  if (!perms) return true;
  return perms.includes(permission);
}

/** True when the admin holds at least one of the given permissions. */
export function adminCanAny(permissions: string[]): boolean {
  if (permissions.length === 0) return true;
  return permissions.some((permission) => adminCan(permission));
}

// ---------------------------------------------------------------- //
// Shared request helper                                             //
// ---------------------------------------------------------------- //

function authHeaders(): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
}

async function apiRequest<T>(path: string, init: RequestInit = {}, label?: string): Promise<T> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    { ...init, headers: { ...authHeaders(), ...(init.headers as Record<string, string> | undefined) } },
    { label: label ?? `admin ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data as T;
}

// ---------------------------------------------------------------- //
// Admin team                                                        //
// ---------------------------------------------------------------- //

export interface AdminTeamMember {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: string | null;
  permissions: string[];
  is_suspended: boolean;
  suspended_at: string | null;
  email_verified_at: string | null;
  two_factor_enabled: boolean;
  must_change_password: boolean;
  active_sessions: number | null;
  created_at: string | null;
}

export interface AdminRoleDefinition {
  name: string;
  label: string;
  description: string;
  permissions: string[];
}

export interface AdminPermissionDefinition {
  name: string;
  description: string;
  group: string;
}

export interface AdminTeamPayload {
  admins: AdminTeamMember[];
  roles: AdminRoleDefinition[];
  permissions: AdminPermissionDefinition[];
}

export function fetchAdminTeam(): Promise<AdminTeamPayload> {
  return apiRequest<AdminTeamPayload>('/platform/admin/team');
}

export async function inviteAdmin(input: { name: string; email: string; role: string }): Promise<AdminTeamMember> {
  const data = await apiRequest<{ admin: AdminTeamMember }>('/platform/admin/team', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.admin;
}

export async function updateAdmin(
  adminId: number,
  patch: { role?: string; is_suspended?: boolean },
): Promise<AdminTeamMember> {
  const data = await apiRequest<{ admin: AdminTeamMember }>(`/platform/admin/team/${adminId}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return data.admin;
}

export async function revokeAdminSessions(adminId: number): Promise<AdminTeamMember> {
  const data = await apiRequest<{ admin: AdminTeamMember }>(`/platform/admin/team/${adminId}/revoke-sessions`, {
    method: 'POST',
  });
  return data.admin;
}

export async function revokeAdminAccess(adminId: number): Promise<void> {
  await apiRequest<unknown>(`/platform/admin/team/${adminId}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------- //
// Audit log                                                         //
// ---------------------------------------------------------------- //

export interface AuditLogEntry {
  id: number;
  action: string;
  action_label: string;
  category: string;
  summary: string;
  actor: { id: number | null; name: string | null; email: string | null; role: string | null };
  target: { type: string | null; id: string | null; label: string | null };
  tenant_id: string | null;
  changes: { before?: Record<string, unknown>; after?: Record<string, unknown> } | null;
  ip_address: string | null;
  created_at: string | null;
}

export interface AuditLogPage {
  entries: AuditLogEntry[];
  meta: { total: number; per_page: number; current_page: number; last_page: number };
}

export interface AuditLogFilterOptions {
  actions: Array<{ value: string; label: string; category: string }>;
  actors: Array<{ id: number; name: string; email: string | null }>;
  tenants: Array<{ id: string; name: string }>;
}

export interface AuditLogQuery {
  action?: string;
  category?: string;
  actorId?: number;
  tenantId?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  perPage?: number;
}

export function fetchAuditLog(query: AuditLogQuery = {}): Promise<AuditLogPage> {
  const params = new URLSearchParams();
  if (query.action) params.set('action', query.action);
  if (query.category) params.set('category', query.category);
  if (query.actorId) params.set('actor_id', String(query.actorId));
  if (query.tenantId) params.set('tenant_id', query.tenantId);
  if (query.search) params.set('search', query.search);
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  if (query.page) params.set('page', String(query.page));
  if (query.perPage) params.set('per_page', String(query.perPage));

  const qs = params.toString();
  return apiRequest<AuditLogPage>(`/platform/admin/audit-log${qs ? `?${qs}` : ''}`);
}

export function fetchAuditLogFilters(): Promise<AuditLogFilterOptions> {
  return apiRequest<AuditLogFilterOptions>('/platform/admin/audit-log/filters');
}
