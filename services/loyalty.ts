import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

// ----- Types -----
//
// Mirrors the routeit-api Loyalty domain:
//   GET  /api/customer/loyalty                → { enabled, settings, account }
//   GET  /api/customer/loyalty/transactions   → { transactions }
//   POST /api/customer/loyalty/redeem         → { code, discount, expires_at, ... }
//   POST /api/customer/coupons/validate       → { valid, code, discount }
//   GET/PATCH /api/platform/merchant/loyalty/settings → { settings }
//
// Points are integers. Money values are in major units (e.g. 5.00).

/**
 * The program rules a customer sees. Deliberately the same set the merchant
 * edits in Settings → Rewards (`MerchantLoyaltySettings` below), so the customer
 * Rewards page can state the merchant's actual configuration rather than a
 * generic description of it.
 */
export interface LoyaltyPublicSettings {
  points_per_dollar: number;
  /** Spend denominator: customers earn `points_per_dollar` points per this many
   *  dollars spent (whole increments). 1 = the classic "per $1" behavior. */
  spend_increment: number;
  redeem_points: number;
  /** Currency value of one redemption unit (e.g. 5.00). */
  redeem_value: number;
  min_redeem_points: number;
  /** Days an earned reward stays valid; 0 = never expires. */
  points_expiry_days: number;
  coupon_expiry_days: number;
  /** Order statuses that award rewards (e.g. ['delivered']). */
  earning_statuses: string[];
  exclude_tax: boolean;
  exclude_tip: boolean;
  exclude_delivery_fee: boolean;
}

export interface LoyaltyAccountSummary {
  points_balance: number;
  lifetime_earned: number;
  lifetime_redeemed: number;
}

export interface LoyaltyState {
  enabled: boolean;
  settings: LoyaltyPublicSettings;
  account: LoyaltyAccountSummary;
}

export type LoyaltyTransactionType = 'earn' | 'redeem' | 'clawback' | 'adjust';

export interface LoyaltyTransaction {
  id: string;
  type: LoyaltyTransactionType;
  /** Signed: positive on earn, negative on redeem/clawback. */
  points: number;
  reason: string | null;
  order_id: number | null;
  created_at: string | null;
}

export interface RedeemResult {
  code: string;
  /** Currency value of the generated coupon. */
  discount: number;
  expires_at: string | null;
  points_spent: number;
  points_balance: number;
}

export interface CouponValidation {
  valid: boolean;
  code?: string;
  /** Currency value the coupon would knock off this order. */
  discount?: number;
  /** Promo mechanics (merchant validate endpoint only) — lets the wizard
   *  re-scale the preview locally when the order total changes after apply.
   *  `discount_value` is cents for `fixed`, basis points for `percent`
   *  (mirrors promo_codes.discount_value). */
  discount_type?: 'fixed' | 'percent';
  discount_value?: number;
  /** Which part of the order the coupon discounts — the whole total
   *  (default) or the delivery fee only. */
  applies_to?: CouponAppliesTo;
  message?: string;
}

/** Full merchant-editable configuration. */
export interface MerchantLoyaltySettings {
  enabled: boolean;
  points_per_dollar: number;
  /** Spend denominator: earn `points_per_dollar` points for every
   *  `spend_increment` dollars spent (whole increments). 1 = classic per-$1. */
  spend_increment: number;
  redeem_points: number;
  redeem_value: number;
  min_redeem_points: number;
  points_expiry_days: number;
  coupon_expiry_days: number;
  exclude_tax: boolean;
  exclude_tip: boolean;
  exclude_delivery_fee: boolean;
  earning_statuses: string[];
}

export type DiscountType = 'fixed' | 'percent';

/** What a coupon's discount is measured against and capped at. */
export type CouponAppliesTo = 'total' | 'delivery_fee';

/**
 * A merchant-authored, point-priced catalog reward. `discount_value` is in UI
 * units: dollars for `fixed`, a percent number (e.g. 10) for `percent`.
 */
export interface LoyaltyReward {
  id: number;
  name: string;
  description: string | null;
  discount_type: DiscountType;
  discount_value: number;
  min_order: number | null;
  cost_points: number;
  coupon_expiry_days: number | null;
  is_active: boolean;
  sort_order: number;
}

export interface RewardRedeemResult {
  code: string;
  name: string;
  discount_type: DiscountType;
  /** Dollar value for a fixed coupon; null for percent (depends on the order). */
  discount: number | null;
  discount_value: number;
  expires_at: string | null;
  points_spent: number;
  points_balance: number;
}

/** A merchant code as managed in the dashboard (with usage counters). */
export interface PublicCode {
  id: number;
  code: string;
  name: string | null;
  description: string | null;
  discount_type: DiscountType;
  discount_value: number;
  min_order: number | null;
  usage_limit: number | null;
  times_used: number;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
  is_public: boolean;
  applies_to: CouponAppliesTo;
}

