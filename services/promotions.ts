import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { getAuthSession } from './auth';

/* ------------------------------------------------------------------ */
/*  Merchant-side CRUD                                                 */
/* ------------------------------------------------------------------ */

/**
 * Full promo record as the merchant Banners settings page sees it.
 * Mirrors what GET /platform/merchant/promotions returns. The
 * customer-facing CustomerPromotionSlide further down is a filtered /
 * sanitised view of the same row.
 */
export interface MerchantPromotion {
  id: number;
  title: string;
  /** Optional second-line headline rendered in the accent shade so
   *  the eye lands on the value prop. e.g. title="Need a hand?"
   *  title_accent="We are one tap away." */
  title_accent: string | null;
  body: string;
  /** Optional small uppercase pill above the headline. e.g. "NEW",
   *  "Support", "Sale". */
  badge: string | null;
  cta_label: string | null;
  cta_to: string | null;
  cta_href: string | null;
  gradient: string;
  accent: string;
  image_url: string | null;
  image_alt: string | null;
  valid_from: string | null;
  valid_until: string | null;
  sort_order: number;
  is_active: boolean;
  impressions: number;
  clicks: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface MerchantPromotionDraft {
  title: string;
  title_accent?: string | null;
  body: string;
  badge?: string | null;
  cta_label?: string | null;
  cta_to?: string | null;
  cta_href?: string | null;
  gradient?: string | null;
  accent?: string | null;
  image_alt?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  sort_order?: number | null;
  is_active?: boolean;
}

function getTenantId(): string | undefined {
  return getAuthSession()?.tenant?.id;
}

function merchantHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const session = getAuthSession();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extra,
  };
  if (session?.token) headers['Authorization'] = `Bearer ${session.token}`;
  if (session?.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;
  return headers;
}

function withTenantQs(path: string): string {
  const tenantId = getTenantId();
  if (!tenantId) return path;
  return path + (path.includes('?') ? '&' : '?') + 'tenant_id=' + encodeURIComponent(tenantId);
}

