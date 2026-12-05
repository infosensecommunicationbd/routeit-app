import React, { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { refreshTenantSessionPermissions } from '../../../services/auth';
import { SUBSCRIPTION_RESTRICTED_EVENT } from '../../../services/http';
import { isPlanLocked, SUBSCRIBE_PATH, useSessionPlan } from '../../../services/planFeatures';

/**
 * Holds a locked merchant on the pricing step.
 *
 * Wraps every merchant dashboard route except the pricing step itself. While
 * the session's plan block says `restricted` — no plan picked yet, a trial
 * that ended, a subscription that lapsed — every route renders a redirect to
 * `/dashboard/subscribe` instead, so the dashboard shell (and the dozen
 * requests it fires on mount) never loads for a merchant who cannot use it.
 *
 * The server enforces the same lock on every API call; this is the screen,
 * not the security. A 402 from the server refreshes the session, which is
 * what flips this gate when the client had not heard about a lapse yet.
 *
 * A Stripe checkout return (`?checkout=…`) is carried along, so a merchant
 * who paid and lands back here before the webhook does still gets the
 * confirmation round trip on the pricing step.
 */
export const SubscriptionGate: React.FC = () => {
  const plan = useSessionPlan();
  const location = useLocation();
  const refreshing = useRef(false);

  useEffect(() => {
    const onRestricted = () => {
      if (refreshing.current) return;
      refreshing.current = true;
      void Promise.resolve(refreshTenantSessionPermissions())
        .catch(() => undefined)
        .finally(() => { refreshing.current = false; });
    };
    window.addEventListener(SUBSCRIPTION_RESTRICTED_EVENT, onRestricted);
    return () => window.removeEventListener(SUBSCRIPTION_RESTRICTED_EVENT, onRestricted);
  }, []);

  if (isPlanLocked(plan)) {
    const search = new URLSearchParams(location.search).has('checkout') ? location.search : '';
    return <Navigate to={`${SUBSCRIBE_PATH}${search}`} replace />;
  }

  return <Outlet />;
};

export default SubscriptionGate;
