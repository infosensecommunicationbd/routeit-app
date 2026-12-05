import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';
import type { CampaignDuration, CampaignType } from './platformBilling';

/**
 * Promotional campaigns and the Stripe integration's controls.
 *
 * Two related things the platform console needs and `platformBilling.ts` has
 * no business growing into: the offers the platform is running, and the
 * plumbing that connects the catalog to Stripe.
 *
 * ## Campaigns are not coupons
 *
 * A coupon is a code a merchant types. A campaign can also be *auto-applied* —
 * everyone who subscribes inside the window gets it without knowing it exists —
 * and it can grant **extra free days**, which is not a discount and has no
 * Stripe object at all. Those two capabilities are why this is separate from
 * the coupon endpoints rather than a flag on them.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

// ---------------------------------------------------------------- //
// Types                                                             //
// ---------------------------------------------------------------- //

/**
 * When a capped campaign's place is taken: as the subscription starts (trial
 * included), or only once the merchant pays — reserved until then, and given
 * back if they leave unpaid.
 */
export type CampaignCountsOn = 'checkout' | 'first_payment';

/** Who can get it: anyone, merchants who never subscribed, or lapsed ones coming back. */
export type CampaignAudience = 'everyone' | 'new' | 'returning';

/** Where a merchant's place in a campaign stands. */
export type CampaignPlaceStatus = 'held' | 'pending' | 'confirmed' | 'released';

/** A campaign's places, by state. */
export interface CampaignPlaces {
  confirmed: number;
  /** Subscribed, waiting on a first payment. */
  pending: number;
  /** On the Stripe checkout page right now. */
  in_checkout: number;
  /** Left before paying; the place went back to the pool. */
  released: number;
  /** Released after the campaign closed, so nobody could take it. */
  released_after_close: number;
  /** Null when there is no limit. */
  left: number | null;
}

export interface CampaignOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export interface Campaign {
  id: number;
  name: string;
  description: string | null;
  /** Typeable code. Null for an auto-applied or admin-granted offer. */
  code: string | null;
  type: CampaignType;
  /** Days, percent, or cents — read according to `type`. */
  value: number;
  currency: string | null;
  duration: CampaignDuration;
  duration_months: number | null;
  starts_at: string | null;
  ends_at: string | null;
  max_redemptions: number | null;
  /** Places taken for good or reserved — what the limit reads. */
  redeemed_count: number;
  counts_on: CampaignCountsOn;
  audience: CampaignAudience;
  places: CampaignPlaces;
  /** Empty means every plan. */
  plan_ids: number[];
  /** Applied to everyone who subscribes in the window, with no code. */
  auto_apply: boolean;
  is_active: boolean;
  /** Switched on AND inside its window AND not out of capacity. */
  is_running: boolean;
  /** One human sentence for the offer, written by the server. */
  label: string;
  stripe_coupon_id: string | null;
  stripe_promotion_code_id: string | null;
  stripe_sync_error: string | null;
  stripe_synced_at: string | null;
  created_at: string | null;
}

export interface CampaignsPayload {
  campaigns: Campaign[];
  types: Array<{ value: CampaignType; label: string }>;
  durations: Array<{ value: CampaignDuration; label: string }>;
  counts_on: CampaignOption<CampaignCountsOn>[];
  audiences: CampaignOption<CampaignAudience>[];
}

export interface CampaignInput {
  name: string;
  description?: string | null;
  code?: string | null;
  type: CampaignType;
  value: number;
  currency?: string | null;
  duration?: CampaignDuration;
  duration_months?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  max_redemptions?: number | null;
  counts_on?: CampaignCountsOn;
  audience?: CampaignAudience;
  plan_ids?: number[] | null;
  auto_apply?: boolean;
  is_active?: boolean;
}

/** One merchant's place in a campaign. Lapsed checkouts are not listed. */
export interface CampaignRedemption {
  id: number;
  tenant_id: string;
  tenant_name: string | null;
  plan_id: number | null;
  plan_name: string | null;
  /** What `granted_discount_cents` is in — the plan's currency. */
  currency: string;
  status: CampaignPlaceStatus;
  /** The merchant's subscription today, e.g. `trialing` or `canceled`. */
  subscription_status: string | null;
  /** Display form of `subscription_status`, written by the server. */
  subscription_status_label: string | null;
  granted_days: number;
  granted_discount_cents: number;
  granted_by: string;
  held_until: string | null;
  redeemed_at: string | null;
  confirmed_at: string | null;
  released_at: string | null;
  release_reason: string | null;
}

