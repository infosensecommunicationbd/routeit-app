import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { prepareImageForUpload } from '../utils/imageUpload';

/**
 * White-labelling: a merchant's own branding, and their own domain.
 *
 * Two audiences in one module because they share the payload shapes — the
 * merchant editing their brand, and the platform admin deciding who is allowed
 * to. They authenticate differently (tenant session vs platform-admin token),
 * hence the two request helpers below.
 */

// ----- Types -----

export interface WhitelabelSettings {
  /** Retired as a setting — the API always resolves this to the business
   *  name now. Kept in the shape because older payloads still carry it. */
  portal_name: string | null;
  primary_color: string;
  accent_color: string;
  favicon_url: string | null;
  /** The merchant's own photo for the sign-in pages and portal home. */
  hero_image_url: string | null;
  email_from_name: string | null;
  /** Only applied once the domain it belongs to is verified. */
  email_from_address: string | null;
  hide_routeit_branding: boolean;
  support_email: string | null;
  support_url: string | null;
}

export type DomainStatus = 'pending' | 'verified' | 'active' | 'failed';

export interface DnsRecord {
  type: string;
  name: string;
  value: string;
  purpose: string;
}

export interface CustomDomain {
  id: number;
  hostname: string;
  status: DomainStatus;
  verified_at: string | null;
  last_checked_at: string | null;
  last_error: string | null;
  dns: DnsRecord[];
}

/**
 * Why white-label is (or is not) applied. `admin_override` is the platform
 * switch; `plan` means the merchant's plan decides — and `enabled` says what
 * it decided. Anything else is the entitlement service's own reasons (no
 * subscription, inactive subscription) and reads as "ask the plan".
 */
export type WhitelabelSource = 'admin_override' | 'plan' | string;

export interface WhitelabelState {
  /** Whether the platform currently APPLIES this merchant's branding. */
  enabled: boolean;
  source: WhitelabelSource;
  settings: WhitelabelSettings;
  /** The Routeit baseline the form compares against for its reset control.
   *  Optional only so a dashboard build ahead of the API still loads. */
  defaults?: WhitelabelSettings;
  domains: CustomDomain[];
}

/** One row of the admin overview. */
export interface AdminWhitelabelMerchant {
  tenant_id: string;
  name: string;
  code: string | null;
  domain: string | null;
  /** Effective: the admin override OR the plan. */
  enabled: boolean;
  source: WhitelabelSource;
  /** The raw platform switch — the only thing the admin toggle changes. */
  override: boolean;
  settings: WhitelabelSettings;
  domains: CustomDomain[];
}

export interface AdminCustomDomain extends CustomDomain {
  tenant_id: string;
  merchant_name: string | null;
}

// ----- Request helpers -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/** Merchant session — carries the tenant domain so the API resolves it. */
async function merchantRequest<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;

  const init: RequestInit = { method, headers };
  if (body) {
    // Copy before adding tenant_id. Callers pass React state straight in —
    // the branding form hands over its `settings` object — and mutating it
    // here would write a stray tenant_id into component state.
    const payload: Record<string, unknown> = { ...body };
    // The API resolves the tenant from the session, but id-only callers still
    // send it — matches every other merchant service in this folder.
    if (session.tenant?.id) payload.tenant_id = session.tenant.id;
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(payload);
  }

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    init,
    { label: `whitelabel ${method.toLowerCase()} ${path}` },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

/** Platform-admin token — no tenant header; these endpoints are cross-tenant. */
async function adminRequest<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };

  const init: RequestInit = { method, headers };
  if (body) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    init,
    { label: `admin-whitelabel ${method.toLowerCase()} ${path}` },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

// ----- Merchant -----

export function fetchWhitelabel(): Promise<WhitelabelState> {
  return merchantRequest<WhitelabelState>('GET', '/platform/merchant/whitelabel');
}

export type WhitelabelSaveResult = { enabled: boolean; source: WhitelabelSource; settings: WhitelabelSettings };

/** Merchant session, multipart — the branding image uploads. No Content-Type
 *  header: the browser sets it, boundary included, from the FormData. */
async function merchantFormRequest<T>(method: string, path: string, form: FormData): Promise<T> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;
  if (session.tenant?.id) form.append('tenant_id', session.tenant.id);

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    { method, headers, body: form },
    { label: `whitelabel ${method.toLowerCase()} ${path}` },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

/** Upload a favicon (.ico/.png/.svg). Applies immediately — no save step. */
export async function uploadWhitelabelFavicon(file: File): Promise<WhitelabelSaveResult> {
  const form = new FormData();
  form.append('favicon', await prepareImageForUpload(file, { maxDimension: 512, format: 'auto' }));
  return merchantFormRequest('POST', '/platform/merchant/whitelabel/favicon', form);
}

export function deleteWhitelabelFavicon(): Promise<WhitelabelSaveResult> {
  return merchantRequest('DELETE', '/platform/merchant/whitelabel/favicon');
}

