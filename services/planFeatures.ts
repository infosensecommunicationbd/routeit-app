import { useEffect, useState } from 'react';
import { AUTH_SESSION_UPDATED_EVENT, getAuthSession } from './auth';

/**
 * The merchant's plan as the session knows it.
 *
 * The backend puts a compact `plan` block on every merchant session payload
 * (login, SSO exchange, `/auth/me`): what they are on, whether it currently
 * grants access, and the feature switches it turns on. That is enough for the
 * dashboard to name the plan and decide what to lock without a second request;
 * the full picture (usage, invoices, the catalog) lives on the billing tab.
 *
 * A merchant on no plan gets a block with `has_subscription: false` and
 * `access_level: 'restricted'` — they are held on the pricing step. An
 * absent block means a legacy session; the feature helpers below treat that
 * as unrestricted rather than refusing on the server's behalf.
 */
export interface SessionPlan {
  /** False until the merchant has picked a plan on the pricing step. */
  has_subscription?: boolean;
  /** Whether the one free trial per merchant is still unused. */
  trial_available?: boolean;
  key: string | null;
  name: string | null;
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'expired' | null;
  status_label: string | null;
  grants_access: boolean;
  /**
   * The graded answer: `full`, `grace` or `restricted`.
   *
   * `grace` carries the same permissions as `full` — a lapsed period that
   * has not run past its grace window still works, and the state exists so
   * the dashboard can say so before anything breaks. Only `restricted`
   * means writes are frozen, and the server enforces that independently.
   *
   * Optional because a session minted before this shipped will not carry
   * it, and those resolve as unrestricted.
   */
  access_level?: 'full' | 'grace' | 'restricted';
  /** What to tell the merchant, written by the server. Null when full. */
  access_message?: string | null;
  trial_ends_at: string | null;
  /** Whole days of trial left; null when not trialing, 0 when ending today. */
  trial_days_remaining?: number | null;
  current_period_end: string | null;
  /** Set when cancel is scheduled but paid time remains. */
  cancel_at?: string | null;
  /** Whether Stripe collects this subscription, rather than a person. */
  is_stripe_billed?: boolean;
  /** Feature keys the plan switches on. Empty when the plan grants nothing. */
  features: string[];
}

/** Feature keys the dashboard gates on. Mirrors the server catalog. */
export const PLAN_FEATURE = {
  whitelabel: 'whitelabel',
  customDomain: 'custom_domain',
  outboundWebhooks: 'outbound_webhooks',
  routeOptimization: 'route_optimization',
  bulkImport: 'bulk_import',
  advancedAnalytics: 'advanced_analytics',
  multiWarehouse: 'multi_warehouse',
  zoning: 'zoning',
  scannerApp: 'scanner_app',
  chainOfCustody: 'chain_of_custody',
  apiAccess: 'api_access',
} as const;

export type PlanFeatureKey = (typeof PLAN_FEATURE)[keyof typeof PLAN_FEATURE];

export function getSessionPlan(): SessionPlan | null {
  const plan = getAuthSession()?.tenant?.plan;
  return plan ?? null;
}

/**
 * The session plan, re-read whenever the session is refreshed.
 *
 * `getSessionPlan()` reads synchronously, so a component calling it only
 * reflects an approved plan change if something re-renders it. This hook
 * subscribes to AUTH_SESSION_UPDATED_EVENT (fired by the dashboard's
 * focus-time refresh and the billing tab) and hands back the current block.
 */
export function useSessionPlan(): SessionPlan | null {
  const [plan, setPlan] = useState<SessionPlan | null>(() => getSessionPlan());
  useEffect(() => {
    const sync = () => setPlan(getSessionPlan());
    window.addEventListener(AUTH_SESSION_UPDATED_EVENT, sync);
    return () => window.removeEventListener(AUTH_SESSION_UPDATED_EVENT, sync);
  }, []);
  return plan;
}

/**
 * Whether the merchant's plan includes a feature.
 *
 * True when the session carries no plan block (legacy session, or no plan at
 * all): the server is the authority, and it treats those as unrestricted.
 */
export function hasPlanFeature(feature: PlanFeatureKey | string): boolean {
  const plan = getSessionPlan();
  if (!plan || plan.key === null) return true;
  return plan.features.includes(feature);
}

/**
 * Whether the merchant's subscription currently allows writes.
 *
 * Advisory only — the server enforces this in middleware and is the
 * authority. This exists so a create surface can disable its submit and say
 * why, rather than letting somebody fill in a long form and hit a 402.
 *
 * **Forward-only**, in the sense docs/DEVELOPMENT_RULES.md uses: adopt it in new create
 * surfaces, and migrate existing ones opportunistically. It is deliberately
 * NOT wired into sidebar locking, because a restricted merchant keeps full
 * READ access — locking navigation would hide the order history and exports
 * the lapse policy exists to protect. Until a surface adopts it, the
 * fallback is the server's 402 message plus SubscriptionAccessBanner, which
 * is correct, just later than it could be.
 *
 * True when the session carries no access level, matching every other gate
 * here: a client that refused on the server's behalf because it had not
 * heard about the plan yet would be inventing a lockout.
 */
export function subscriptionAllowsWrites(): boolean {
  const plan = getSessionPlan();
  return plan?.access_level !== 'restricted';
}

/** The live version of the above, for components that must stay current. */
export function useSubscriptionAllowsWrites(): boolean {
  const plan = useSessionPlan();
  return plan?.access_level !== 'restricted';
}

/** Where the merchant goes to see and change their plan. */
export const BILLING_SETTINGS_PATH = '/dashboard/settings?tab=billing';

/**
 * The pricing step a locked merchant is held on.
 *
 * The dashboard sends every route here while the platform is locked — no
 * plan picked yet, a trial that ended, or a subscription that lapsed past its
 * grace window. The server enforces the same lock on every API read and
 * write, so this is the screen, not the security.
 */
export const SUBSCRIBE_PATH = '/dashboard/subscribe';

/**
 * Whether the platform is locked for this merchant.
 *
 * Only `restricted` locks. A session with no plan block at all (minted before
 * the block shipped) is not locked client-side: the server answers its first
 * request with a 402, which refreshes the session, which then carries the
 * block and locks it properly.
 */
export function isPlanLocked(plan: SessionPlan | null): boolean {
  return plan?.access_level === 'restricted';
}
