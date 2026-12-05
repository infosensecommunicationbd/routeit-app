import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Platform configuration: feature flags, app releases, notification templates,
 * and the settings that were previously an env edit or nothing at all.
 *
 * Two of these back services that shipped months ago with no UI at all — the
 * feature flag resolver that drives the mobile apps, and the release pipeline
 * that publishes APKs. Nothing here is new behaviour; it is the reach.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

// ---------------------------------------------------------------- //
// Types                                                             //
// ---------------------------------------------------------------- //

export type FlagScope = 'customer' | 'driver' | 'merchant' | 'all';

export interface FeatureFlagRow {
  id: number;
  name: string;
  enabled: boolean;
  scope: FlagScope;
  tenant_id: string | null;
  tenant_name: string | null;
  description: string | null;
  updated_at: string | null;
}

/**
 * A flag is one concept with a global value and any number of per-merchant
 * overrides — the shape the resolver actually has. A flat list would read as
 * several unrelated flags that happen to share a name.
 */
export interface FeatureFlagGroup {
  name: string;
  global: FeatureFlagRow[] | null;
  overrides: FeatureFlagRow[];
}

export interface FeatureFlagsPayload {
  flags: FeatureFlagGroup[];
  scopes: FlagScope[];
  merchants: Array<{ id: string; name: string }>;
}

export interface AppReleaseRow {
  id: number;
  app: string;
  platform: string;
  version_name: string;
  version_code: number;
  file_size: number;
  sha256: string;
  release_notes: string | null;
  is_published: boolean;
  download_count: number;
  uploaded_by: string | null;
  created_at: string | null;
}

export interface UpdatePolicy {
  app: string;
  /** Null means nobody is forced to update. */
  min_supported_version_code: number | null;
  force_update_message: string | null;
  /** What is rolled out on Google Play, recorded by hand after each Play
   *  Console release. Store builds older than this build number prompt to
   *  update via the listing. Null until recorded. */
  store_version_name: string | null;
  store_version_code: number | null;
  /** Listing URL override; null means the per-app default below. */
  store_url: string | null;
  store_release_notes: string | null;
  store_url_default: string | null;
}

/** Any subset may be sent; a present key with null clears that field. */
export interface UpdatePolicyInput {
  min_supported_version_code?: number | null;
  force_update_message?: string | null;
  store_version_name?: string | null;
  store_version_code?: number | null;
  store_url?: string | null;
  store_release_notes?: string | null;
}

export interface ReleasesPayload {
  releases: AppReleaseRow[];
  policies: UpdatePolicy[];
}

export interface NotificationTemplateRow {
  id: number;
  event_key: string;
  channel: string;
  audience: 'merchant' | 'customer' | 'driver';
  locale: string;
  subject: string | null;
  body: string;
  is_active: boolean;
  updated_at: string | null;
}

export interface TemplatesPayload {
  templates: NotificationTemplateRow[];
  events: string[];
  channels: string[];
  audiences: Array<'merchant' | 'customer' | 'driver'>;
  variables: Record<string, string[]>;
}

/**
 * Who the platform invoices AS. Served resolved (defaults filled in); a blank
 * saved for any field falls back to the default rather than erasing it.
 */
export interface BillingIdentity {
  legal_name: string;
  trade_name: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  country: string | null;
  tax_id: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  payment_instructions: string | null;
  terms_days: number;
  footer_note: string | null;
}

export interface PlatformSettings {
  maintenance_mode: boolean;
  maintenance_message: string | null;
  announcement: string | null;
  announcement_level: 'info' | 'warning' | 'critical';
  announcement_until: string | null;
  signups_open: boolean;
  require_merchant_approval: boolean;
  default_plan_id: number | null;
  signup_country_ids: number[] | null;
  billing_identity: BillingIdentity;
}

export interface SettingsPayload {
  settings: PlatformSettings;
  plans: Array<{ id: number; name: string; key: string }>;
}

