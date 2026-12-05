import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Marketing content: the blog, legal documents, the feature catalogue, and the
 * public pricing tiers.
 *
 * ## Every public reader falls back
 *
 * All four tables ship empty. Each public fetch here resolves to an empty
 * collection (or null) rather than throwing, and each caller keeps its existing
 * hardcoded content in that case. That contract is what lets this ship without
 * a content migration — nothing on the site changes until an admin publishes.
 *
 * The public fetchers therefore swallow their own errors: a marketing page must
 * not break because an API call failed, when it has perfectly good built-in
 * content to fall back on.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

// ---------------------------------------------------------------- //
// Types                                                             //
// ---------------------------------------------------------------- //

export interface BlogPostSummary {
  id: number;
  slug: string;
  title: string;
  excerpt: string | null;
  category: string | null;
  cover_image: string | null;
  author_name: string | null;
  tags: string[];
  seo_title: string;
  seo_description: string | null;
  is_published: boolean;
  published_at: string | null;
  view_count: number;
  created_at: string | null;
}

export interface BlogPostFull extends BlogPostSummary {
  body: string;
}

export interface LegalDocumentRow {
  id: number;
  slug: string;
  version: number;
  title: string;
  body: string;
  summary_of_changes: string | null;
  is_published: boolean;
  effective_at: string | null;
  created_at: string | null;
  /** Admin listing only. */
  acceptance_count?: number;
  is_current?: boolean;
}

export interface MarketingFeatureRow {
  id: number;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  category: string | null;
  /** An icon *name* the frontend maps to a component — never markup. */
  icon: string | null;
  highlights: string[];
  is_published: boolean;
  sort_order: number;
}

export interface PublicPlan {
  key: string;
  name: string;
  description: string | null;
  price_cents: number;
  currency: string;
  interval: 'month' | 'year' | 'none';
  /**
   * Plans sharing a family are the same product at different intervals.
   * Null means standalone. What the monthly/annual switch groups on.
   */
  family_key?: string | null;
  /** Extra currencies this plan quotes in, as `{ eur: 4500 }` minor units. */
  currency_options?: Record<string, number>;
  trial_days: number;
  highlights: string[];
  /** Every known feature: enabled + limit (null = unlimited). */
  features?: Record<string, { enabled: boolean; limit_value: number | null }>;
}

/** A feature's label and grouping, for the comparison table. */
export interface PublicFeatureDefinition {
  key: string;
  label: string;
  description: string;
  group: string;
  is_limit: boolean;
  is_service: boolean;
  unit: string | null;
}

/**
 * An offer running right now, for a visitor who has not signed up.
 *
 * Only auto-applied campaigns reach this page. A code-gated offer was sent
 * to particular people for a reason, and publishing it openly hands it to
 * everyone.
 */
export interface PublicOffer {
  name: string;
  description: string | null;
  /** One human sentence for the offer, written by the server. */
  label: string;
  /** Empty means every plan. */
  plan_ids: number[];
  ends_at: string | null;
}

export interface PublicPricingPayload {
  plans: PublicPlan[];
  catalog?: PublicFeatureDefinition[];
  offers?: PublicOffer[];
}

// ---------------------------------------------------------------- //
// Request helpers                                                   //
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

async function adminApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/admin/content${path}`,
    { ...init, headers: authHeaders() },
    { label: `content ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data as T;
}

/**
 * Public read. Returns the fallback on any failure rather than throwing —
 * see the module docblock.
 */
async function publicApi<T>(path: string, fallback: T): Promise<T> {
  try {
    const response = await fetchWithDiagnostics(
      `${API_BASE_URL}/platform/content${path}`,
      { headers: { Accept: 'application/json' } },
      { label: `content GET ${path}` },
    );

    const payload = await parseApiEnvelope<T>(response);
    if (!response.ok || !payload.success || !payload.data) return fallback;

    return payload.data;
  } catch {
    return fallback;
  }
}

// ---------------------------------------------------------------- //
// Public reads                                                      //
// ---------------------------------------------------------------- //

