import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import { formatMoney } from '../utils/money';
import { prepareImageForUpload } from '../utils/imageUpload';

// ----- Types -----

export type StockState = 'all' | 'low' | 'out';
export type TrashScope = 'active' | 'with' | 'only';

export type StockMovementType = 'received' | 'sold' | 'adjusted' | 'returned' | 'transferred';

/** One branch's on-hand for a variant (a row of the per-location stock
 *  table). `location_name` is null only if the branch was deleted. */
export interface VariantLocationStock {
  location_id: number;
  location_name: string | null;
  on_hand_quantity: number;
  low_stock_threshold: number | null;
}

export interface ApiProductVariant {
  /** Descriptive attribute values on this specific variant. */
  attributes?: ApiAttributeAssignment[];
  id: number;
  product_id: number;
  name: string | null;
  sku: string;
  barcode: string | null;
  /** Optional variant-specific image. Falls back to the product's
   *  primary image when null. */
  image_url?: string | null;
  price: number;
  cost: number | null;
  /** Tenant-wide on-hand (sum across every branch). For a single-branch
   *  figure read `stock_by_location`. */
  on_hand_quantity: number;
  low_stock_threshold: number;
  /** Purchasing (Phase 3): preferred supplier + reorder policy. The
   *  reorder point, when set, replaces the low-stock threshold as the
   *  alert level for this variant. Optional because older API builds
   *  don't send them. */
  supplier_id?: number | null;
  reorder_point?: number | null;
  reorder_quantity?: number | null;
  is_active: boolean;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
  /** Per-branch on-hand breakdown. `low_stock_threshold` is the branch
   *  override (null = inherit the variant's global threshold). Empty for
   *  variants with no per-branch rows yet (e.g. a tenant with no
   *  locations). */
  stock_by_location?: VariantLocationStock[];
  /** Physical dimensions — all nullable. Used by shipping integrations
   *  + catalog display. `weight_unit_id` and `length_unit_id` reference
   *  the global `units` table; the form fetches that list via
   *  `fetchUnits()` and renders dropdowns next to each numeric input. */
  weight: number | null;
  weight_unit_id: number | null;
  length: number | null;
  width: number | null;
  height: number | null;
  length_unit_id: number | null;
  /** The same measurements converted server-side out of the merchant's unit:
   *  kilograms and centimetres, null where the raw value is null. What a
   *  reader without the units table (a customer session) must use — the raw
   *  numbers above mean nothing without their unit. Absent on older APIs. */
  weight_kg?: number | null;
  length_cm?: number | null;
  width_cm?: number | null;
  height_cm?: number | null;
  created_at: string;
  updated_at: string;
}

export type UnitKind = 'weight' | 'length';

export interface ApiUnit {
  id: number;
  kind: UnitKind;
  code: string;
  label: string;
  to_base_factor: number;
}

/** One attribute value attached to a product or variant, denormalised so
 *  a consumer can render "Color: Red" without a second lookup. */
export interface ApiAttributeAssignment {
  value_id: number;
  attribute_id: number;
  attribute: string;
  value: string;
}

export interface ApiProductAttributeValue {
  id: number;
  value: string;
  sort_order: number;
}

