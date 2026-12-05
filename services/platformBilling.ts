import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

/**
 * Platform billing: the plan catalog, who is on what, invoices, coupons, and
 * revenue.
 *
 * Two conventions run through every payload here.
 *
 * **Money is integer cents with an explicit currency.** Plans are priced in
 * their own currency and merchants are billed in the plan's, so an amount
 * without its currency is not a figure. Render with `formatCentsAsCurrency`,
 * never `formatUsd`.
 *
 * **Null means "not set", never zero.** A limit of null is unlimited, a
 * `delta`/`rate_pct` of null means there was nothing to compare against, and a
 * feature the plan is silent about reports `configured: false` rather than
 * a false that looks deliberate.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

// ---------------------------------------------------------------- //
// Types                                                             //
// ---------------------------------------------------------------- //

export type PlanInterval = 'month' | 'year' | 'none';
export type PlanEnforcement = 'block' | 'warn' | 'off';
export type SubscriptionStatusKey =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'expired'
  /** Collection deliberately stopped, with the intention of resuming. */
  | 'paused';
export type InvoiceStatusKey = 'draft' | 'open' | 'paid' | 'void' | 'uncollectible';

/**
 * How much of the product a merchant currently gets.
 *
 * `grace` carries the same permissions as `full` — it is a communication
 * state, not a permission one, so a lapse never silently breaks writes
 * before the merchant has been told. Only `restricted` freezes them.
 */
export type AccessLevel = 'full' | 'grace' | 'restricted';

export type CampaignType = 'extra_trial_days' | 'percent_off' | 'amount_off';
export type CampaignDuration = 'once' | 'repeating' | 'forever';

export interface FeatureDefinition {
  key: string;
  label: string;
  description: string;
  group: string;
  is_limit: boolean;
  /** Whether any code actually consults this feature yet. False means the
   *  plan can state it and the pricing page can list it, but switching it off
   *  changes nothing — the console says so rather than implying control it
   *  does not have. */
  is_enforced: boolean;
  /** Included on every plan and never withheld — the platform working
   *  normally. Rendered read-only. */
  is_baseline: boolean;
  /** A commitment people fulfil rather than code. Never becomes enforced. */
  is_service: boolean;
  unit: string | null;
  default_enforcement: PlanEnforcement;
}

export interface PlanFeatureConfig {
  key: string;
  /** False when the plan says nothing about this feature at all. */
  configured: boolean;
  enabled: boolean;
  /** Null means unlimited. Only meaningful for limits. */
  limit_value: number | null;
  enforcement: PlanEnforcement;
  /**
   * Price per unit past the limit, in the plan's currency.
   *
   * Null — the default — keeps the limit a hard cap that warns or blocks.
   * A value turns it into a billable allowance.
   */
  overage_cents?: number | null;
}

export interface Plan {
  id: number;
  key: string;
  name: string;
  description: string | null;
  price_cents: number;
  currency: string;
  interval: PlanInterval;
  trial_days: number;
  is_public: boolean;
  is_active: boolean;
  /** The plan new merchants are placed on at signup. At most one carries it. */
  is_default: boolean;
  sort_order: number;
  subscriber_count: number;
  /** The Stripe Price new subscribers are put on. Null means not pushed yet. */
  stripe_price_id: string | null;
  stripe_product_id: string | null;
  stripe_synced_at: string | null;
  /** The last Stripe push failure. A plan carrying one cannot be bought. */
  stripe_sync_error: string | null;
  /**
   * Plans sharing a family are the same product at different intervals.
   * Null means a standalone plan. What the monthly/annual switch groups on.
   */
  family_key: string | null;
  /** Extra currencies this plan quotes in, as `{ eur: 4500 }` minor units. */
  currency_options: Record<string, number>;
  /** Priced, recurring and active — the sort of thing Stripe can sell. */
  is_sellable: boolean;
  /** Sellable AND actually pushed. Only these get a Subscribe button. */
  is_purchasable: boolean;
  features: Record<string, PlanFeatureConfig>;
  created_at: string | null;
}

export interface PlanCatalogPayload {
  plans: Plan[];
  features: FeatureDefinition[];
  enforcement_modes: Array<{ value: PlanEnforcement; label: string }>;
}

