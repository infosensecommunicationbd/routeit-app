import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import type { ApiProduct, UpdateProductPayload, VariantDraft } from './inventory';

/**
 * Purchasing (Phase 3) API client — suppliers, purchase orders,
 * stocktakes and the low-stock reorder report. Kept separate from
 * services/inventory.ts so the catalog client stays lean; the request
 * plumbing mirrors it exactly (same envelope, same tenant header).
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');
const BASE = '/platform/merchant/inventory';

function getSessionInfo(): { token: string; tenantId?: string; tenantDomain?: string } {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return {
    token: session.token,
    tenantId: session.tenant?.id,
    tenantDomain: session.tenant?.domain,
  };
}

async function authorizedRequest<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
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
    { label: `purchasing ${method.toLowerCase()} ${path}` },
  );
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data as T;
}

function withTenant(body: Record<string, unknown>): Record<string, unknown> {
  const { tenantId } = getSessionInfo();
  if (tenantId) body.tenant_id = tenantId;
  return body;
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

// ----- Suppliers -----

export interface ApiSupplier {
  id: number;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  /** How many variants name this supplier as preferred (null on
   *  responses that didn't count). */
  variant_count: number | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupplierPayload {
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  is_active?: boolean;
}

export async function fetchSuppliers(trash: 'active' | 'only' = 'active'): Promise<{ suppliers: ApiSupplier[] }> {
  return authorizedRequest('GET', `${BASE}/suppliers${trash === 'only' ? '?trash=only' : ''}`);
}

export async function createSupplier(payload: SupplierPayload): Promise<{ supplier: ApiSupplier }> {
  return authorizedRequest('POST', `${BASE}/suppliers`, withTenant({ ...payload }));
}

export async function updateSupplier(supplierId: number, payload: Partial<SupplierPayload>): Promise<{ supplier: ApiSupplier }> {
  return authorizedRequest('PATCH', `${BASE}/suppliers/${supplierId}`, withTenant({ ...payload }));
}

export async function deleteSupplier(supplierId: number): Promise<void> {
  await authorizedRequest('DELETE', `${BASE}/suppliers/${supplierId}`, withTenant({}));
}

export async function restoreSupplier(supplierId: number): Promise<{ supplier: ApiSupplier }> {
  return authorizedRequest('POST', `${BASE}/suppliers/${supplierId}/restore`, withTenant({}));
}

// ----- Purchase orders -----

export type PurchaseOrderStatus = 'draft' | 'ordered' | 'partially_received' | 'received' | 'cancelled';

export interface ApiPurchaseOrderItem {
  id: number;
  product_variant_id: number;
  sku: string | null;
  variant_name: string | null;
  product_name: string | null;
  quantity_ordered: number;
  quantity_received: number;
  quantity_remaining: number;
  unit_cost: number | null;
}

export interface ApiPurchaseOrder {
  id: number;
  reference: string;
  supplier: { id: number; name: string } | null;
  location: { id: number; name: string } | null;
  status: PurchaseOrderStatus;
  expected_at: string | null;
  notes: string | null;
  items_count: number;
  total_ordered: number | null;
  total_received: number | null;
  total_cost: number | null;
  items?: ApiPurchaseOrderItem[];
  created_at: string;
  updated_at: string;
}

