import React, { useEffect, useState } from 'react';
import { SUBSCRIPTION_RESTRICTED_EVENT } from '../../services/http';
import { refreshTenantSessionPermissions } from '../../services/auth';
import { BILLING_SETTINGS_PATH, useSessionPlan } from '../../services/planFeatures';

/**
 * The one place the dashboard tells a merchant their subscription has lapsed.
 *
 * Rendered from the session plan block, which the server writes — the wording
 * and the severity are both decided server-side (`access_message`), so the
 * policy and the sentence describing it cannot drift apart. The client decides
 * only how it looks.
 *
 * Two states are worth showing:
 *
 * - **grace** — the paid period has ended but everything still works for a few
 *   more days. Amber, informative, dismissible in spirit: nothing is broken
 *   yet and the merchant should not be panicked into thinking it is.
 * - **restricted** — new orders and dispatch are frozen. Red, and it stays
 *   put. Reads, exports and in-flight deliveries still work, and the copy says
 *   so, because a merchant who thinks they have lost their data behaves very
 *   differently from one who knows they have not.
 *
 * `full` renders nothing at all, which is every merchant on a healthy plan and
 * every merchant with no plan.
 */
interface SubscriptionAccessBannerProps {
  /** Compact form for inside the billing tab, where the context is obvious. */
  compact?: boolean;
  className?: string;
}

export const SubscriptionAccessBanner: React.FC<SubscriptionAccessBannerProps> = ({
  compact = false,
  className = '',
}) => {
  const plan = useSessionPlan();

  /*
   * A refused write makes the banner appear on the same page view.
   *
   * Without this, a merchant whose session was minted before the lapse
   * clicks Create, gets a 402, and sees only whatever error that one screen
   * renders — with no banner explaining it, because the session plan block
   * still says `full`. Refreshing the session on the refusal closes that
   * gap, and `useSessionPlan` picks the new block up on the event the
   * refresh fires.
   *
   * Guarded by a ref-like flag rather than refreshing on every 402: a page
   * that fires several parallel writes would otherwise queue one session
   * refresh per rejected call.
   */
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const onRestricted = () => {
      if (refreshing) return;
      setRefreshing(true);
      void Promise.resolve(refreshTenantSessionPermissions())
        .catch(() => undefined)
        .finally(() => setRefreshing(false));
    };

    window.addEventListener(SUBSCRIPTION_RESTRICTED_EVENT, onRestricted);
    return () => window.removeEventListener(SUBSCRIPTION_RESTRICTED_EVENT, onRestricted);
  }, [refreshing]);

  // No plan block at all is a legacy session or a merchant outside billing.
  // Both are unrestricted, and a banner would be the client inventing a
  // problem the server never reported.
  if (!plan || plan.access_level === 'full' || !plan.access_message) return null;

  const restricted = plan.access_level === 'restricted';

  const tone = restricted
    ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-100'
    : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100';

  const action = restricted
    ? 'border-rose-300 bg-rose-600 text-white hover:bg-rose-700 dark:border-rose-800'
    : 'border-amber-300 bg-amber-600 text-white hover:bg-amber-700 dark:border-amber-800';

  return (
    <div role="status" className={`rounded-xl border px-4 py-3 ${tone} ${className}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold">
            {restricted ? 'Your subscription has ended' : 'Your subscription needs attention'}
          </p>
          <p className="mt-0.5 text-[12px] opacity-90">{plan.access_message}</p>
        </div>
        {!compact && (
          <a
            href={BILLING_SETTINGS_PATH}
            className={`inline-flex shrink-0 items-center justify-center rounded-xl border px-4 py-2 text-[12px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${action}`}
          >
            {restricted ? 'Resubscribe' : 'Update payment'}
          </a>
        )}
      </div>
    </div>
  );
};

export default SubscriptionAccessBanner;