/** A plan that ought to be sellable but has not reached Stripe. */
export interface UnsyncedPlan {
  id: number;
  name: string;
  key: string;
  error: string | null;
}

export interface WebhookEventRow {
  id: number;
  stripe_event_id: string;
  type: string;
  status: string;
  error: string | null;
  processed_at: string | null;
  created_at: string | null;
}

/**
 * A merchant still paying a Stripe Price their plan has moved on from.
 *
 * Repricing a plan grandfathers existing subscribers on purpose. It is also
 * invisible everywhere else — the console shows them on "Growth", and Growth
 * now costs more than they pay — so the health panel names them.
 */
export interface GrandfatheredSubscriber {
  tenant_id: string;
  /** Needed to offer the bulk move, which targets a plan not a merchant. */
  plan_id?: number | null;
  plan_name: string | null;
  /** What they actually pay, per interval. */
  paying_cents: number;
  /** What the plan costs now. */
  plan_cents: number;
  currency: string;
}

/**
 * The Stripe integration's vital signs.
 *
 * Deliberately cheap — counts and a short event list, no per-subscription
 * Stripe calls — so the console can poll it without costing a round trip per
 * merchant.
 */
export interface StripeHealth {
  /** Keys present and billing switched on. Everything else is moot without it. */
  configured: boolean;
  webhook_configured: boolean;
  /**
   * Which Stripe account these numbers describe.
   *
   * Shown because "0 sellable plans" reads as a bug until you notice the
   * platform is pointed at sandbox. Optional: a deployment running an
   * older API than this bundle will not send it.
   */
  mode?: 'test' | 'live';
  /** 'database' | 'environment' | 'none' — where the active keys came from. */
  credential_source?: 'database' | 'environment' | 'none';
  plans_total: number;
  plans_sellable: number;
  /** Priced and active but not in Stripe — these show no Subscribe button. */
  plans_unsynced: UnsyncedPlan[];
  campaigns_with_errors: number;
  webhooks_failed: number;
  /** Stripe-billed subscriptions not heard from in over a day. */
  subscriptions_stale: number;
  subscriptions_stripe: number;
  subscriptions_manual: number;
  recent_webhooks: WebhookEventRow[];
  /** Subscribers left behind by a repricing. Reported, never auto-migrated. */
  grandfathered: GrandfatheredSubscriber[];
  grace_days: number;
}

// ---------------------------------------------------------------- //
// Transport                                                         //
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
    { label: `platform billing ${init.method ?? 'GET'} ${path}` },
  );

  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data as T;
}

// ---------------------------------------------------------------- //
// Campaigns                                                         //
// ---------------------------------------------------------------- //

export function fetchCampaigns(): Promise<CampaignsPayload> {
  return api<CampaignsPayload>('/campaigns');
}