async function merchantApi<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const isJson = body !== undefined;
  const url = `${API_BASE_URL}${withTenantQs(path)}`;
  const headers = merchantHeaders(isJson ? { 'Content-Type': 'application/json' } : {});
  const init: RequestInit = { method, headers };
  if (isJson) {
    init.body = JSON.stringify({
      ...body,
      tenant_id: getTenantId(),
    });
  }
  const response = await fetchWithDiagnostics(url, init, { label: `promotions ${method.toLowerCase()} ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Promotion request failed');
  }
  return payload.data;
}

export async function fetchMerchantPromotions(): Promise<MerchantPromotion[]> {
  const data = await merchantApi<{ promotions: MerchantPromotion[] }>('GET', '/platform/merchant/promotions');
  return Array.isArray(data.promotions) ? data.promotions : [];
}

export async function createMerchantPromotion(draft: MerchantPromotionDraft): Promise<MerchantPromotion> {
  const data = await merchantApi<{ promotion: MerchantPromotion }>(
    'POST',
    '/platform/merchant/promotions',
    draft as unknown as Record<string, unknown>,
  );
  return data.promotion;
}

export async function updateMerchantPromotion(
  id: number,
  patch: Partial<MerchantPromotionDraft>,
): Promise<MerchantPromotion> {
  const data = await merchantApi<{ promotion: MerchantPromotion }>(
    'PATCH',
    `/platform/merchant/promotions/${id}`,
    patch as Record<string, unknown>,
  );
  return data.promotion;
}

export async function deleteMerchantPromotion(id: number): Promise<void> {
  await merchantApi<unknown>('DELETE', `/platform/merchant/promotions/${id}`);
}

/**
 * Upload (or replace) a promo's creative image. multipart/form-data
 * because the server stores the file to disk; the resulting absolute
 * URL is written back to promotion.image_url so the customer endpoint
 * can serve it.
 */
export async function uploadMerchantPromotionImage(
  id: number,
  file: File,
  imageAlt?: string,
): Promise<MerchantPromotion> {
  const form = new FormData();
  form.append('image', file);
  if (imageAlt) form.append('image_alt', imageAlt);
  const tenantId = getTenantId();
  if (tenantId) form.append('tenant_id', tenantId);

  const url = `${API_BASE_URL}/platform/merchant/promotions/${id}/image`;
  const response = await fetchWithDiagnostics(
    url,
    { method: 'POST', headers: merchantHeaders(), body: form },
    { label: 'promotions upload image' },
  );
  const payload = await parseApiEnvelope<{ promotion: MerchantPromotion }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Image upload failed');
  }
  return payload.data.promotion;
}

export async function deleteMerchantPromotionImage(id: number): Promise<MerchantPromotion> {
  const data = await merchantApi<{ promotion: MerchantPromotion }>(
    'DELETE',
    `/platform/merchant/promotions/${id}/image`,
  );
  return data.promotion;
}

export async function reorderMerchantPromotions(orderedIds: number[]): Promise<MerchantPromotion[]> {
  const data = await merchantApi<{ promotions: MerchantPromotion[] }>(
    'POST',
    '/platform/merchant/promotions/reorder',
    { order: orderedIds },
  );
  return data.promotions;
}

/**
 * Tenant-level master switch for the customer-dashboard banner.
 * Distinct from the per-row pause — this hides the entire banner
 * system on the customer storefront in one click.
 */
export async function fetchMerchantPromotionsSettings(): Promise<{ enabled: boolean }> {
  const data = await merchantApi<{ enabled: boolean }>(
    'GET',
    '/platform/merchant/promotions/settings',
  );
  return { enabled: data.enabled !== false };
}

export async function updateMerchantPromotionsSettings(
  enabled: boolean,
): Promise<{ enabled: boolean }> {
  const data = await merchantApi<{ enabled: boolean }>(
    'PATCH',
    '/platform/merchant/promotions/settings',
    { enabled },
  );
  return { enabled: data.enabled !== false };
}

/* ------------------------------------------------------------------ */
/*  Customer-facing read + analytics (existing)                        */
/* ------------------------------------------------------------------ */

/**
 * Customer-dashboard promotional banner API client. Backs the
 * PromoBanner component on the customer dashboard.
 *
 * The list endpoint returns slides the merchant configured for this
 * tenant, filtered by valid_from / valid_until + is_active. The two
 * counter endpoints record impressions (fired once when a slide is
 * first shown) and clicks (fired when a customer taps the CTA).
 */

export interface CustomerPromotionSlide {
  /** Stable backend id rendered as a string (the banner uses it for
   *  React keys + localStorage dismissal flags). */
  id: string;
  /** Absolute image URL — the primary visual. Slides without an
   *  image_url are filtered out client-side so the banner is always
   *  image-first. */
  image_url?: string | null;
  /** Accessibility text for the image. Defaults to the title when
   *  the admin didn't supply explicit alt copy. */
  image_alt?: string | null;
  title: string;
  /** Optional second-line headline rendered in the accent shade. */
  title_accent?: string | null;
  body: string;
  /** Optional small uppercase pill above the headline. */
  badge?: string | null;
  cta_label?: string | null;
  /** Internal route — takes precedence over cta_href when both set. */
  cta_to?: string | null;
  /** External URL — opens in a new tab. */
  cta_href?: string | null;
  /** Tailwind gradient classes — fallback tint behind a broken /
   *  loading image, not the standalone design. */
  gradient: string;
  /** Hex/CSS color reserved for the loading shimmer. */
  accent: string;
  /** ISO 8601 deadline when the slide auto-hides (null = no
   *  expiry). The banner uses this to filter client-side too in
   *  case a long-lived page outlives the slide's window. */
  valid_until?: string | null;
}

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function authHeaders(): Record<string, string> {
  const session = getAuthSession();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (session?.token) headers['Authorization'] = `Bearer ${session.token}`;
  if (session?.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;
  return headers;
}

/**
 * Customer-facing response envelope. `enabled` is the tenant-level
 * master switch — when the merchant disabled the banner system
 * entirely it lands here as false + slides=[], and the storefront
 * hides the PromoBanner with no compile-time fallback.
 */
export interface CustomerPromotionsResponse {
  enabled: boolean;
  slides: CustomerPromotionSlide[];
}

/**
 * Fetch the active promotional slides for the signed-in customer's
 * tenant. Returns `{ enabled: true, slides: [] }` on failure so the
 * caller's branching (fall back to defaults when enabled+empty vs
 * hide entirely when disabled) stays clean.
 */
export async function fetchCustomerPromotions(): Promise<CustomerPromotionsResponse> {
  try {
    const response = await fetchWithDiagnostics(`${API_BASE_URL}/customer/promotions`, {
      method: 'GET',
      headers: authHeaders(),
    }, { label: 'promotions get /customer/promotions' });
    const payload = await parseApiEnvelope<CustomerPromotionsResponse>(response);
    if (!response.ok || !payload.success || !payload.data) {
      return { enabled: true, slides: [] };
    }
    const data = payload.data;
    return {
      enabled: data.enabled !== false, // default true on legacy responses
      slides: Array.isArray(data.slides) ? data.slides : [],
    };
  } catch {
    // Best-effort — banner falls back to default slides on any failure
    // (offline, 401 from an unauthenticated mount, backend not migrated
    // yet, etc.). No reason to surface the error to the customer.
    return { enabled: true, slides: [] };
  }
}

/**
 * Only slides the merchant created have a row to count against, and those
 * carry a numeric id. The banner's built-in fallback slides ("default-…")
 * exist only in the app, so there is nothing to record for them.
 */
const isTrackablePromotionId = (id: string): boolean => /^\d+$/.test(String(id ?? ''));

/**
 * Fire-and-forget impression bump. The banner calls this the first
 * time it renders a particular slide. We swallow errors so an
 * analytics blip never breaks the customer experience.
 */
export async function recordPromotionImpression(id: string): Promise<void> {
  if (!isTrackablePromotionId(id)) return;
  try {
    await fetchWithDiagnostics(`${API_BASE_URL}/customer/promotions/${encodeURIComponent(id)}/impression`, {
      method: 'POST',
      headers: authHeaders(),
    }, { label: 'promotions post impression' });
  } catch {
    // Telemetry-only — never throw.
  }
}

/**
 * Fire-and-forget click bump. Called from the banner's CTA handler
 * before navigating away. Same swallow-on-error contract as impressions.
 */
export async function recordPromotionClick(id: string): Promise<void> {
  if (!isTrackablePromotionId(id)) return;
  try {
    await fetchWithDiagnostics(`${API_BASE_URL}/customer/promotions/${encodeURIComponent(id)}/click`, {
      method: 'POST',
      headers: authHeaders(),
    }, { label: 'promotions post click' });
  } catch {
    // Telemetry-only — never throw.
  }
}
