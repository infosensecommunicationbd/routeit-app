import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { getAuthSession } from './auth';

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

/** Lightweight shape returned by the gallery/list endpoints (no body). */
export interface HelpDocumentSummary {
  id: number;
  slug: string;
  title: string;
  category: string;
  summary: string | null;
  sort_order: number;
  updated_at: string | null;
}

/** Public article shape — summary fields + the markdown body. The public,
 *  unauthenticated endpoint deliberately omits every internal field
 *  (source_path / is_published / updated_by), so the public reader type must
 *  not advertise them. Mirrors the API's publicShape(). */
export interface PublicHelpDocument extends HelpDocumentSummary {
  body: string;
  created_at: string | null;
}

/** Full article incl. internal fields — admin index/create/update endpoints. */
export interface HelpDocument extends PublicHelpDocument {
  source_path: string | null;
  is_published: boolean;
  updated_by: string | null;
}

/** Create/update payload the admin editor sends. */
export interface HelpDocumentDraft {
  title: string;
  slug?: string;
  category: string;
  summary?: string | null;
  body: string;
  sort_order?: number | null;
  is_published?: boolean;
}

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/* ------------------------------------------------------------------ */
/*  Public reads (unauthenticated, like progress-report)              */
/* ------------------------------------------------------------------ */

/** Published docs for the public /help-center gallery. */
export async function fetchHelpDocuments(): Promise<HelpDocumentSummary[]> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/help-center/documents`,
    { method: 'GET', headers: { Accept: 'application/json' } },
    { label: 'help-center get documents' },
  );
  const payload = await parseApiEnvelope<{ documents: HelpDocumentSummary[] }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Failed to load help center');
  }
  return Array.isArray(payload.data.documents) ? payload.data.documents : [];
}

/** A single published article by slug. Throws on 404 / failure. Returns the
 *  public shape — the unauthenticated endpoint never sends internal fields. */
export async function fetchHelpDocument(slug: string): Promise<PublicHelpDocument> {
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/help-center/documents/${encodeURIComponent(slug)}`,
    { method: 'GET', headers: { Accept: 'application/json' } },
    { label: 'help-center get document' },
  );
  const payload = await parseApiEnvelope<{ document: PublicHelpDocument }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Article not found');
  }
  return payload.data.document;
}

/* ------------------------------------------------------------------ */
/*  Admin CRUD (platform_admin token)                                 */
/* ------------------------------------------------------------------ */

function adminHeaders(json = false): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
  };
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

async function adminApi<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const isJson = body !== undefined;
  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    { method, headers: adminHeaders(isJson), body: isJson ? JSON.stringify(body) : undefined },
    { label: `help-center admin ${method.toLowerCase()} ${path}` },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Help center request failed');
  }
  return payload.data;
}

/** Every doc incl. drafts — the admin management list. */
export async function fetchAdminHelpDocuments(): Promise<HelpDocument[]> {
  const data = await adminApi<{ documents: HelpDocument[] }>('GET', '/platform/admin/help-center/documents');
  return Array.isArray(data.documents) ? data.documents : [];
}

export async function createHelpDocument(draft: HelpDocumentDraft): Promise<HelpDocument> {
  const data = await adminApi<{ document: HelpDocument }>(
    'POST',
    '/platform/admin/help-center/documents',
    draft as unknown as Record<string, unknown>,
  );
  return data.document;
}

export async function updateHelpDocument(
  id: number,
  patch: Partial<HelpDocumentDraft>,
): Promise<HelpDocument> {
  const data = await adminApi<{ document: HelpDocument }>(
    'PATCH',
    `/platform/admin/help-center/documents/${id}`,
    patch as Record<string, unknown>,
  );
  return data.document;
}

export async function deleteHelpDocument(id: number): Promise<void> {
  await adminApi<{ deleted: boolean }>('DELETE', `/platform/admin/help-center/documents/${id}`);
}
