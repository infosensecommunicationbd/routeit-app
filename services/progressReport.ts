import { fetchWithDiagnostics, parseApiEnvelope } from './http';

import { getAuthSession } from './auth';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/**
 * Auth headers for the write endpoints.
 *
 * Reading the tracker stays public, but writing is now platform-admin only —
 * an unauthenticated PUT meant anyone who found the endpoint could rewrite
 * the roadmap. The token is whatever session the console already holds; these
 * calls only ever run from the admin panel.
 */
function writeHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  const token = getAuthSession()?.token;
  if (token) headers.Authorization = `Bearer ${token}`;

  return headers;
}

export type ProgressStatus = 'todo' | 'partial' | 'done';

export interface ProgressOverride {
  item_id: string;
  status: ProgressStatus;
  note: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

interface ItemsEnvelope {
  items: ProgressOverride[];
}

interface SingleEnvelope {
  item: ProgressOverride;
}

const ENDPOINT = `${API_BASE_URL}/platform/progress-report/items`;

export async function fetchProgressOverrides(): Promise<ProgressOverride[]> {
  const response = await fetchWithDiagnostics(ENDPOINT, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  }, { label: 'GET /platform/progress-report/items' });
  const env = await parseApiEnvelope<ItemsEnvelope>(response);
  if (!env.success || !env.data) {
    throw new Error(env.message || 'Failed to load progress overrides');
  }
  return env.data.items ?? [];
}

export async function upsertProgressOverride(
  itemId: string,
  status: ProgressStatus,
  note: string | null,
  updatedBy?: string,
): Promise<ProgressOverride> {
  const response = await fetchWithDiagnostics(`${ENDPOINT}/${encodeURIComponent(itemId)}`, {
    method: 'PUT',
    headers: writeHeaders(),
    body: JSON.stringify({ status, note, updated_by: updatedBy ?? null }),
  }, { label: `PUT /platform/progress-report/items/${itemId}` });
  const env = await parseApiEnvelope<SingleEnvelope>(response);
  if (!env.success || !env.data) {
    throw new Error(env.message || 'Failed to save progress override');
  }
  return env.data.item;
}

export async function deleteProgressOverride(itemId: string): Promise<void> {
  const response = await fetchWithDiagnostics(`${ENDPOINT}/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    headers: writeHeaders(),
  }, { label: `DELETE /platform/progress-report/items/${itemId}` });
  const env = await parseApiEnvelope<unknown>(response);
  if (!env.success) {
    throw new Error(env.message || 'Failed to reset progress override');
  }
}