export function fetchPublicPosts(
  category?: string,
): Promise<{ posts: BlogPostSummary[]; categories: string[] }> {
  const qs = category && category !== 'All' ? `?category=${encodeURIComponent(category)}` : '';
  return publicApi(`/posts${qs}`, { posts: [], categories: [] });
}

export function fetchPublicPost(slug: string): Promise<{ post: BlogPostFull } | { post: null }> {
  return publicApi(`/posts/${encodeURIComponent(slug)}`, { post: null });
}

export function fetchPublicLegalDocument(slug: string): Promise<{ document: LegalDocumentRow | null }> {
  return publicApi(`/legal/${encodeURIComponent(slug)}`, { document: null });
}

export function fetchPublicFeatures(): Promise<{ features: MarketingFeatureRow[] }> {
  return publicApi('/features', { features: [] });
}

/** Pricing tiers from the plan catalogue. Empty keeps the built-in tiers. */
export function fetchPublicPricing(): Promise<PublicPricingPayload> {
  return publicApi('/pricing', { plans: [], catalog: [], offers: [] });
}

// ---------------------------------------------------------------- //
// Admin: blog                                                       //
// ---------------------------------------------------------------- //

export async function fetchAdminPosts(): Promise<BlogPostFull[]> {
  const data = await adminApi<{ posts: BlogPostFull[] }>('/posts');
  return data.posts;
}

export interface BlogPostInput {
  title: string;
  slug?: string;
  excerpt?: string | null;
  body: string;
  category?: string | null;
  cover_image?: string | null;
  author_name?: string | null;
  tags?: string[] | null;
  seo_title?: string | null;
  seo_description?: string | null;
  is_published?: boolean;
  published_at?: string | null;
}

export async function saveBlogPost(input: BlogPostInput, postId?: number): Promise<BlogPostFull> {
  const data = await adminApi<{ post: BlogPostFull }>(postId ? `/posts/${postId}` : '/posts', {
    method: postId ? 'PATCH' : 'POST',
    body: JSON.stringify(input),
  });
  return data.post;
}

export function deleteBlogPost(postId: number): Promise<unknown> {
  return adminApi<unknown>(`/posts/${postId}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------- //
// Admin: legal                                                      //
// ---------------------------------------------------------------- //

export function fetchLegalDocuments(): Promise<{ documents: LegalDocumentRow[]; slugs: string[] }> {
  return adminApi<{ documents: LegalDocumentRow[]; slugs: string[] }>('/legal');
}

export async function createLegalVersion(input: {
  slug: string;
  title: string;
  body: string;
  summary_of_changes?: string | null;
  is_published?: boolean;
  effective_at?: string | null;
}): Promise<LegalDocumentRow> {
  const data = await adminApi<{ document: LegalDocumentRow }>('/legal', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.document;
}

export async function updateLegalVersion(
  documentId: number,
  input: { is_published?: boolean; effective_at?: string | null },
): Promise<LegalDocumentRow> {
  const data = await adminApi<{ document: LegalDocumentRow }>(`/legal/${documentId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.document;
}

// ---------------------------------------------------------------- //
// Admin: features                                                   //
// ---------------------------------------------------------------- //

export async function fetchAdminFeatures(): Promise<MarketingFeatureRow[]> {
  const data = await adminApi<{ features: MarketingFeatureRow[] }>('/features');
  return data.features;
}

export async function saveMarketingFeature(
  input: Partial<MarketingFeatureRow> & { name: string },
  featureId?: number,
): Promise<MarketingFeatureRow> {
  const data = await adminApi<{ feature: MarketingFeatureRow }>(
    featureId ? `/features/${featureId}` : '/features',
    { method: featureId ? 'PATCH' : 'POST', body: JSON.stringify(input) },
  );
  return data.feature;
}

export function deleteMarketingFeature(featureId: number): Promise<unknown> {
  return adminApi<unknown>(`/features/${featureId}`, { method: 'DELETE' });
}