export interface ApiProductAttribute {
  id: number;
  name: string;
  sort_order: number;
  is_active: boolean;
  /** How many products/variants currently carry a value of this attribute
   *  — the archive confirmation uses it to say what will be affected. */
  usage_count: number;
  values: ApiProductAttributeValue[];
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Values are sent inline with the attribute. A bare string creates a new
 *  value; `{ id, value }` renames an existing one in place, which keeps
 *  every product already tagged with it attached. */
export type AttributeValueInput = string | { id?: number; value: string };

export interface CreateAttributePayload {
  name: string;
  sort_order?: number;
  is_active?: boolean;
  values?: AttributeValueInput[];
}

export interface UpdateAttributePayload {
  name?: string;
  sort_order?: number;
  is_active?: boolean;
  /** Omit to leave the value list untouched; `[]` clears it. */
  values?: AttributeValueInput[];
}

export interface ApiProductCategorySummary {
  id: number;
  name: string;
}

export interface ApiProductCategory {
  id: number;
  name: string;
  sort_order: number;
  is_active: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiProduct {
  id: number;
  name: string;
  description: string | null;
  category_id: number | null;
  /** Embedded category summary — present when a category is assigned. */
  category: ApiProductCategorySummary | null;
  image_url: string | null;
  /** Gallery — relative storage URLs, first entry is the primary image
   *  (mirrored into `image_url`). Empty array when no images. */
  images?: string[];
  is_active: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  /** Descriptive attribute values on the product as a whole. */
  attributes?: ApiAttributeAssignment[];
  variants: ApiProductVariant[];
  total_on_hand: number;
  price_min: number | null;
  price_max: number | null;
}

export interface InventoryPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ProductsListResponse {
  products: ApiProduct[];
  pagination: InventoryPagination;
}

export interface InventoryStats {
  total_products: number;
  active_products: number;
  out_of_stock_variants: number;
  low_stock_variants: number;
  total_stock_value: number;
  /** Σ on-hand × cost — what the stock cost the merchant. The API added
   *  this alongside the retail `total_stock_value` (which overstates
   *  asset worth); optional because older API builds don't send it. */
  total_stock_cost_value?: number;
  /** Branch the stock cards were computed for, echoed back by the API.
   *  Null = tenant-wide aggregate (all branches). `total_products` /
   *  `active_products` are always tenant-wide (the catalog is shared). */
  location_id?: number | null;
}

export interface ApiStockMovement {
  id: number;
  type: StockMovementType;
  quantity_delta: number;
  /** Branch balance after this movement (not the tenant-wide total). */
  balance_after: number;
  reason: string | null;
  order_id: number | null;
  /** The purchase order whose receipt wrote this movement, when one did. */
  purchase_order_id?: number | null;
  /** Branch this movement affected. Null for legacy rows / tenants with
   *  no locations. */
  location_id: number | null;
  location_name?: string | null;
  actor: { id: number; name: string } | null;
  notes: string | null;
  created_at: string;
}

export interface MovementsListResponse {
  movements: ApiStockMovement[];
  pagination: InventoryPagination;
}

/** Payload shape for adding a variant inside a product create/update.
 *  `id` is set when the merchant is editing an existing variant.
 *  `_delete: true` marks an existing variant for soft-removal (the
 *  backend toggles `is_active = false` rather than hard-deleting so
 *  stock_movements + future order history survive). */
export interface VariantDraft {
  id?: number;
  _delete?: boolean;
  name?: string | null;
  sku: string;
  barcode?: string | null;
  /** Optional variant image (null clears it). */
  image_url?: string | null;
  price: number;
  cost?: number | null;
  low_stock_threshold?: number;
  /** Purchasing (Phase 3): preferred supplier + reorder policy. */
  supplier_id?: number | null;
  reorder_point?: number | null;
  reorder_quantity?: number | null;
  /** Only honored on create (or on a brand-new variant inside an
   *  update). Recorded through the audit log as an "opening stock"
   *  movement. Editing this value on an already-created variant does
   *  nothing — use the stock-adjust endpoint instead. */
  opening_stock?: number;
  /** Opening stock split across branches, for a merchant adding a product
   *  while working across all of them. Wins over the flat `opening_stock`
   *  above when present; same create-only rule applies. */
  opening_stock_by_location?: Array<{ location_id: number; quantity: number }>;
  is_active?: boolean;
  /** Dimensions are nullable. `undefined` means "not touched"; an
   *  explicit `null` clears the existing value. */
  weight?: number | null;
  weight_unit_id?: number | null;
  length?: number | null;
  width?: number | null;
  height?: number | null;
  length_unit_id?: number | null;
  /** Attribute value ids attached to this variant. Sending the key at
   *  all REPLACES the set; omit it to leave the variant's attributes
   *  untouched. */
  attribute_value_ids?: number[];
}

export interface CreateProductPayload {
  name: string;
  description?: string | null;
  category_id?: number | null;
  image_url?: string | null;
  /** Gallery URLs — first entry becomes the primary image. */
  images?: string[] | null;
  is_active?: boolean;
  /** Attribute value ids on the product as a whole. Present = replace. */
  attribute_value_ids?: number[];
  variants: VariantDraft[];
  /** Branch the opening stock lands in (active branch). Null = tenant
   *  default. Only affects variants created with `opening_stock`. */
  location_id?: number | null;
}

export interface UpdateProductPayload {
  name?: string;
  description?: string | null;
  category_id?: number | null;
  image_url?: string | null;
  /** Gallery URLs — first entry becomes the primary image. */
  images?: string[] | null;
  is_active?: boolean;
  /** Attribute value ids on the product as a whole. Present = replace. */
  attribute_value_ids?: number[];
  variants?: VariantDraft[];
  /** Branch that opening stock for brand-new variants lands in. */
  location_id?: number | null;
}

export interface CreateCategoryPayload {
  name: string;
  sort_order?: number;
  is_active?: boolean;
}

export interface UpdateCategoryPayload {
  name?: string;
  sort_order?: number;
  is_active?: boolean;
}

export interface UploadImageResponse {
  /** Relative URL (e.g. `/storage/inventory/X/uuid.jpg`). Pass to
   *  `resolveImageUrl` for an absolute URL the browser can render. */
  url: string;
  path: string;
  size: number;
}

export interface AdjustStockPayload {
  delta: number;
  type: StockMovementType;
  reason?: string | null;
  notes?: string | null;
  order_id?: number | null;
  /** Branch to adjust. Omit / null = the tenant's default branch (the
   *  API resolves it). The API rejects a branch that isn't this
   *  merchant's. */
  location_id?: number | null;
}

/**
 * Structured reasons for a manual stock adjustment. The journal keeps a
 * movement `type` + a short `reason`, so picking "Damaged" here is what
 * lets the history distinguish breakage from a count fix later — before
 * this list existed, the adjust dialog journaled everything as a
 * generic `adjusted` with only a free-text note.
 */
export interface AdjustReasonOption {
  key: string;
  label: string;
  type: StockMovementType;
  reason: string | null;
}

export const ADJUST_REASON_OPTIONS: AdjustReasonOption[] = [
  { key: 'count-correction', label: 'Count correction', type: 'adjusted', reason: 'Count correction' },
  { key: 'received', label: 'Stock received', type: 'received', reason: 'Stock received' },
  { key: 'returned', label: 'Customer return', type: 'returned', reason: 'Customer return' },
  { key: 'damaged', label: 'Damaged / broken', type: 'adjusted', reason: 'Damaged' },
  { key: 'shrinkage', label: 'Lost / shrinkage', type: 'adjusted', reason: 'Shrinkage' },
  { key: 'other', label: 'Other', type: 'adjusted', reason: null },
];

export function adjustReasonOption(key: string): AdjustReasonOption {
  return ADJUST_REASON_OPTIONS.find((o) => o.key === key) ?? ADJUST_REASON_OPTIONS[0];
}

export interface AdjustStockResponse {
  movement: {
    id: number;
    type: StockMovementType;
    quantity_delta: number;
    /** Branch balance after the adjustment. `variant_on_hand` below is
     *  the tenant-wide total across all branches. */
    balance_after: number;
    location_id?: number | null;
    reason: string | null;
    notes: string | null;
    created_at: string;
  };
  variant_on_hand: number;
}

// ----- Internals -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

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
    { label: `inventory ${method.toLowerCase()} ${path}` },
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

// ----- Public API -----

export interface ProductsListParams {
  search?: string;
  /** Either a category id (number), `'none'` for "uncategorized only",
   *  `'all'`/undefined for no filter, or an array of ids/`'none'` (the
   *  multi-select filter — serialized as a comma list, empty = no filter). */
  category_id?: number | 'all' | 'none' | Array<number | 'none'>;
  is_active?: boolean | 'all';
  /** Single state, or an array of `'low'`/`'out'` that ORs together
   *  (multi-select filter — empty array = no filter). */
  stock_state?: StockState | Array<'low' | 'out'>;
  sort_by?: 'name' | 'created_at' | 'updated_at' | 'price' | 'stock';
  sort_dir?: 'asc' | 'desc';
  per_page?: number;
  page?: number;
  trash?: TrashScope;
  /** Active branch. Scopes the `stock_state` (low/out) filter to one
   *  branch. Omit / null = all branches (the catalog still lists in full;
   *  only the low/out filter narrows). */
  location_id?: number | null;
}

export async function fetchProducts(params?: ProductsListParams): Promise<ProductsListResponse> {
  const { tenantId } = getSessionInfo();
  const qs = new URLSearchParams();
  if (tenantId) qs.set('tenant_id', tenantId);
  if (params?.location_id != null) qs.set('location_id', String(params.location_id));
  if (params?.search) qs.set('search', params.search);
  if (Array.isArray(params?.category_id)) {
    if (params.category_id.length > 0) qs.set('category_id', params.category_id.join(','));
  } else if (params?.category_id !== undefined && params.category_id !== 'all') {
    qs.set('category_id', String(params.category_id));
  }
  if (params?.is_active !== undefined && params.is_active !== 'all') {
    qs.set('is_active', params.is_active ? '1' : '0');
  }
  if (Array.isArray(params?.stock_state)) {
    if (params.stock_state.length > 0) qs.set('stock_state', params.stock_state.join(','));
  } else if (params?.stock_state && params.stock_state !== 'all') {
    qs.set('stock_state', params.stock_state);
  }
  if (params?.sort_by) qs.set('sort_by', params.sort_by);
  if (params?.sort_dir) qs.set('sort_dir', params.sort_dir);
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  if (params?.page) qs.set('page', String(params.page));
  if (params?.trash && params.trash !== 'active') qs.set('trash', params.trash);

  const suffix = qs.toString();
  return authorizedRequest<ProductsListResponse>(
    'GET',
    `/platform/merchant/inventory/products${suffix ? '?' + suffix : ''}`,
  );
}

/**
 * Storefront-customer catalog read. Hits the customer-actor endpoint
 * (`/customer/catalog/products`) instead of the merchant inventory route, so a
 * signed-in customer can browse their merchant's products to pick order items.
 * `authorizedRequest` already carries the current session token (the customer's)
 * + tenant header, so no separate auth wiring is needed. Merchant-only params
 * (is_active / trash / stock_state) are ignored server-side; only search +
 * category + per_page + location_id are forwarded. Returns the same
 * {products, pagination} shape as the merchant list (cost/stock internals
 * stripped by the backend).
 *
 * `location_id` is the branch the customer is ordering from: each variant's
 * `on_hand_quantity` is then THAT branch's stock. Without it the figure is
 * the merchant's home branch's, which is wrong for any other store.
 */
export async function fetchCustomerCatalogProducts(params?: ProductsListParams): Promise<ProductsListResponse> {
  const qs = new URLSearchParams();
  if (params?.location_id != null) qs.set('location_id', String(params.location_id));
  if (params?.search) qs.set('search', params.search);
  if (params?.category_id !== undefined && params.category_id !== 'all' && params.category_id !== 'none') {
    qs.set('category_id', String(params.category_id));
  }
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  const suffix = qs.toString();
  return authorizedRequest<ProductsListResponse>('GET', `/customer/catalog/products${suffix ? '?' + suffix : ''}`);
}

/**
 * Storefront-customer category read (id + name of active categories). The
 * backend already returns only active, non-archived categories, so we
 * re-inflate the fields the shared catalog picker filters on (`is_active`,
 * `archived_at`) to the always-true/null values that keep them visible.
 */
export async function fetchCustomerCatalogCategories(): Promise<{ categories: ApiProductCategory[] }> {
  const { categories } = await authorizedRequest<{ categories: { id: number; name: string }[] }>(
    'GET',
    '/customer/catalog/categories',
  );
  return {
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      sort_order: 0,
      is_active: true,
      archived_at: null,
      created_at: '',
      updated_at: '',
    })),
  };
}