/** An advertised public code as shown to customers (no internal counters). */
export interface AdvertisedCode {
  code: string;
  name: string | null;
  description: string | null;
  discount_type: DiscountType;
  discount_value: number;
  min_order: number | null;
  expires_at: string | null;
}

export interface RewardInput {
  name: string;
  description?: string | null;
  discount_type: DiscountType;
  discount_value: number;
  min_order?: number | null;
  cost_points: number;
  coupon_expiry_days?: number | null;
  is_active?: boolean;
  sort_order?: number;
}

export interface PublicCodeInput {
  code: string;
  name?: string | null;
  description?: string | null;
  discount_type: DiscountType;
  discount_value: number;
  min_order?: number | null;
  usage_limit?: number | null;
  valid_from?: string | null;
  valid_until?: string | null;
  is_active?: boolean;
  is_public?: boolean;
  applies_to?: CouponAppliesTo;
}

// ----- Internal helpers -----

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function getToken(): string {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  return session.token;
}

function baseHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${getToken()}`,
    ...extra,
  };
  const tenantDomain = getAuthSession()?.tenant?.domain;
  if (tenantDomain) headers['X-Tenant-Domain'] = tenantDomain;
  return headers;
}

function formatEnvelopeError(payload: { message?: string; errors?: Record<string, string[]> }): string {
  const errors = payload.errors;
  if (errors && typeof errors === 'object') {
    const firstField = Object.keys(errors)[0];
    const firstMessage = firstField ? errors[firstField]?.[0] : null;
    if (firstMessage) return firstMessage;
  }
  return payload.message || 'Request failed';
}

async function request<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
  const init: RequestInit = { method, headers: baseHeaders(body ? { 'Content-Type': 'application/json' } : {}) };
  if (body) init.body = JSON.stringify(body);
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, init, { label: `loyalty ${method.toLowerCase()} ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(formatEnvelopeError(payload));
  }
  return payload.data;
}

/** The merchant tenant id, sent as a query/body param the way the other
 *  merchant services do (the backend resolves it via resolveAuthorizedTenantId). */
function tenantId(): string | undefined {
  return getAuthSession()?.tenant?.id;
}

/** Append `?tenant_id=…` for GET/DELETE merchant calls. */
function tenantQuery(): string {
  const id = tenantId();
  return id ? `?tenant_id=${encodeURIComponent(id)}` : '';
}

/** Merge the tenant id into a POST/PATCH merchant body. */
function withTenant(body: Record<string, unknown>): Record<string, unknown> {
  const id = tenantId();
  return id ? { ...body, tenant_id: id } : { ...body };
}

// ----- Customer-facing -----

export async function fetchLoyalty(): Promise<LoyaltyState> {
  return request<LoyaltyState>('GET', '/customer/loyalty');
}

export async function fetchLoyaltyTransactions(): Promise<LoyaltyTransaction[]> {
  const data = await request<{ transactions: LoyaltyTransaction[] }>('GET', '/customer/loyalty/transactions');
  return data.transactions ?? [];
}

export async function redeemPoints(points: number): Promise<RedeemResult> {
  return request<RedeemResult>('POST', '/customer/loyalty/redeem', { points });
}

/**
 * Validate a coupon against an order total (major units) for the create-order
 * wizard's live discount preview. Resolves `{ valid: false, message }` for an
 * invalid/expired/foreign code instead of throwing, so the wizard can show the
 * reason inline without a try/catch.
 */
export async function validateCoupon(code: string, orderTotal: number, deliveryFee?: number): Promise<CouponValidation> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/customer/coupons/validate`, {
    method: 'POST',
    headers: baseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      code,
      order_total: orderTotal,
      ...(deliveryFee !== undefined ? { delivery_fee: deliveryFee } : {}),
    }),
  }, { label: 'loyalty post /customer/coupons/validate' });
  const payload = await parseApiEnvelope<{
    valid: boolean;
    code?: string;
    discount?: number;
    discount_type?: 'fixed' | 'percent';
    discount_value?: number;
    applies_to?: CouponAppliesTo;
  }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    return { valid: false, message: formatEnvelopeError(payload) };
  }
  return {
    valid: true,
    code: payload.data.code,
    discount: payload.data.discount,
    discount_type: payload.data.discount_type,
    discount_value: payload.data.discount_value,
    applies_to: payload.data.applies_to,
  };
}

/**
 * Merchant-side twin of {@link validateCoupon} for the dashboard Add-order
 * wizard — same `{ valid, code, discount }` contract (dollars in/out, resolves
 * `{ valid: false, message }` instead of throwing) but hits the owner-scoped
 * endpoint and forwards the order's selected customer so customer-locked
 * loyalty coupons resolve correctly. `customerId` is omitted for walk-ins.
 */
export async function validateMerchantCoupon(
  code: string,
  orderTotal: number,
  customerId?: number,
  deliveryFee?: number,
): Promise<CouponValidation> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/merchant/loyalty/coupons/validate`, {
    method: 'POST',
    headers: baseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(withTenant({
      code,
      order_total: orderTotal,
      ...(deliveryFee !== undefined ? { delivery_fee: deliveryFee } : {}),
      ...(customerId !== undefined ? { customer_id: customerId } : {}),
    })),
  }, { label: 'loyalty post /platform/merchant/loyalty/coupons/validate' });
  const payload = await parseApiEnvelope<{
    valid: boolean;
    code?: string;
    discount?: number;
    discount_type?: 'fixed' | 'percent';
    discount_value?: number;
    applies_to?: CouponAppliesTo;
  }>(response);
  if (!response.ok || !payload.success || !payload.data) {
    return { valid: false, message: formatEnvelopeError(payload) };
  }
  return {
    valid: true,
    code: payload.data.code,
    discount: payload.data.discount,
    discount_type: payload.data.discount_type,
    discount_value: payload.data.discount_value,
    applies_to: payload.data.applies_to,
  };
}