// ---------------------------------------------------------------- //
// Request helper                                                    //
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

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/admin${path}`,
    { ...init, headers: authHeaders() },
    { label: `config ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data as T;
}

// ---------------------------------------------------------------- //
// Feature flags                                                     //
// ---------------------------------------------------------------- //

export function fetchFeatureFlags(): Promise<FeatureFlagsPayload> {
  return api<FeatureFlagsPayload>('/feature-flags');
}

export async function createFeatureFlag(input: {
  name: string;
  scope: FlagScope;
  tenant_id?: string | null;
  enabled?: boolean;
  description?: string | null;
}): Promise<FeatureFlagRow> {
  const data = await api<{ flag: FeatureFlagRow }>('/feature-flags', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.flag;
}

export async function updateFeatureFlag(
  flagId: number,
  input: { enabled?: boolean; description?: string | null },
): Promise<FeatureFlagRow> {
  const data = await api<{ flag: FeatureFlagRow }>(`/feature-flags/${flagId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.flag;
}

export function deleteFeatureFlag(flagId: number): Promise<unknown> {
  return api<unknown>(`/feature-flags/${flagId}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------- //
// App releases                                                      //
// ---------------------------------------------------------------- //

export function fetchReleases(): Promise<ReleasesPayload> {
  return api<ReleasesPayload>('/releases');
}

export function updateRelease(
  releaseId: number,
  input: { is_published?: boolean; release_notes?: string | null },
): Promise<unknown> {
  return api<unknown>(`/releases/${releaseId}`, { method: 'PATCH', body: JSON.stringify(input) });
}

export function updateUpdatePolicy(app: string, input: UpdatePolicyInput): Promise<unknown> {
  return api<unknown>(`/releases/policies/${app}`, { method: 'PUT', body: JSON.stringify(input) });
}

// ---------------------------------------------------------------- //
// Notification templates                                            //
// ---------------------------------------------------------------- //

export function fetchTemplates(audience?: string): Promise<TemplatesPayload> {
  return api<TemplatesPayload>(`/notification-templates${audience ? `?audience=${audience}` : ''}`);
}

export async function saveTemplate(input: {
  event_key: string;
  channel: string;
  audience: string;
  locale?: string;
  subject?: string | null;
  body: string;
  is_active?: boolean;
}): Promise<NotificationTemplateRow> {
  const data = await api<{ template: NotificationTemplateRow }>('/notification-templates', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.template;
}

export function deleteTemplate(templateId: number): Promise<unknown> {
  return api<unknown>(`/notification-templates/${templateId}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------- //
// Platform settings                                                 //
// ---------------------------------------------------------------- //

export function fetchPlatformSettings(): Promise<SettingsPayload> {
  return api<SettingsPayload>('/settings');
}

export function updatePlatformSettings(input: Partial<PlatformSettings>): Promise<unknown> {
  return api<unknown>('/settings', { method: 'PUT', body: JSON.stringify(input) });
}

// ---------------------------------------------------------------- //
// Integration visibility                                            //
// ---------------------------------------------------------------- //

/** One switch as the API describes it; labels live on the API only. */
export interface IntegrationSwitchRow {
  key: string;
  label: string;
  description: string;
  group: string;
  enabled: boolean;
}

export async function fetchIntegrationSwitches(): Promise<IntegrationSwitchRow[]> {
  const data = await api<{ switches: IntegrationSwitchRow[] }>('/integration-visibility');
  return data.switches;
}

export async function updateIntegrationSwitches(changes: Record<string, boolean>): Promise<IntegrationSwitchRow[]> {
  const data = await api<{ switches: IntegrationSwitchRow[] }>('/integration-visibility', {
    method: 'PUT',
    body: JSON.stringify({ switches: changes }),
  });
  return data.switches;
}

/** Human-readable file size for a release binary. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}