export async function fetchInventoryStats(locationId?: number | null): Promise<InventoryStats> {
  const { tenantId } = getSessionInfo();
  const qs = new URLSearchParams();
  if (tenantId) qs.set('tenant_id', tenantId);
  if (locationId != null) qs.set('location_id', String(locationId));
  const suffix = qs.toString();
  return authorizedRequest<InventoryStats>('GET', `/platform/merchant/inventory/products/stats${suffix ? '?' + suffix : ''}`);
}

export async function fetchProduct(productId: number): Promise<{ product: ApiProduct }> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<{ product: ApiProduct }>(
    'GET',
    `/platform/merchant/inventory/products/${productId}${qs}`,
  );
}

/** Server's next-SKU suggestion for the product form's "generate" helper.
 *  `prefix` is the merchant's `sku_prefix` (or tenant code fallback);
 *  `next_sku` is `PREFIX-NNNN` ready to drop into the field. */
export interface NextSkuResponse {
  prefix: string;
  next_int: number;
  next_sku: string;
}

/** Fetch the next suggested SKU for the active tenant. Best-effort — the
 *  form falls back to manual entry if this fails. */
export async function fetchNextSku(): Promise<NextSkuResponse> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  return authorizedRequest<NextSkuResponse>(
    'GET',
    `/platform/merchant/inventory/products/next-sku${qs}`,
  );
}

