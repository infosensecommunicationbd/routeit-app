/*
 * Team management client — wraps the /platform/merchant/team and
 * /platform/merchant/roles endpoints. Roles are now spatie/laravel-permission
 * backed, so the catalog of permissions and the role list both come from
 * the server.
 */

import { getAuthSession, type TenantAuthPayload } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export type StaffRole = string;

export interface TeamMemberRole {
  id: number;
  name: string;
  label: string;
  is_system: boolean;
}

export interface TeamMember {
  id: number;
  name: string;
  email: string;
  /** Identity-level phone (lives on `users.phone`). Shared if the person is on multiple tenants. */
  phone: string | null;
  role: StaffRole;
  role_label: string;
  roles: TeamMemberRole[];
  permissions: string[];
  is_staff: boolean;
  /* Per-tenant profile fields (sit on the tenant_users pivot). */
  address: string | null;
  city: string | null;
  postal_code: string | null;
  country_id: number | null;
  /** Non-null when the membership has been suspended by an admin. */
  disabled_at: string | null;
  is_disabled: boolean;
  created_at: string | null;
}

export interface TeamInvitation {
  id: number;
  email: string;
  /** Pre-fill values the inviting admin entered. Used to pre-populate the new member's profile on accept. */
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postal_code?: string | null;
  country_id?: number | null;
  role: StaffRole;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  invited_by: { id: number; name: string; email: string } | null;
  expires_at: string | null;
  accepted_at: string | null;
  created_at: string | null;
  /** Only present on the newly-created invitation response. */
  token?: string;
  /** Shareable accept link, present while the invitation is pending. Lets the
   *  merchant hand the invite over directly when email delivery fails. */
  invite_url?: string | null;
}

/** What the public accept page needs before asking for a password. */
export interface PublicInvitation {
  email: string;
  role: string;
  name: string | null;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expired: boolean;
  /** Pending and not expired — the only state that can be accepted. */
  usable: boolean;
  expires_at: string | null;
  /** Whether this address already has a Routeit account, which decides
   *  whether the form asks for a new password or the existing one. */
  account_exists: boolean;
  tenant: { id: string; name: string; domain: string };
}

/**
 * Payload shape for inviting a new team member. Email + role are required;
 * everything else is optional pre-fill that gets copied onto the new member's
 * pivot row when they accept.
 */
export interface InviteTeamMemberInput {
  email: string;
  role: StaffRole;
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postal_code?: string | null;
  country_id?: number | null;
}

/**
 * Payload shape for editing an existing team member. Every field is optional
 * — pass only what you want to change. Omitted fields are left untouched on
 * the server.
 */
export interface UpdateTeamMemberInput {
  role?: StaffRole;
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postal_code?: string | null;
  country_id?: number | null;
  /** Pass true to suspend, false to re-enable. Owners can't be disabled. */
  disabled?: boolean;
}

export interface PermissionCatalogEntry {
  name: string;
  description: string;
  group: string;
}

export interface RoleSummary {
  id: number;
  name: string;
  label: string;
  description: string | null;
  is_system: boolean;
  permissions: string[];
  member_count: number;
}

export interface TeamPayload {
  members: TeamMember[];
  invitations: TeamInvitation[];
  roles: RoleSummary[];
  assignable_roles: StaffRole[];
  permission_catalog: PermissionCatalogEntry[];
}

export interface RolesPayload {
  roles: RoleSummary[];
  permission_catalog: PermissionCatalogEntry[];
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  const tenantId = session.tenant?.id;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
    ...extra,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;
  if (tenantId && extra['X-Include-Tenant'] !== 'skip') {
    headers['X-Tenant-Id'] = tenantId;
  }
  return headers;
}

async function request<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
  const session = getAuthSession();
  const tenantId = session?.tenant?.id;
  const headers = authHeaders(body ? { 'Content-Type': 'application/json' } : {});
  // Platform tokens need tenant_id in the body/query so the controller can resolve the tenant.
  const url = method === 'GET' && tenantId && !path.includes('tenant_id')
    ? `${API_BASE_URL}${path}${path.includes('?') ? '&' : '?'}tenant_id=${encodeURIComponent(tenantId)}`
    : `${API_BASE_URL}${path}`;
  const init: RequestInit = { method, headers };
  if (body) {
    init.body = JSON.stringify(tenantId ? { ...body, tenant_id: tenantId } : body);
  }
  const response = await fetchWithDiagnostics(url, init, { label: `team ${method.toLowerCase()} ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }
  return (payload.data ?? ({} as T));
}

export async function fetchTeam(): Promise<TeamPayload> {
  return request<TeamPayload>('GET', '/platform/merchant/team');
}

// ─── Public invitation endpoints ──────────────────────────────────────
// Deliberately NOT routed through `request()`: the invitee arrives from an
// email with no session, and `request()` attaches auth headers and a tenant_id
// from a session that does not exist yet.

/** Look up an invitation by its token. Throws when the link is not valid. */
export async function fetchInvitation(token: string): Promise<PublicInvitation> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/team/invitations/${encodeURIComponent(token)}`,
    { method: 'GET', headers: { Accept: 'application/json' } },
    { label: 'team invitation lookup' },
  );
  const payload = await parseApiEnvelope<{ invitation: PublicInvitation }>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'This invitation link is not valid.');
  }
  return payload.data!.invitation;
}

