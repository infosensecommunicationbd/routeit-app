import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

export interface ApiAddress {
  id: number;
  label: string;
  street: string;
  city: string | null;
  state: string | null;
  country: string;
  country_id: number | null;
  state_id: number | null;
  city_id: number | null;
  postal_code: string | null;
  phone: string | null;
  /** Contact email captured during address creation. Persisted on the
   *  row alongside phone so the merchant has both contact methods for
   *  the delivery. Optional. */
  email: string | null;
  /** Pinned coordinates persisted alongside the address. Required for
   *  delivery routing, driver proximity, and the live tracking pins. */
  latitude: number | null;
  longitude: number | null;
  is_default: boolean;
  /** Marks this address as the customer's billing address. One per
   *  customer (enforced server-side mirroring the is_default
   *  invariant). */
  is_billing: boolean;
  /** Set when the address is in the customer's trash (soft-deleted).
   *  Null/absent for active addresses. Drives the "Deleted on …"
   *  subtitle in the trash view. */
  deleted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateAddressPayload {
  label: string;
  street: string;
  postal_code?: string;
  phone?: string;
  email?: string;
  country_id?: number | null;
  state_id?: number | null;
  city_id?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  is_default?: boolean;
  is_billing?: boolean;
}

export interface UpdateAddressPayload {
  label?: string;
  street?: string;
  postal_code?: string;
  phone?: string;
  email?: string;
  country_id?: number | null;
  state_id?: number | null;
  city_id?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  is_default?: boolean;
  is_billing?: boolean;
}

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function getSessionInfo(): { token: string; tenantDomain?: string } {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return { token: session.token, tenantDomain: session.tenant?.domain };
}

async function tenantRequest<T>(
  method: string,
  path: string,
  body?: Record<string, unknown>
): Promise<T> {
  const { token, tenantDomain } = getSessionInfo();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const init: RequestInit = { method, headers };
  if (body) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}${path}`,
    init,
    { label: `addresses ${method.toLowerCase()} ${path}` }
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

export async function fetchAddresses(
  opts: { trash?: 'active' | 'only' } = {},
): Promise<{ addresses: ApiAddress[]; trashed_count: number }> {
  const query = opts.trash === 'only' ? '?trash=only' : '';
  return tenantRequest<{ addresses: ApiAddress[]; trashed_count: number }>('GET', `/auth/addresses${query}`);
}

export async function createAddress(payload: CreateAddressPayload): Promise<{ address: ApiAddress }> {
  return tenantRequest<{ address: ApiAddress }>('POST', '/auth/addresses', payload as unknown as Record<string, unknown>);
}

export async function updateAddress(addressId: number, payload: UpdateAddressPayload): Promise<{ address: ApiAddress }> {
  return tenantRequest<{ address: ApiAddress }>('PATCH', `/auth/addresses/${addressId}`, payload as unknown as Record<string, unknown>);
}

/** Soft-delete (move to trash). The backend now keeps the row and sets
 *  `deleted_at`; restore brings it back. Trashing the default promotes
 *  the next active address server-side. */
export async function deleteAddress(addressId: number): Promise<void> {
  await tenantRequest<unknown>('DELETE', `/auth/addresses/${addressId}`);
}

/** Restore a trashed address back to the active list (non-default). */
export async function restoreAddress(addressId: number): Promise<{ address: ApiAddress }> {
  return tenantRequest<{ address: ApiAddress }>('POST', `/auth/addresses/${addressId}/restore`);
}

/** Permanently delete a trashed address ("Delete forever"). */
export async function forceDeleteAddress(addressId: number): Promise<void> {
  await tenantRequest<unknown>('DELETE', `/auth/addresses/${addressId}/force`);
}

/** Bulk move addresses to trash — accepts numeric address ids. */
export async function bulkTrashAddresses(ids: number[]): Promise<{ archived: number }> {
  return tenantRequest<{ archived: number }>('POST', '/auth/addresses/bulk-delete', { ids });
}

/** Bulk restore counterpart. */
export async function bulkRestoreAddresses(ids: number[]): Promise<{ restored: number }> {
  return tenantRequest<{ restored: number }>('POST', '/auth/addresses/bulk-restore', { ids });
}

export async function setDefaultAddress(addressId: number): Promise<{ address: ApiAddress }> {
  return tenantRequest<{ address: ApiAddress }>('POST', `/auth/addresses/${addressId}/set-default`);
}