export async function createProduct(payload: CreateProductPayload): Promise<{ product: ApiProduct }> {
  return authorizedRequest<{ product: ApiProduct }>(
    'POST',
    '/platform/merchant/inventory/products',
    withTenant({ ...payload }),
  );
}

export async function updateProduct(productId: number, payload: UpdateProductPayload): Promise<{ product: ApiProduct }> {
  return authorizedRequest<{ product: ApiProduct }>(
    'PATCH',
    `/platform/merchant/inventory/products/${productId}`,
    withTenant({ ...payload }),
  );
}

export async function archiveProduct(productId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/inventory/products/${productId}${qs}`,
  );
}

export async function restoreProduct(productId: number): Promise<void> {
  await authorizedRequest<unknown>(
    'POST',
    `/platform/merchant/inventory/products/${productId}/restore`,
    withTenant({}),
  );
}

export async function adjustStock(variantId: number, payload: AdjustStockPayload): Promise<AdjustStockResponse> {
  return authorizedRequest<AdjustStockResponse>(
    'POST',
    `/platform/merchant/inventory/variants/${variantId}/adjust`,
    withTenant({ ...payload }),
  );
}

export interface TransferStockPayload {
  from_location_id: number;
  to_location_id: number;
  quantity: number;
  notes?: string | null;
}

export interface TransferStockResponse {
  from_location_id: number;
  to_location_id: number;
  /** On-hand at each branch after the transfer. */
  from_balance: number;
  to_balance: number;
  /** Tenant-wide total — unchanged by an internal transfer. */
  variant_on_hand: number;
}

/** Move stock for a variant from one branch to another (owner). */
export async function transferStock(variantId: number, payload: TransferStockPayload): Promise<TransferStockResponse> {
  return authorizedRequest<TransferStockResponse>(
    'POST',
    `/platform/merchant/inventory/variants/${variantId}/transfer`,
    withTenant({ ...payload }),
  );
}

/** Set (null = clear/inherit) a variant's per-branch low-stock alert level. */
export async function setVariantLocationThreshold(
  variantId: number,
  payload: { location_id: number; low_stock_threshold: number | null },
): Promise<{ location_id: number; low_stock_threshold: number | null }> {
  return authorizedRequest<{ location_id: number; low_stock_threshold: number | null }>(
    'PATCH',
    `/platform/merchant/inventory/variants/${variantId}/location-threshold`,
    withTenant({ ...payload }),
  );
}

export async function fetchVariantMovements(
  variantId: number,
  params?: { page?: number; per_page?: number },
): Promise<MovementsListResponse> {
  const { tenantId } = getSessionInfo();
  const qs = new URLSearchParams();
  if (tenantId) qs.set('tenant_id', tenantId);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  const suffix = qs.toString();
  return authorizedRequest<MovementsListResponse>(
    'GET',
    `/platform/merchant/inventory/variants/${variantId}/movements${suffix ? '?' + suffix : ''}`,
  );
}

// ----- Categories -----

export async function fetchCategories(
  opts?: { trash?: 'active' | 'only' },
): Promise<{ categories: ApiProductCategory[] }> {
  const { tenantId } = getSessionInfo();
  const qs = new URLSearchParams();
  if (tenantId) qs.set('tenant_id', tenantId);
  if (opts?.trash === 'only') qs.set('trash', 'only');
  const suffix = qs.toString();
  return authorizedRequest<{ categories: ApiProductCategory[] }>(
    'GET',
    `/platform/merchant/inventory/categories${suffix ? '?' + suffix : ''}`,
  );
}

export async function restoreCategory(categoryId: number): Promise<{ category: ApiProductCategory }> {
  return authorizedRequest<{ category: ApiProductCategory }>(
    'POST',
    `/platform/merchant/inventory/categories/${categoryId}/restore`,
    withTenant({}),
  );
}

export async function createCategory(payload: CreateCategoryPayload): Promise<{ category: ApiProductCategory }> {
  return authorizedRequest<{ category: ApiProductCategory }>(
    'POST',
    '/platform/merchant/inventory/categories',
    withTenant({ ...payload }),
  );
}

export async function updateCategory(
  categoryId: number,
  payload: UpdateCategoryPayload,
): Promise<{ category: ApiProductCategory }> {
  return authorizedRequest<{ category: ApiProductCategory }>(
    'PATCH',
    `/platform/merchant/inventory/categories/${categoryId}`,
    withTenant({ ...payload }),
  );
}

export async function deleteCategory(categoryId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/inventory/categories/${categoryId}${qs}`,
  );
}