/**
 * Accept an invitation. `name` is only used when the address has no account
 * yet; for an existing account the password must be that account's own.
 * Resolves with a session payload when one was started, or null when the
 * membership was created but sign-in needs to happen separately (2FA).
 */
export async function acceptInvitation(
  token: string,
  input: { name?: string; password: string },
): Promise<TenantAuthPayload | null> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/team/invitations/${encodeURIComponent(token)}/accept`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ name: input.name || undefined, password: input.password }),
    },
    { label: 'team invitation accept' },
  );
  const payload = await parseApiEnvelope<TenantAuthPayload & { accepted: boolean }>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Could not accept this invitation.');
  }
  return payload.data?.token ? (payload.data as TenantAuthPayload) : null;
}

export async function inviteTeamMember(input: InviteTeamMemberInput): Promise<TeamInvitation> {
  const body: Record<string, unknown> = { email: input.email, role: input.role };
  // Only include profile keys the caller actually set so we don't accidentally
  // wipe pre-fill values to null on the server.
  for (const key of ['name', 'phone', 'address', 'city', 'postal_code', 'country_id'] as const) {
    if (input[key] !== undefined) body[key] = input[key];
  }
  const data = await request<{ invitation: TeamInvitation }>('POST', '/platform/merchant/team/invitations', body);
  return data.invitation;
}

export async function revokeInvitation(invitationId: number): Promise<void> {
  await request('DELETE', `/platform/merchant/team/invitations/${invitationId}`);
}

/**
 * Update any subset of a member's editable fields. Pass only the keys you
 * want to change — anything you omit is left as-is on the server. Returns
 * the freshly-formatted member record so the caller can re-seed the table
 * without a follow-up GET.
 */
export async function updateTeamMember(userId: number, input: UpdateTeamMemberInput): Promise<TeamMember> {
  const body: Record<string, unknown> = {};
  for (const key of [
    'role', 'name', 'phone', 'address', 'city', 'postal_code', 'country_id', 'disabled',
  ] as const) {
    if (input[key] !== undefined) body[key] = input[key];
  }
  const data = await request<{ member: TeamMember }>('PATCH', `/platform/merchant/team/members/${userId}`, body);
  return data.member;
}

/**
 * Soft-removes a team member. The pivot row stays in the database with a
 * `deleted_at` stamp so audit / activity log references survive; the member
 * disappears from `fetchTeam()`'s `members[]` array.
 */
export async function removeTeamMember(userId: number): Promise<void> {
  await request('DELETE', `/platform/merchant/team/members/${userId}`);
}

// ─── Roles CRUD ───────────────────────────────────────────────────────

export async function fetchRoles(): Promise<RolesPayload> {
  return request<RolesPayload>('GET', '/platform/merchant/roles');
}

export async function createRole(input: {
  name: string;
  description?: string | null;
  permissions: string[];
}): Promise<RoleSummary> {
  const data = await request<{ role: RoleSummary }>('POST', '/platform/merchant/roles', {
    name: input.name,
    description: input.description ?? null,
    permissions: input.permissions,
  });
  return data.role;
}

export async function updateRole(roleId: number, input: {
  description?: string | null;
  permissions?: string[];
}): Promise<RoleSummary> {
  const body: Record<string, unknown> = {};
  if (input.description !== undefined) body.description = input.description;
  if (input.permissions !== undefined) body.permissions = input.permissions;
  const data = await request<{ role: RoleSummary }>('PATCH', `/platform/merchant/roles/${roleId}`, body);
  return data.role;
}

export async function deleteRole(roleId: number): Promise<void> {
  await request('DELETE', `/platform/merchant/roles/${roleId}`);
}

// ─── Permission helpers ───────────────────────────────────────────────

/**
 * Whether the signed-in dashboard member holds a permission. Reads the
 * session's permission set (persisted at login / SSO exchange — see
 * `persistTenantAuthSession`). Owners carry the full catalog, so they
 * always pass. Legacy sessions that pre-date role-aware login have no
 * permission list — stay permissive there and let the server enforce.
 */
export function can(permission: string): boolean {
  const perms = getAuthSession()?.permissions;
  if (!perms) return true;
  return perms.includes(permission);
}

/** True when the member holds at least one of the given permissions. */
export function canAny(permissions: string[]): boolean {
  const perms = getAuthSession()?.permissions;
  if (!perms) return true;
  return permissions.some((p) => perms.includes(p));
}

/**
 * True for the account owner. Tenant-login sessions carry staffRole ('owner'
 * for the owner); apex (platform-token) sessions are always the owner and
 * carry none. A legacy session without a role reads as owner too — the
 * owner-only endpoints are enforced server-side regardless.
 */
export function isOwnerSession(): boolean {
  const role = getAuthSession()?.staffRole;
  return !role || role === 'owner';
}