export interface PurchaseOrdersListResponse {
  purchase_orders: ApiPurchaseOrder[];
  pagination: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface PurchaseOrderItemInput {
  product_variant_id: number;
  quantity: number;
  unit_cost?: number | null;
}

export interface PurchaseOrderPayload {
  supplier_id: number;
  location_id?: number | null;
  expected_at?: string | null;
  notes?: string | null;
  items: PurchaseOrderItemInput[];
}

export async function fetchPurchaseOrders(params?: {
  status?: PurchaseOrderStatus | '';
  supplier_id?: number | null;
  page?: number;
  per_page?: number;
}): Promise<PurchaseOrdersListResponse> {
  return authorizedRequest('GET', `${BASE}/purchase-orders${qs({
    status: params?.status || undefined,
    supplier_id: params?.supplier_id ?? undefined,
    page: params?.page,
    per_page: params?.per_page,
  })}`);
}

export async function fetchPurchaseOrder(poId: number): Promise<{ purchase_order: ApiPurchaseOrder }> {
  return authorizedRequest('GET', `${BASE}/purchase-orders/${poId}`);
}

export async function createPurchaseOrder(payload: PurchaseOrderPayload): Promise<{ purchase_order: ApiPurchaseOrder }> {
  return authorizedRequest('POST', `${BASE}/purchase-orders`, withTenant({ ...payload }));
}

export async function updatePurchaseOrder(poId: number, payload: Partial<PurchaseOrderPayload>): Promise<{ purchase_order: ApiPurchaseOrder }> {
  return authorizedRequest('PATCH', `${BASE}/purchase-orders/${poId}`, withTenant({ ...payload }));
}

export async function markPurchaseOrderOrdered(poId: number): Promise<{ purchase_order: ApiPurchaseOrder }> {
  return authorizedRequest('POST', `${BASE}/purchase-orders/${poId}/order`, withTenant({}));
}

export async function cancelPurchaseOrder(poId: number): Promise<{ purchase_order: ApiPurchaseOrder }> {
  return authorizedRequest('POST', `${BASE}/purchase-orders/${poId}/cancel`, withTenant({}));
}

export async function receivePurchaseOrder(
  poId: number,
  items: Array<{ item_id: number; quantity: number }>,
): Promise<{ purchase_order: ApiPurchaseOrder }> {
  return authorizedRequest('POST', `${BASE}/purchase-orders/${poId}/receive`, withTenant({ items }));
}

// ----- Stocktakes -----

export type StocktakeStatus = 'open' | 'completed' | 'cancelled';

export interface ApiStocktakeItem {
  id: number;
  product_variant_id: number;
  sku: string | null;
  variant_name: string | null;
  product_name: string | null;
  expected_quantity: number;
  counted_quantity: number | null;
  variance: number | null;
}

export interface ApiStocktakeSession {
  id: number;
  location: { id: number; name: string } | null;
  status: StocktakeStatus;
  notes: string | null;
  items_count: number;
  counted_items_count: number | null;
  adjusted_items?: number;
  items?: ApiStocktakeItem[];
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function fetchStocktakes(): Promise<{ stocktakes: ApiStocktakeSession[] }> {
  return authorizedRequest('GET', `${BASE}/stocktakes`);
}

export async function fetchStocktake(sessionId: number): Promise<{ stocktake: ApiStocktakeSession }> {
  return authorizedRequest('GET', `${BASE}/stocktakes/${sessionId}`);
}

export async function startStocktake(locationId: number, notes?: string | null): Promise<{ stocktake: ApiStocktakeSession }> {
  return authorizedRequest('POST', `${BASE}/stocktakes`, withTenant({ location_id: locationId, notes: notes ?? null }));
}

export async function saveStocktakeCounts(
  sessionId: number,
  items: Array<{ item_id: number; counted_quantity: number }>,
): Promise<{ stocktake: ApiStocktakeSession }> {
  return authorizedRequest('POST', `${BASE}/stocktakes/${sessionId}/counts`, withTenant({ items }));
}

export async function completeStocktake(sessionId: number): Promise<{ stocktake: ApiStocktakeSession }> {
  return authorizedRequest('POST', `${BASE}/stocktakes/${sessionId}/complete`, withTenant({}));
}

export async function cancelStocktake(sessionId: number): Promise<{ stocktake: ApiStocktakeSession }> {
  return authorizedRequest('POST', `${BASE}/stocktakes/${sessionId}/cancel`, withTenant({}));
}

// ----- Low stock / reorder report -----

export interface ApiLowStockItem {
  variant_id: number;
  product_id: number;
  product_name: string;
  variant_name: string | null;
  sku: string;
  price: number | null;
  cost: number | null;
  on_hand: number;
  alert_level: number;
  low_stock_threshold: number;
  reorder_point: number | null;
  reorder_quantity: number | null;
  supplier: { id: number; name: string } | null;
  suggested_quantity: number;
}

export interface LowStockReport {
  location_id: number | null;
  items: ApiLowStockItem[];
}

export async function fetchLowStockReport(locationId?: number | null): Promise<LowStockReport> {
  return authorizedRequest('GET', `${BASE}/products/low-stock${qs({ location_id: locationId ?? undefined })}`);
}

// ----- Pure helpers (unit-tested) -----

/** Group report rows by supplier for the reorder page; supplier-less
 *  variants land in a trailing "No supplier" group (id null). */
export function groupLowStockBySupplier(items: ApiLowStockItem[]): Array<{
  supplier: { id: number; name: string } | null;
  items: ApiLowStockItem[];
}> {
  const groups = new Map<string, { supplier: { id: number; name: string } | null; items: ApiLowStockItem[] }>();
  for (const item of items) {
    const key = item.supplier ? `s${item.supplier.id}` : 'none';
    if (!groups.has(key)) groups.set(key, { supplier: item.supplier, items: [] });
    groups.get(key)!.items.push(item);
  }
  return [...groups.values()].sort((a, b) => {
    if (a.supplier === null) return 1;
    if (b.supplier === null) return -1;
    return a.supplier.name.localeCompare(b.supplier.name);
  });
}

/**
 * Build the updateProduct payload for an inline reorder-policy edit.
 *
 * The API treats a product update as a FULL variant-row round-trip —
 * any field left out of a variant row is reset — so this maps EVERY
 * variant of the product to a complete draft (mirroring what the
 * product form itself sends) and applies the reorder patch to just the
 * one variant being edited.
 */
export function buildReorderUpdatePayload(
  product: ApiProduct,
  variantId: number,
  patch: { supplier_id: number | null; reorder_point: number | null; reorder_quantity: number | null },
): UpdateProductPayload {
  const variants: VariantDraft[] = product.variants.map((v) => {
    const draft: VariantDraft = {
      id: v.id,
      name: v.name,
      sku: v.sku,
      barcode: v.barcode,
      image_url: v.image_url ?? null,
      price: v.price,
      cost: v.cost,
      low_stock_threshold: v.low_stock_threshold,
      supplier_id: v.supplier_id ?? null,
      reorder_point: v.reorder_point ?? null,
      reorder_quantity: v.reorder_quantity ?? null,
      is_active: v.is_active,
      weight: v.weight,
      weight_unit_id: v.weight_unit_id,
      length: v.length,
      width: v.width,
      height: v.height,
      length_unit_id: v.length_unit_id,
    };
    if (v.id === variantId) {
      draft.supplier_id = patch.supplier_id;
      draft.reorder_point = patch.reorder_point;
      draft.reorder_quantity = patch.reorder_quantity;
    }
    return draft;
  });

  return {
    name: product.name,
    description: product.description ?? null,
    category_id: product.category?.id ?? product.category_id ?? null,
    image_url: product.image_url ?? null,
    is_active: product.is_active,
    variants,
  };
}