// ----- Attributes -----

export async function fetchAttributes(
  opts?: { trash?: 'active' | 'only' },
): Promise<{ attributes: ApiProductAttribute[] }> {
  const { tenantId } = getSessionInfo();
  const qs = new URLSearchParams();
  if (tenantId) qs.set('tenant_id', tenantId);
  if (opts?.trash === 'only') qs.set('trash', 'only');
  const suffix = qs.toString();
  return authorizedRequest<{ attributes: ApiProductAttribute[] }>(
    'GET',
    `/platform/merchant/inventory/attributes${suffix ? '?' + suffix : ''}`,
  );
}

export async function createAttribute(
  payload: CreateAttributePayload,
): Promise<{ attribute: ApiProductAttribute }> {
  return authorizedRequest<{ attribute: ApiProductAttribute }>(
    'POST',
    '/platform/merchant/inventory/attributes',
    withTenant({ ...payload }),
  );
}

export async function updateAttribute(
  attributeId: number,
  payload: UpdateAttributePayload,
): Promise<{ attribute: ApiProductAttribute }> {
  return authorizedRequest<{ attribute: ApiProductAttribute }>(
    'PATCH',
    `/platform/merchant/inventory/attributes/${attributeId}`,
    withTenant({ ...payload }),
  );
}