/** Upload the portal hero image. Applies immediately — no save step. */
export async function uploadWhitelabelHeroImage(file: File): Promise<WhitelabelSaveResult> {
  const form = new FormData();
  form.append('hero_image', await prepareImageForUpload(file, { maxDimension: 1920, format: 'jpeg' }));
  return merchantFormRequest('POST', '/platform/merchant/whitelabel/hero-image', form);
}

export function deleteWhitelabelHeroImage(): Promise<WhitelabelSaveResult> {
  return merchantRequest('DELETE', '/platform/merchant/whitelabel/hero-image');
}

export function saveWhitelabel(
  patch: Partial<WhitelabelSettings>,
): Promise<{ enabled: boolean; source: WhitelabelSource; settings: WhitelabelSettings }> {
  return merchantRequest('PUT', '/platform/merchant/whitelabel', patch as Record<string, unknown>);
}

/**
 * Routeit's own primary colour, used only when the API did not say what the
 * default is (WhitelabelState.defaults). The server's copy is the one that
 * counts; this exists so the reset control still renders against something.
 */
export const ROUTEIT_PRIMARY_COLOR = '#2548AB';

/** Whether a merchant colour is the platform default, however it was typed. */
export function isDefaultBrandColor(value: string | null | undefined, defaultColor: string): boolean {
  return (value ?? '').trim().toLowerCase() === defaultColor.trim().toLowerCase();
}

/**
 * Put the colours back to Routeit's. The API reads an explicit null as
 * "clear my override", so this is the ordinary save with nulls — no endpoint
 * of its own — and the response carries the restored values. Nothing else in
 * the brand is sent, so unsaved edits elsewhere on the form are not touched.
 */
export function resetWhitelabelColors(): Promise<{ enabled: boolean; source: WhitelabelSource; settings: WhitelabelSettings }> {
  return merchantRequest('PUT', '/platform/merchant/whitelabel', { primary_color: null, accent_color: null });
}

export function claimDomain(hostname: string): Promise<{ domain: CustomDomain; dns: DnsRecord[] }> {
  return merchantRequest('POST', '/platform/merchant/whitelabel/domains', { hostname });
}

export function verifyDomain(domainId: number): Promise<{ domain: CustomDomain }> {
  return merchantRequest('POST', `/platform/merchant/whitelabel/domains/${domainId}/verify`);
}

export function deleteDomain(domainId: number): Promise<unknown> {
  return merchantRequest('DELETE', `/platform/merchant/whitelabel/domains/${domainId}`);
}

// ----- Platform admin -----

export function fetchAdminWhitelabel(): Promise<{ merchants: AdminWhitelabelMerchant[] }> {
  return adminRequest('GET', '/platform/admin/whitelabel');
}

export function setMerchantWhitelabel(
  tenantId: string,
  enabled: boolean,
): Promise<{ tenant_id: string; enabled: boolean; source: WhitelabelSource; override: boolean }> {
  return adminRequest('PATCH', `/platform/admin/whitelabel/merchants/${encodeURIComponent(tenantId)}`, { enabled });
}

export function fetchAdminDomains(status?: DomainStatus): Promise<{ domains: AdminCustomDomain[] }> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return adminRequest('GET', `/platform/admin/whitelabel/domains${qs}`);
}

export function adminVerifyDomain(domainId: number): Promise<{ domain: CustomDomain }> {
  return adminRequest('POST', `/platform/admin/whitelabel/domains/${domainId}/verify`);
}

export function setDomainActive(domainId: number, active: boolean): Promise<{ domain: CustomDomain }> {
  return adminRequest('PATCH', `/platform/admin/whitelabel/domains/${domainId}/active`, { active });
}

// ----- Shared presentation -----

export interface DomainStatusMeta {
  label: string;
  cls: string;
  hint: string;
}

/**
 * Badge styling for a domain's state, shared by both screens.
 *
 * Read it through {@link domainStatusMeta} rather than indexing directly: the
 * status is whatever the API sent, and an unrecognised value indexing to
 * `undefined` would take the whole list down on `.cls`.
 */
export const DOMAIN_STATUS_META: Record<DomainStatus, DomainStatusMeta> = {
  pending: {
    label: 'Pending',
    cls: 'bg-amber-50 text-amber-700 border-amber-200',
    hint: 'Waiting for the DNS records to appear. This can take up to an hour.',
  },
  verified: {
    label: 'Verified',
    cls: 'bg-blue-50 text-blue-700 border-blue-200',
    hint: 'Ownership confirmed. Routeit will switch it on once the certificate is ready.',
  },
  active: {
    label: 'Live',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    hint: 'Serving your portal.',
  },
  failed: {
    label: 'Check failed',
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
    hint: 'A record was found but it does not match. Check the value and try again.',
  },
};

/** Badge styling for a status, tolerating one this build has not seen. */
export function domainStatusMeta(status: string): DomainStatusMeta {
  return (
    DOMAIN_STATUS_META[status as DomainStatus] ?? {
      label: status || 'Unknown',
      cls: 'bg-gray-50 text-gray-600 border-gray-200',
      hint: '',
    }
  );
}