export async function createCampaign(input: CampaignInput): Promise<Campaign> {
  const data = await api<{ campaign: Campaign }>('/campaigns', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.campaign;
}

export async function updateCampaign(campaignId: number, input: Partial<CampaignInput>): Promise<Campaign> {
  const data = await api<{ campaign: Campaign }>(`/campaigns/${campaignId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.campaign;
}

/**
 * End a campaign.
 *
 * Merchants already enjoying it keep what they were given — the platform
 * promised it, and clawing back a free month because the offer closed is not
 * something a platform gets to do.
 */
export function endCampaign(campaignId: number): Promise<unknown> {
  return api(`/campaigns/${campaignId}`, { method: 'DELETE' });
}

export async function fetchCampaignRedemptions(campaignId: number): Promise<CampaignRedemption[]> {
  const data = await api<{ redemptions: CampaignRedemption[] }>(`/campaigns/${campaignId}/redemptions`);
  return data.redemptions;
}

// ---------------------------------------------------------------- //
// Stripe operations                                                 //
// ---------------------------------------------------------------- //

export function fetchStripeHealth(): Promise<StripeHealth> {
  return api<StripeHealth>('/stripe/health');
}

/** Re-push the whole catalog. The repair path after a Stripe outage. */
export function syncAllPlansToStripe(): Promise<{ synced: number; failed: number }> {
  return api('/stripe/sync-plans', { method: 'POST' });
}

export function syncPlanToStripe(planId: number): Promise<{
  stripe_product_id: string | null;
  stripe_price_id: string | null;
  stripe_sync_error: string | null;
}> {
  return api(`/stripe/plans/${planId}/sync`, { method: 'POST' });
}

/**
 * Pull one merchant's subscription from Stripe.
 *
 * What support presses when a merchant says "I paid and it still says I have
 * not". Runs the same sync the webhook does, so the outcome is identical to
 * the webhook having arrived.
 */
export function syncSubscriptionFromStripe(tenantId: string): Promise<{
  status: string;
  stripe_status: string | null;
  access_level: string;
  current_period_end: string | null;
  synced_at: string | null;
}> {
  return api(`/stripe/subscriptions/${encodeURIComponent(tenantId)}/sync`, { method: 'POST' });
}

/**
 * Give a merchant free time.
 *
 * How it lands depends on where they are — a trial gets extended, an active
 * subscription gets a balance credit worth those days, a manually billed one
 * has its period moved. The response names the mechanism so the console can
 * tell the merchant the truth rather than a guess.
 */
export function grantBonusDays(
  tenantId: string,
  days: number,
  reason?: string,
): Promise<{ method: 'trial_extended' | 'credited' | 'local' | 'none'; days: number; credit_cents?: number }> {
  return api(`/stripe/subscriptions/${encodeURIComponent(tenantId)}/bonus-days`, {
    method: 'POST',
    body: JSON.stringify({ days, reason: reason?.trim() || undefined }),
  });
}

/**
 * End a merchant's subscription from the console.
 *
 * `immediately` is the admin-only escalation — fraud, abuse, a merchant who
 * asked to be cut off today. The self-serve path never offers it.
 */
export function cancelSubscriptionAsAdmin(
  tenantId: string,
  immediately = false,
  reason?: string,
): Promise<{ status: string; cancel_at: string | null }> {
  return api(`/stripe/subscriptions/${encodeURIComponent(tenantId)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ immediately, reason: reason?.trim() || undefined }),
  });
}

/**
 * Move every subscriber left on a superseded Price onto the plan's current
 * one, prorated.
 *
 * `confirm` must be the plan key. A bulk price change is not something to
 * trigger by mis-clicking a row, and typing the key is cheap next to
 * repricing a hundred merchants by accident.
 */
export function migrateSubscribersToCurrentPrice(
  planId: number,
  confirm: string,
): Promise<{ moved: number; failed: Array<{ tenant_id: string; error: string }> }> {
  return api(`/stripe/plans/${planId}/migrate-subscribers`, {
    method: 'POST',
    body: JSON.stringify({ confirm }),
  });
}

/** Replay a webhook we failed to handle. Re-reads the event from Stripe. */
export function replayWebhook(eventId: number): Promise<{ status: string }> {
  return api(`/stripe/webhooks/${eventId}/replay`, { method: 'POST' });
}

// ---------------------------------------------------------------- //
// Presentation                                                      //
// ---------------------------------------------------------------- //

export const CAMPAIGN_STATUS_STYLES: Record<'running' | 'scheduled' | 'ended' | 'paused', string> = {
  running: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  scheduled: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  ended: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  paused: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
};

/**
 * Where a campaign is in its life.
 *
 * `is_running` from the server already folds the window and the cap together,
 * so this only has to tell apart the three reasons it might be false — which
 * is exactly what an admin looking at a greyed-out row wants to know.
 */
export function campaignPhase(campaign: Campaign): 'running' | 'scheduled' | 'ended' | 'paused' {
  if (campaign.is_running) return 'running';
  if (!campaign.is_active) return 'paused';

  const now = Date.now();
  if (campaign.starts_at && new Date(campaign.starts_at).getTime() > now) return 'scheduled';

  return 'ended';
}