export async function deleteAttribute(attributeId: number): Promise<void> {
  const { tenantId } = getSessionInfo();
  const qs = tenantId ? `?tenant_id=${tenantId}` : '';
  await authorizedRequest<unknown>(
    'DELETE',
    `/platform/merchant/inventory/attributes/${attributeId}${qs}`,
  );
}

export async function restoreAttribute(attributeId: number): Promise<{ attribute: ApiProductAttribute }> {
  return authorizedRequest<{ attribute: ApiProductAttribute }>(
    'POST',
    `/platform/merchant/inventory/attributes/${attributeId}/restore`,
    withTenant({}),
  );
}

// ----- Image upload -----

/**
 * Direct multipart upload — must use FormData rather than the JSON
 * `authorizedRequest` helper. Mirrors the customer-avatar upload
 * pattern: keeps the Authorization + X-Tenant-Domain headers but
 * omits Content-Type so the browser sets the multipart boundary.
 */
export async function uploadProductImage(file: File): Promise<UploadImageResponse> {
  const { token, tenantId, tenantDomain } = getSessionInfo();
  const formData = new FormData();
  // Prepare like every other settings image (branding, logo, avatar):
  // the API host rejects request bodies over ~1 MB, so a raw phone photo
  // would die as a network error despite the form advertising 5 MB.
  formData.append('image', await prepareImageForUpload(file, { maxDimension: 1920, format: 'auto' }));
  if (tenantId) formData.append('tenant_id', tenantId);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/inventory/upload-image`,
    { method: 'POST', headers, body: formData },
    { label: 'inventory post upload-image' },
  );
  const payload = await parseApiEnvelope<UploadImageResponse>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Image upload failed');
  }
  return payload.data;
}

/** Turn a stored relative path/URL into something the browser can render.
 *  Absolute URLs pass through unchanged; relative `/storage/...` values
 *  get the API host prefixed. Mirrors `resolveAvatarUrl` in customers.ts. */
export function resolveImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  // An inline data: URL is directly renderable and must never be host-prefixed.
  // Some item photos were persisted as raw data URLs (and an older serializer
  // then prefixed them with `/storage/`); recover the data: portion from either
  // shape so the thumbnail loads instead of resolving to a broken host path.
  const dataIdx = path.indexOf('data:image/');
  if (dataIdx >= 0) return path.slice(dataIdx);
  if (/^https?:\/\//i.test(path)) return path;
  const host = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${host}${path.startsWith('/') ? '' : '/'}${path}`;
}

