import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import type { MerchantOffer } from './merchantSubscription';
import type {
  EntitlementResult,
  OveragePreviewRow,
  FeatureDefinition,
  Invoice,
  Plan,
  PlanChangeRequest,
  Subscription,
  UsageEntry,
} from './platformBilling';

/**
 * The merchant's own view of their plan.
 *
 * Read-only on the subscription: what they are on, what it includes, how much
 * of it they use, their invoices, and the plans they could move to. The one
 * write is a request to move, which a platform admin decides. Money is integer
 * cents with an explicit currency, as everywhere in billing.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/**
 * A catalog plan as the merchant sees it.
 *
 * The subscriber count and the raw Stripe ids are stripped — how many
 * others are on a plan, and what it is called inside Stripe, are the
 * platform's business. `is_purchasable` survives because it decides which
 * button the merchant gets: Subscribe, or ask an admin.
 */
export type MerchantCatalogPlan = Omit<
  Plan,
  'subscriber_count' | 'stripe_price_id' | 'stripe_product_id' | 'stripe_synced_at' | 'stripe_sync_error'
> & {
  is_current: boolean;
  is_default: boolean;
};

export interface MerchantBillingPayload {
  subscription: Subscription | null;
  /** The one open request, if any. */
  plan_request: PlanChangeRequest | null;
  request_history: PlanChangeRequest[];
  entitlements: Record<string, EntitlementResult>;
  usage: Record<string, UsageEntry>;
  plans: MerchantCatalogPlan[];
  features: FeatureDefinition[];
  invoices: Invoice[];
  /** Whether this member may file or withdraw a request, or buy a plan. */
  can_manage: boolean;
  /**
   * Whether self-serve purchase is possible at all. False on a deployment
   * with no Stripe keys, where the tab falls back to asking an admin
   * rather than showing a Subscribe button that cannot work.
   */
  stripe_enabled: boolean;
  /** Whether the one free trial per merchant is still unused. */
  trial_available?: boolean;
  /** Whether the platform is open to this merchant right now. */
  has_access?: boolean;
  /** Offers running right now that this merchant could take. */
  offers: MerchantOffer[];
  /**
   * What going over the plan's allowance would cost if the period closed
   * now. Empty when the plan sells no allowances, which is the default.
   */
  overage: OveragePreviewRow[];
}

/** Thrown when the server refuses with a message written for the merchant. */
export class MerchantBillingError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'MerchantBillingError';
  }
}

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
    `${API_BASE_URL}/platform/merchant/billing${path}`,
    { ...init, headers: authHeaders() },
    { label: `merchant billing ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new MerchantBillingError(payload.message || 'Request failed', response.status);
  }

  return payload.data as T;
}

export function fetchMerchantBilling(): Promise<MerchantBillingPayload> {
  return api<MerchantBillingPayload>('');
}

/** One of the merchant's own invoices in full, for the printable document. */
export async function fetchMerchantInvoice(invoiceId: number): Promise<Invoice> {
  const data = await api<{ invoice: Invoice }>(`/invoices/${invoiceId}`);
  return data.invoice;
}

export async function requestPlanChange(planId: number, note?: string): Promise<PlanChangeRequest> {
  const data = await api<{ plan_request: PlanChangeRequest }>('/plan-requests', {
    method: 'POST',
    body: JSON.stringify({ plan_id: planId, note: note?.trim() || undefined }),
  });
  return data.plan_request;
}

export async function withdrawPlanRequest(requestId: number): Promise<PlanChangeRequest> {
  const data = await api<{ plan_request: PlanChangeRequest }>(`/plan-requests/${requestId}`, {
    method: 'DELETE',
  });
  return data.plan_request;
}