// ----- Merchant-facing (settings) -----

export async function fetchMerchantLoyaltySettings(): Promise<MerchantLoyaltySettings> {
  const id = tenantId();
  const qs = id ? `?tenant_id=${encodeURIComponent(id)}` : '';
  const data = await request<{ settings: MerchantLoyaltySettings }>('GET', `/platform/merchant/loyalty/settings${qs}`);
  return data.settings;
}

export async function updateMerchantLoyaltySettings(
  patch: Partial<MerchantLoyaltySettings>,
): Promise<MerchantLoyaltySettings> {
  const body: Record<string, unknown> = { ...patch };
  const id = tenantId();
  if (id) body.tenant_id = id;
  const data = await request<{ settings: MerchantLoyaltySettings }>('PATCH', '/platform/merchant/loyalty/settings', body);
  return data.settings;
}

// ----- Customer-facing (reward catalog + advertised codes) -----

export async function fetchRewards(): Promise<LoyaltyReward[]> {
  const data = await request<{ rewards: LoyaltyReward[] }>('GET', '/customer/loyalty/rewards');
  return data.rewards ?? [];
}

export async function redeemReward(id: number): Promise<RewardRedeemResult> {
  return request<RewardRedeemResult>('POST', `/customer/loyalty/rewards/${id}/redeem`);
}

export async function fetchPublicCodes(): Promise<AdvertisedCode[]> {
  const data = await request<{ codes: AdvertisedCode[] }>('GET', '/customer/loyalty/codes');
  return data.codes ?? [];
}

// ----- Merchant-facing (reward catalog) -----

export async function fetchMerchantRewards(): Promise<LoyaltyReward[]> {
  const data = await request<{ rewards: LoyaltyReward[] }>('GET', `/platform/merchant/loyalty/rewards${tenantQuery()}`);
  return data.rewards ?? [];
}

export async function createMerchantReward(input: RewardInput): Promise<LoyaltyReward> {
  const data = await request<{ reward: LoyaltyReward }>('POST', '/platform/merchant/loyalty/rewards', withTenant(input as unknown as Record<string, unknown>));
  return data.reward;
}

export async function updateMerchantReward(id: number, input: RewardInput): Promise<LoyaltyReward> {
  const data = await request<{ reward: LoyaltyReward }>('PATCH', `/platform/merchant/loyalty/rewards/${id}`, withTenant(input as unknown as Record<string, unknown>));
  return data.reward;
}

export async function deleteMerchantReward(id: number): Promise<void> {
  await request<unknown>('DELETE', `/platform/merchant/loyalty/rewards/${id}${tenantQuery()}`);
}

// ----- Merchant-facing (public codes) -----

export async function fetchMerchantCodes(): Promise<PublicCode[]> {
  const data = await request<{ codes: PublicCode[] }>('GET', `/platform/merchant/loyalty/codes${tenantQuery()}`);
  return data.codes ?? [];
}

export async function createMerchantCode(input: PublicCodeInput): Promise<PublicCode> {
  const data = await request<{ code: PublicCode }>('POST', '/platform/merchant/loyalty/codes', withTenant(input as unknown as Record<string, unknown>));
  return data.code;
}

export async function updateMerchantCode(id: number, input: PublicCodeInput): Promise<PublicCode> {
  const data = await request<{ code: PublicCode }>('PATCH', `/platform/merchant/loyalty/codes/${id}`, withTenant(input as unknown as Record<string, unknown>));
  return data.code;
}

export async function deleteMerchantCode(id: number): Promise<void> {
  await request<unknown>('DELETE', `/platform/merchant/loyalty/codes/${id}${tenantQuery()}`);
}