// ----- Units -----

export async function fetchUnits(kind?: UnitKind): Promise<{ units: ApiUnit[] }> {
  const { tenantId } = getSessionInfo();
  const qs = new URLSearchParams();
  if (tenantId) qs.set('tenant_id', tenantId);
  if (kind) qs.set('kind', kind);
  const suffix = qs.toString();
  return authorizedRequest<{ units: ApiUnit[] }>(
    'GET',
    `/platform/merchant/inventory/units${suffix ? '?' + suffix : ''}`,
  );
}

/** Convenience formatter for the price-range badge on the product list.
 *  `currency` is the merchant's ISO 4217 code; defaults to USD when omitted. */
export function formatPriceRange(min: number | null, max: number | null, currency?: string | null): string {
  if (min === null || max === null) return '-';
  if (min === max) return formatMoney(min, currency);
  return `${formatMoney(min, currency)} – ${formatMoney(max, currency)}`;
}

// ----- Phase 2: import / export / bulk / global history / duplicate -----

export interface ImportProductsResult {
  imported: number;
  failed: number;
  errors: Array<{ row: number; sku: string | null; message: string }>;
}

/** The import template the dialog offers for download — same columns the
 *  API import accepts (name, sku, price required). */
export const IMPORT_CSV_TEMPLATE =
  'name,sku,price,cost,barcode,category,variant_name,opening_stock,low_stock_threshold,description\n' +
  'Everyday Mug,MUG-001,12.50,6.00,5051234567890,Kitchen,,25,5,Ceramic mug 350ml\n' +
  'Trail Shoes (Red / 42),SHOE-RED-42,59.99,32.00,,Footwear,Red / 42,10,3,\n';

/**
 * Upload a catalog CSV to the import endpoint. Multipart (like the image
 * upload) so it can't ride `authorizedRequest`. Partial success is the
 * design — the result names every failed row.
 */