export interface Subscription {
  id: number;
  tenant_id: string;
  status: SubscriptionStatusKey;
  status_label: string;
  grants_access: boolean;
  /** The graded answer: full access, grace period, or restricted. */
  access_level: AccessLevel;
  /** What to tell the merchant, written by the server. Null when full. */
  access_message: string | null;
  plan: {
    id: number;
    key: string;
    name: string;
    price_cents: number;
    currency: string;
    interval: PlanInterval;
  } | null;
  effective_price_cents: number;
  price_cents_override: number | null;
  currency: string;
  mrr_cents: number;
  /** The plan's team-seats limit. Null means unlimited — every plan
   *  currently sold — and renders as "Unlimited" wherever it is shown. */
  seats: number | null;
  collection_method: 'manual' | 'stripe';
  trial_ends_at: string | null;
  /**
   * Whole days of trial left. Null means not on a trial at all — distinct
   * from 0, which means it ends today. Computed server-side so every
   * surface counts down from the same number and rounds it the same way.
   */
  trial_days_remaining: number | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at: string | null;
  canceled_at: string | null;
  notes: string | null;
  /** Collected by Stripe rather than settled by hand. */
  is_stripe_billed: boolean;
  /** Cancel requested with paid time left — offer resume, not resubscribe. */
  is_cancel_scheduled: boolean;
  /** Stripe's own status verbatim; ours is a lossy projection of it. */
  stripe_status: string | null;
  stripe_synced_at: string | null;
  restricted_since: string | null;
  /** Free days an admin granted outside the plan's own trial. */
  bonus_days_granted: number;
  /**
   * Campaigns this merchant has had — what explains a price or trial the plan
   * alone does not. Optional: an older API does not send it.
   */
  offers?: Array<{
    name: string;
    label: string;
    status: 'pending' | 'confirmed' | 'released';
    /** What the campaign gives, in its own terms. Optional: an older API does not send it. */
    type?: string;
    /** Percent for percent_off, cents for amount_off, days for extra_trial_days. */
    value?: number;
    granted_days: number;
    granted_discount_cents: number;
  }>;
  /** When collection was paused, if it is. */
  paused_at?: string | null;
}

export interface SubscriptionRow {
  tenant_id: string;
  merchant_name: string;
  merchant_code: string | null;
  merchant_active: boolean;
  /** Null when this merchant has never been put on a plan. */
  subscription: Subscription | null;
}

export interface PlanSummary {
  id: number;
  key: string;
  name: string;
  price_cents: number;
  currency: string;
  interval: PlanInterval;
  trial_days: number;
  is_active?: boolean;
}

export interface SubscriptionsPayload {
  rows: SubscriptionRow[];
  plans: PlanSummary[];
  statuses: Array<{ value: SubscriptionStatusKey; label: string }>;
}

export interface EntitlementResult {
  enabled: boolean;
  limit: number | null;
  enforcement: PlanEnforcement;
  /** Why it resolved this way — `no_subscription` is not the same as `plan`. */
  source: 'plan' | 'no_subscription' | 'inactive_subscription' | 'plan_silent';
  plan_key: string | null;
}

export interface UsageEntry {
  /** Null when the count could not be read — not the same as zero. */
  usage: number | null;
  limit: number | null;
  enforcement: PlanEnforcement;
  over_limit: boolean;
  source: string;
}

export interface MerchantBillingDetail {
  subscription: Subscription | null;
  entitlements: Record<string, EntitlementResult>;
  usage: Record<string, UsageEntry>;
  plans: PlanSummary[];
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit_cents: number;
  amount_cents: number;
}

