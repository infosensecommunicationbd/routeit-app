import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import type { CampaignType } from './platformBilling';

/**
 * The merchant buying, changing and ending their own subscription.
 *
 * Separate from `merchantBilling.ts`, which reads the plan, the usage and the
 * invoices. This file is the write side, and everything in it ends in money
 * moving — worth keeping apart from the read path so a change to one cannot
 * quietly alter the other.
 *
 * ## Nothing here returns the new subscription
 *
 * Every call tells the server to tell Stripe something. The subscription row
 * is written by a Stripe webhook, never by the response to these calls: a
 * checkout that returned successfully has not necessarily been paid, and a
 * client that optimistically redrew the plan card would be showing the
 * merchant a plan they might not end up on.
 *
 * So the pattern is always: call, then `syncSubscription()` and reload the
 * billing payload. `syncSubscription` asks the server to pull from Stripe,
 * which closes the second or two where the webhook has not landed yet.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

/** An offer the merchant qualifies for right now. */
export interface MerchantOffer {
  id: number;
  name: string;
  description: string | null;
  type: CampaignType;
  value: number;
  currency: string | null;
  /** One human sentence for the offer, written by the server. */
  label: string;
  /** Applied automatically at checkout — no code for the merchant to type. */
  auto_apply: boolean;
  ends_at: string | null;
}

export interface CheckoutResult {
  /** Where to send the browser. Null when the plan changed in place instead. */
  checkout_url: string | null;
  session_id?: string;
  /** Plan trial plus any campaign days, as the merchant will experience it. */
  trial_days?: number;
  /** The lasting offer applied (the discount when there is one). */
  campaign?: MerchantOffer | null;
  /** Every offer applied — free days and a discount stack. */
  campaigns?: MerchantOffer[];
  /**
   * True when the merchant already had a live Stripe subscription, so the plan
   * moved directly — prorated, card already on file, no checkout page.
   */
  changed_in_place: boolean;
  /**
   * True when a free trial started on the spot — the path on a platform with
   * no online payment, where the plan's trial is the only thing that can be
   * granted without a card.
   */
  trial_started?: boolean;
}

export class SubscriptionActionError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'SubscriptionActionError';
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
    { label: `merchant subscription ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new SubscriptionActionError(payload.message || 'Request failed', response.status);
  }

  return payload.data as T;
}

/**
 * Start buying a plan.
 *
 * Returns either a Stripe Checkout URL to navigate to, or — when the merchant
 * already has a live subscription — confirmation that the plan moved in place.
 * The caller must handle both; assuming a URL is always present is how an
 * upgrade silently does nothing.
 */
export function startCheckout(planId: number, promotionCode?: string): Promise<CheckoutResult> {
  return api<CheckoutResult>('/checkout', {
    method: 'POST',
    body: JSON.stringify({
      plan_id: planId,
      promotion_code: promotionCode?.trim() || undefined,
    }),
  });
}

/**
 * A Stripe Billing Portal link — update the card, download Stripe's invoices,
 * cancel. Short-lived, so it is fetched at the moment of the click rather than
 * held from page load.
 */
export async function openBillingPortal(): Promise<string> {
  const data = await api<{ portal_url: string }>('/portal', { method: 'POST' });
  return data.portal_url;
}

/**
 * Cancel at the end of the paid period.
 *
 * Never immediate from here: the merchant keeps everything they paid for
 * until the period runs out. Only a platform admin can end one early.
 */
export function cancelSubscription(): Promise<{ ends_at: string | null }> {
  return api<{ ends_at: string | null }>('/cancel', { method: 'POST' });
}

/** Undo a scheduled cancellation. */
export function resumeSubscription(): Promise<unknown> {
  return api('/resume', { method: 'POST' });
}

/**
 * Pause collection instead of cancelling.
 *
 * For the merchant who closes for a season. Cancelling and resubscribing
 * would lose their plan, their price and any grandfathered Stripe Price —
 * all for a gap they intend to close. `resumeOn` schedules the restart, so
 * a merchant who forgets is not churn that looks voluntary.
 */
export function pauseSubscription(resumeOn?: string): Promise<{ resumes_at: string | null }> {
  return api<{ resumes_at: string | null }>('/pause', {
    method: 'POST',
    body: JSON.stringify({ resume_on: resumeOn || undefined }),
  });
}

/** Start a paused subscription again. */
export function unpauseSubscription(): Promise<unknown> {
  return api('/unpause', { method: 'POST' });
}

/**
 * Ask the server to pull this merchant's state from Stripe.
 *
 * Called when the billing tab comes back from a checkout redirect. Never
 * throws: a sync that could not reach Stripe is a "we are still confirming",
 * not an error the merchant should be shown after they have just paid.
 */
export async function syncSubscription(): Promise<boolean> {
  try {
    const data = await api<{ synced: boolean }>('/sync', { method: 'POST' });
    return data.synced;
  } catch {
    return false;
  }
}

/** Offers this merchant qualifies for right now. */
export async function fetchOffers(): Promise<MerchantOffer[]> {
  const data = await api<{ offers: MerchantOffer[] }>('/offers');
  return data.offers;
}

/**
 * How the billing tab was returned to, if it was.
 *
 * Stripe sends the merchant back with `?checkout=success` or
 * `?checkout=cancelled`. Read once on mount and then cleared from the URL, so
 * a refresh does not replay the success banner for a payment made days ago.
 */
export type CheckoutReturn = 'success' | 'cancelled' | null;

export function readCheckoutReturn(): CheckoutReturn {
  if (typeof window === 'undefined') return null;

  const params = new URLSearchParams(window.location.search);
  const value = params.get('checkout');

  return value === 'success' || value === 'cancelled' ? value : null;
}

/** Drop the checkout markers from the address bar without a navigation. */
export function clearCheckoutReturn(): void {
  if (typeof window === 'undefined') return;

  const url = new URL(window.location.href);
  if (!url.searchParams.has('checkout') && !url.searchParams.has('session_id')) return;

  url.searchParams.delete('checkout');
  url.searchParams.delete('session_id');
  window.history.replaceState({}, '', url.toString());
}