export async function importProductsCsv(file: File, locationId?: number | null): Promise<ImportProductsResult> {
  const { token, tenantId, tenantDomain } = getSessionInfo();
  const formData = new FormData();
  formData.append('file', file);
  if (tenantId) formData.append('tenant_id', tenantId);
  if (locationId != null) formData.append('location_id', String(locationId));

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/inventory/products/import`,
    { method: 'POST', headers, body: formData },
  );
  const parsed = await parseApiEnvelope<ImportProductsResult>(response);
  if (!parsed.success || !parsed.data) {
    throw new Error(parsed.message || 'Import failed');
  }
  return parsed.data;
}

/**
 * Download the FULL catalog CSV from the export endpoint (the old table
 * export only serialized the loaded page). Triggers the browser's
 * save dialog via an object URL.
 */
export async function downloadInventoryExport(locationId?: number | null): Promise<void> {
  const { token, tenantId, tenantDomain } = getSessionInfo();
  const qs = new URLSearchParams();
  if (tenantId) qs.set('tenant_id', tenantId);
  if (locationId != null) qs.set('location_id', String(locationId));

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;

  const response = await fetchWithDiagnostics(
    `${API_BASE_URL}/platform/merchant/inventory/products/export${qs.toString() ? '?' + qs.toString() : ''}`,
    { method: 'GET', headers },
  );
  if (!response.ok) {
    throw new Error('Export failed');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inventory-export.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface BulkUpdatePayload {
  product_ids: number[];
  action: 'activate' | 'deactivate' | 'archive' | 'restore' | 'set_category' | 'adjust_price';
  category_id?: number | null;
  price_mode?: 'percent' | 'fixed';
  price_value?: number;
}

export interface BulkUpdateResult {
  affected: number;
  variants_affected: number;
}

/** One-call bulk operation over selected products (API Phase 2) —
 *  replaces the one-request-per-product fan-out the bulk bar used. */
export async function bulkUpdateProducts(payload: BulkUpdatePayload): Promise<BulkUpdateResult> {
  return authorizedRequest<BulkUpdateResult>(
    'POST',
    '/platform/merchant/inventory/products/bulk',
    withTenant({ ...payload }),
  );
}

/** A movement in the tenant-wide ledger — the per-variant movement shape
 *  plus which variant/product it belongs to. */
export interface ApiGlobalStockMovement extends ApiStockMovement {
  variant: {
    id: number;
    name: string | null;
    sku: string;
    product_name: string | null;
  } | null;
}

export interface FetchMovementsParams {
  type?: StockMovementType;
  location_id?: number | null;
  date_from?: string;
  date_to?: string;
  search?: string;
  page?: number;
  per_page?: number;
}

export async function fetchMovements(
  params?: FetchMovementsParams,
): Promise<{ movements: ApiGlobalStockMovement[]; pagination: InventoryPagination }> {
  const { tenantId } = getSessionInfo();
  const qs = new URLSearchParams();
  if (tenantId) qs.set('tenant_id', tenantId);
  if (params?.type) qs.set('type', params.type);
  if (params?.location_id != null) qs.set('location_id', String(params.location_id));
  if (params?.date_from) qs.set('date_from', params.date_from);
  if (params?.date_to) qs.set('date_to', params.date_to);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.per_page) qs.set('per_page', String(params.per_page));

  const suffix = qs.toString();
  return authorizedRequest<{ movements: ApiGlobalStockMovement[]; pagination: InventoryPagination }>(
    'GET',
    `/platform/merchant/inventory/movements${suffix ? '?' + suffix : ''}`,
  );
}

/**
 * Build the create payload for duplicating a product. Pure — the caller
 * supplies one fresh SKU per variant (the view derives them from the
 * originals with a -COPY suffix, retrying with -COPY-2, -COPY-3… if a
 * copy already exists, so the unique-SKU rule is never hit silently).
 * Stock is NOT copied: the duplicate starts at zero and the merchant
 * counts it in, same as any new product. Barcodes ARE copied (same
 * physical item).
 */
export function buildDuplicatePayload(product: ApiProduct, freshSkus: string[]): CreateProductPayload {
  return {
    name: `${product.name} (copy)`,
    description: product.description ?? null,
    category_id: product.category_id ?? null,
    image_url: product.image_url ?? null,
    images: product.images ?? null,
    is_active: product.is_active,
    attribute_value_ids: (product.attributes ?? []).map((a) => a.value_id),
    variants: product.variants.map((v, i) => ({
      name: v.name ?? null,
      sku: freshSkus[i] ?? v.sku,
      barcode: v.barcode ?? null,
      image_url: v.image_url ?? null,
      price: v.price,
      cost: v.cost ?? null,
      low_stock_threshold: v.low_stock_threshold,
      is_active: v.is_active,
      weight: v.weight ?? null,
      weight_unit_id: v.weight_unit_id ?? null,
      length: v.length ?? null,
      width: v.width ?? null,
      height: v.height ?? null,
      length_unit_id: v.length_unit_id ?? null,
      attribute_value_ids: (v.attributes ?? []).map((a) => a.value_id),
    })),
  };
}