/** Who the platform bills AS, snapshotted onto each invoice at issue time. */
export interface InvoiceIssuer {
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

/** The merchant as billed, snapshotted onto each invoice at issue time. */
export interface InvoiceBillTo {
  name: string;
  business_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  country: string | null;
  tax_id: string | null;
  tenant_code: string | null;
}

/** One metered feature's position against its allowance. */
export interface OveragePreviewRow {
  feature: string;
  label: string;
  unit: string | null;
  /** What the plan includes. */
  included: number;
  used: number;
  /** Units past the allowance. Zero when inside it. */
  over: number;
  unit_cents: number;
  amount_cents: number;
  currency: string;
}

export interface Invoice {
  id: number;
  number: string;
  tenant_id: string;
  merchant_name: string | null;
  status: InvoiceStatusKey;
  status_label: string;
  currency: string;
  subtotal_cents: number;
  discount_cents: number;
  /** Unused days of a paid period, credited on a plan change. */
  credit_cents: number;
  total_cents: number;
  line_items: InvoiceLineItem[];
  issuer: InvoiceIssuer | null;
  bill_to: InvoiceBillTo | null;
  period_start: string | null;
  period_end: string | null;
  issued_at: string | null;
  due_at: string | null;
  paid_at: string | null;
  is_overdue: boolean;
  payment_reference: string | null;
  notes: string | null;
  created_at: string | null;
}

export interface InvoicesPayload {
  invoices: Invoice[];
  meta: { total: number; per_page: number; current_page: number; last_page: number };
  statuses: Array<{ value: InvoiceStatusKey; label: string }>;
}

export interface Coupon {
  id: number;
  code: string;
  name: string | null;
  type: 'percent' | 'fixed';
  amount: number;
  currency: string | null;
  duration: 'once' | 'repeating' | 'forever';
  duration_months: number | null;
  max_redemptions: number | null;
  redeemed_count: number;
  plan_ids: number[] | null;
  expires_at: string | null;
  is_active: boolean;
  is_redeemable: boolean;
  /**
   * Whether the code actually works at Stripe checkout.
   *
   * False means it discounts locally raised invoices only — a merchant
   * paying by card would type it and be told it is invalid. Optional
   * because a payload from before coupons were pushed to Stripe omits it.
   */
  works_at_checkout?: boolean;
  stripe_coupon_id?: string | null;
  /** The last Stripe push failure, shown so the admin knows why. */
  stripe_sync_error?: string | null;
  created_at: string | null;
}

export interface CurrencyAmount {
  currency: string;
  amount_cents: number;
}

export interface RevenueSummary {
  generated_at: string;
  /** Per currency — never summed into one figure. */
  recurring: Array<{ currency: string; mrr_cents: number; arr_cents: number; subscriptions: number }>;
  subscriptions: Record<string, number>;
  plans: Array<{
    plan_id: number;
    name: string;
    key: string;
    currency: string;
    price_cents: number;
    interval: PlanInterval;
    subscribers: number;
    paying: number;
    mrr_cents: number;
  }>;
  collection: {
    outstanding: CurrencyAmount[];
    overdue: CurrencyAmount[];
    collected_30d: CurrencyAmount[];
    /** Stripe's processing cut over the same window. Zero for manual invoices. */
    fees_30d?: CurrencyAmount[];
    /** Collected minus fees — what the platform actually keeps. */
    net_30d?: CurrencyAmount[];
    open_count: number;
    overdue_count: number;
  };
  /** `rate_pct` is null when there was nothing to churn from. */
  churn: { canceled_30d: number; rate_pct: number | null };
  trials_ending_soon: Array<{
    tenant_id: string;
    plan_name: string | null;
    trial_ends_at: string | null;
    /** Whole days left; null when not trialing, 0 when ending today. */
    trial_days_remaining?: number | null;
  }>;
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
    `${API_BASE_URL}/platform/admin/billing${path}`,
    { ...init, headers: authHeaders() },
    { label: `billing ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data as T;
}

// ---------------------------------------------------------------- //
// Plans                                                             //
// ---------------------------------------------------------------- //

export function fetchPlanCatalog(): Promise<PlanCatalogPayload> {
  return api<PlanCatalogPayload>('/plans');
}

export interface PlanInput {
  name: string;
  description?: string | null;
  price_cents: number;
  currency: string;
  interval: PlanInterval;
  trial_days: number;
  is_public: boolean;
  is_active: boolean;
  is_default?: boolean;
  sort_order?: number;
  /** Groups this plan with its other intervals for the pricing switch. */
  family_key?: string | null;
  /** Extra currencies, as `{ eur: 4500 }` minor units. */
  currency_options?: Record<string, number> | null;
  features?: Record<
    string,
    {
      enabled?: boolean;
      limit_value?: number | null;
      enforcement?: PlanEnforcement;
      /** Price per unit past the limit. Null keeps it a hard cap. */
      overage_cents?: number | null;
    }
  >;
}

export async function createPlan(input: PlanInput): Promise<Plan> {
  const data = await api<{ plan: Plan }>('/plans', { method: 'POST', body: JSON.stringify(input) });
  return data.plan;
}

export async function updatePlan(planId: number, input: Partial<PlanInput>): Promise<Plan> {
  const data = await api<{ plan: Plan }>(`/plans/${planId}`, { method: 'PATCH', body: JSON.stringify(input) });
  return data.plan;
}

export function deletePlan(planId: number): Promise<unknown> {
  return api<unknown>(`/plans/${planId}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------- //
// Subscriptions                                                     //
// ---------------------------------------------------------------- //

export function fetchSubscriptions(filters: { status?: string; planId?: number } = {}): Promise<SubscriptionsPayload> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.planId) params.set('plan_id', String(filters.planId));
  const qs = params.toString();
  return api<SubscriptionsPayload>(`/subscriptions${qs ? `?${qs}` : ''}`);
}

export function fetchMerchantBilling(tenantId: string): Promise<MerchantBillingDetail> {
  return api<MerchantBillingDetail>(`/subscriptions/${encodeURIComponent(tenantId)}`);
}

export interface AssignPlanInput {
  plan_id: number;
  status?: SubscriptionStatusKey;
  trial_days?: number | null;
  price_cents_override?: number | null;
  notes?: string | null;
}

export async function assignPlan(tenantId: string, input: AssignPlanInput): Promise<Subscription> {
  const data = await api<{ subscription: Subscription }>(`/subscriptions/${encodeURIComponent(tenantId)}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.subscription;
}

export async function updateSubscription(
  tenantId: string,
  input: { status?: SubscriptionStatusKey; extend_trial_days?: number; cancel?: boolean; cancel_immediately?: boolean },
): Promise<Subscription> {
  const data = await api<{ subscription: Subscription }>(`/subscriptions/${encodeURIComponent(tenantId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.subscription;
}

// ---------------------------------------------------------------- //
// Invoices                                                          //
// ---------------------------------------------------------------- //

export function fetchInvoices(
  filters: { status?: string; tenantId?: string; overdue?: boolean; page?: number } = {},
): Promise<InvoicesPayload> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.tenantId) params.set('tenant_id', filters.tenantId);
  if (filters.overdue) params.set('overdue', '1');
  if (filters.page) params.set('page', String(filters.page));
  const qs = params.toString();
  return api<InvoicesPayload>(`/invoices${qs ? `?${qs}` : ''}`);
}

/** One invoice in full, for the printable document. */
export async function fetchInvoice(invoiceId: number): Promise<Invoice> {
  const data = await api<{ invoice: Invoice }>(`/invoices/${invoiceId}`);
  return data.invoice;
}

export async function createInvoice(input: {
  tenant_id: string;
  coupon_code?: string | null;
  issue?: boolean;
  terms_days?: number | null;
}): Promise<Invoice> {
  const data = await api<{ invoice: Invoice }>('/invoices', { method: 'POST', body: JSON.stringify(input) });
  return data.invoice;
}

export async function updateInvoice(
  invoiceId: number,
  input: {
    action: 'issue' | 'mark_paid' | 'void' | 'uncollectible';
    payment_reference?: string | null;
    reason?: string | null;
    terms_days?: number | null;
  },
): Promise<Invoice> {
  const data = await api<{ invoice: Invoice }>(`/invoices/${invoiceId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.invoice;
}

// ---------------------------------------------------------------- //
// Coupons + revenue                                                 //
// ---------------------------------------------------------------- //

export async function fetchCoupons(): Promise<Coupon[]> {
  const data = await api<{ coupons: Coupon[] }>('/coupons');
  return data.coupons;
}

export interface CouponInput {
  code: string;
  name?: string | null;
  type: 'percent' | 'fixed';
  amount: number;
  currency?: string | null;
  duration: 'once' | 'repeating' | 'forever';
  duration_months?: number | null;
  max_redemptions?: number | null;
  plan_ids?: number[] | null;
  expires_at?: string | null;
  is_active?: boolean;
}

export async function createCoupon(input: CouponInput): Promise<Coupon> {
  const data = await api<{ coupon: Coupon }>('/coupons', { method: 'POST', body: JSON.stringify(input) });
  return data.coupon;
}

export async function updateCoupon(couponId: number, input: Partial<CouponInput>): Promise<Coupon> {
  const data = await api<{ coupon: Coupon }>(`/coupons/${couponId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.coupon;
}

export function deleteCoupon(couponId: number): Promise<unknown> {
  return api<unknown>(`/coupons/${couponId}`, { method: 'DELETE' });
}

export function fetchRevenue(): Promise<RevenueSummary> {
  return api<RevenueSummary>('/revenue');
}

// ---------------------------------------------------------------- //
// Display helpers                                                   //
// ---------------------------------------------------------------- //

/** How a plan's price reads: "$49.00 / month", "Custom", "Free". */
export function formatPlanPrice(
  priceCents: number,
  currency: string,
  interval: PlanInterval,
  formatter: (cents: number, currency: string) => string,
): string {
  if (interval === 'none') return 'Custom';
  if (priceCents === 0) return 'Free';
  return `${formatter(priceCents, currency)} / ${interval}`;
}

/** Tailwind classes for a subscription status pill. */
/**
 * How long is left on a trial, in words.
 *
 * Lives here rather than in the billing tab's own helpers because the
 * merchant's dashboard and the two admin surfaces all render it, and a
 * countdown that says "3 days left" in one place and "ends in 3 days" in
 * another reads as two different facts.
 *
 * Null is not a trial and renders nothing. Zero means under twenty-four
 * hours — the count is floored to whole days the merchant can rely on, so 0 is
 * "nearly over", never "already over".
 */
export const describeTrialRemaining = (days: number | null | undefined): string | null => {
  if (days === null || days === undefined) return null;
  if (days <= 0) return 'Less than a day left';
  if (days === 1) return '1 day left';
  return `${days} days left`;
};

/**
 * Trials worth drawing attention to.
 *
 * Three days matches when Stripe sends `trial_will_end`, so the badge turns
 * amber on the same day the merchant gets the email about it.
 */
export const isTrialEndingSoon = (days: number | null | undefined): boolean =>
  days !== null && days !== undefined && days <= 3;

export const SUBSCRIPTION_STATUS_STYLES: Record<SubscriptionStatusKey | 'none', string> = {
  trialing: 'bg-blue-50 text-blue-700',
  active: 'bg-emerald-50 text-emerald-700',
  past_due: 'bg-amber-50 text-amber-800',
  canceled: 'bg-slate-100 text-slate-600',
  expired: 'bg-slate-100 text-slate-600',
  // Sky rather than slate: paused is a merchant who intends to come back,
  // not one who has gone. Rendering it like churn would read as churn.
  paused: 'bg-sky-50 text-sky-700',
  none: 'bg-slate-100 text-slate-500',
};

export const INVOICE_STATUS_STYLES: Record<InvoiceStatusKey, string> = {
  draft: 'bg-slate-100 text-slate-600',
  open: 'bg-blue-50 text-blue-700',
  paid: 'bg-emerald-50 text-emerald-700',
  void: 'bg-slate-100 text-slate-500',
  uncollectible: 'bg-rose-50 text-rose-700',
};

// ---------------------------------------------------------------- //
// Plan change requests                                              //
// ---------------------------------------------------------------- //

export type PlanChangeRequestStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';
export type PlanChangeKind = 'upgrade' | 'downgrade' | 'change';

/** A plan as snapshotted on a request. `id` is null once the plan is gone. */
export interface PlanChangeRequestPlan {
  id: number | null;
  key: string | null;
  name: string;
  price_cents: number | null;
  currency: string | null;
  interval: PlanInterval | null;
}

export interface PlanChangeRequest {
  id: number;
  tenant_id: string;
  merchant_name: string | null;
  merchant_code: string | null;
  kind: PlanChangeKind;
  status: PlanChangeRequestStatus;
  status_label: string;
  /** Null when the merchant was on no plan at request time. */
  current_plan: PlanChangeRequestPlan | null;
  requested_plan: PlanChangeRequestPlan;
  merchant_note: string | null;
  decision_note: string | null;
  requested_by: { id: number; name: string } | null;
  reviewed_by: { id: number; name: string } | null;
  reviewed_at: string | null;
  created_at: string | null;
}

export interface PlanRequestsPayload {
  rows: PlanChangeRequest[];
  pending_count: number;
  statuses: Array<{ value: PlanChangeRequestStatus; label: string }>;
}

export function fetchPlanRequests(status?: PlanChangeRequestStatus): Promise<PlanRequestsPayload> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return api<PlanRequestsPayload>(`/plan-requests${query}`);
}

/** Pending requests, for the sidebar badge. Zero when the read fails. */
export async function fetchPendingPlanRequestCount(): Promise<number> {
  const data = await fetchPlanRequests('pending');
  return data.pending_count;
}

export async function decidePlanRequest(
  requestId: number,
  action: 'approve' | 'reject',
  note?: string,
): Promise<{ request: PlanChangeRequest; pending_count: number }> {
  return api(`/plan-requests/${requestId}`, {
    method: 'PATCH',
    body: JSON.stringify({ action, note: note?.trim() || undefined }),
  });
}

export const PLAN_REQUEST_STATUS_STYLES: Record<PlanChangeRequestStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  withdrawn: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};
