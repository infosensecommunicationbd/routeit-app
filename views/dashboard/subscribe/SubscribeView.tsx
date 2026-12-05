import React, { useEffect, useMemo } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import InlineLoader from '../../../components/common/InlineLoader';
import { clearAuthSession, syncSessionPlanAccess } from '../../../services/auth';
import { useMerchantBrand } from '../../../services/merchantBrand';
import { isPlanLocked, useSessionPlan } from '../../../services/planFeatures';
import { CurrentPlanCard } from '../settings/tabs/billing/components/CurrentPlanCard';
import { OffersPanel } from '../settings/tabs/billing/components/OffersPanel';
import { PlanCatalog } from '../settings/tabs/billing/components/PlanCatalog';
import { PlanRequestPanel } from '../settings/tabs/billing/components/PlanRequestPanel';
import { RequestPlanDialog } from '../settings/tabs/billing/components/RequestPlanDialog';
import { SubscriptionControls } from '../settings/tabs/billing/components/SubscriptionControls';
import { useBillingTab } from '../settings/tabs/billing/hooks/useBillingTab';
import { usePlanChangeGuard } from '../settings/tabs/billing/hooks/usePlanChangeGuard';
import { useSubscriptionActions } from '../settings/tabs/billing/hooks/useSubscriptionActions';
import { SignupProgress } from './components/SignupProgress';
import { lockCopy } from './helpers';

/**
 * The pricing step: where a merchant without platform access is held.
 *
 * Register → verify email → HERE → trial or payment → dashboard. Also where a
 * merchant lands when a trial ends or a subscription lapses. It sits outside
 * the dashboard shell on purpose — the shell's navigation would only lead to
 * pages the server refuses.
 *
 * Assembly only: loading and plan requests come from useBillingTab, trials and
 * Stripe round trips from useSubscriptionActions, exactly as on Settings →
 * Plan & billing. Once access opens the page hands over to the dashboard.
 */
export const SubscribeView: React.FC = () => {
  const navigate = useNavigate();
  const plan = useSessionPlan();
  const brand = useMerchantBrand();
  const {
    data,
    loading,
    error,
    busy,
    notice,
    dialogPlan,
    openRequestDialog,
    closeRequestDialog,
    submitRequest,
    withdraw,
    reload,
    notify,
  } = useBillingTab();
  const actions = useSubscriptionActions(reload, notify);
  const { guardedSubscribe, planChangeDialog } = usePlanChangeGuard(
    data?.subscription,
    actions.subscribe,
    actions.working,
  );

  // The billing payload is the server's live answer; mirror it into the
  // session so the dashboard gate agrees with it and nobody bounces back.
  useEffect(() => {
    if (data && typeof data.has_access === 'boolean') syncSessionPlanAccess(data.has_access);
  }, [data]);

  // An admin approving a plan request, or a checkout finished in another
  // tab, happens off this page. Re-read on return so the merchant is let in
  // without having to refresh.
  useEffect(() => {
    const onFocus = () => { void reload(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [reload]);

  const copy = useMemo(() => lockCopy(plan, brand.name), [plan, brand.name]);

  if (!isPlanLocked(plan) && !actions.confirming) {
    return <Navigate to="/dashboard" replace />;
  }

  const signOut = () => {
    clearAuthSession();
    navigate('/login', { replace: true });
  };

  const hasLapsedSubscription = Boolean(data?.subscription) && copy.stage !== 'first_plan';

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      <header className="border-b border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {brand.logoUrl ? (
              <img src={brand.logoUrl} alt={brand.name || 'Business logo'} className="h-8 w-8 rounded-lg object-cover" />
            ) : (
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#2548AB] text-[13px] font-bold text-white" aria-hidden="true">
                {(brand.name || 'R').charAt(0).toUpperCase()}
              </span>
            )}
            <span className="truncate text-[13px] font-semibold text-gray-900 dark:text-white">{brand.name || 'Routeit'}</span>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="rounded-xl border border-gray-200 px-3 py-1.5 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <div className="space-y-3">
          {copy.stage === 'first_plan' && <SignupProgress />}
          <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl dark:text-white">{copy.heading}</h1>
          <p className="max-w-2xl text-[13px] text-gray-600 dark:text-slate-400">{copy.body}</p>
        </div>

        {notice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-[12px] font-medium ${
              notice.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        {actions.confirming && (
          <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
            <InlineLoader message="Confirming your payment…" />
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <InlineLoader message="Loading plans…" />
          </div>
        ) : error || !data ? (
          <div className="rounded-xl border border-red-200 bg-white p-6 shadow-sm dark:border-red-900/60 dark:bg-slate-900">
            <p className="text-[13px] font-semibold text-red-700 dark:text-red-300">Could not load the plans.</p>
            <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">{error ?? 'Something went wrong.'}</p>
            <button
              type="button"
              onClick={() => void reload()}
              className="mt-4 rounded-xl border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {!data.can_manage && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                Only the account owner can choose a plan. Ask them to sign in and pick one, then come back here.
              </div>
            )}

            <OffersPanel offers={data.offers} />

            <PlanRequestPanel
              open={data.plan_request}
              history={data.request_history}
              busy={busy}
              canManage={data.can_manage}
              onWithdraw={(id) => void withdraw(id)}
            />

            {/* A merchant whose paid subscription lapsed may only need to
                fix their card, not pick a new plan. */}
            {hasLapsedSubscription && data.subscription?.is_stripe_billed && (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <CurrentPlanCard subscription={data.subscription} bare />
                <SubscriptionControls
                  subscription={data.subscription}
                  stripeEnabled={data.stripe_enabled}
                  canManage={data.can_manage}
                  working={actions.working}
                  onManageBilling={() => void actions.manageBilling()}
                  onCancel={() => void actions.cancel()}
                  onResume={() => void actions.resume()}
                  onPause={() => void actions.pause()}
                  onUnpause={() => void actions.unpause()}
                />
              </div>
            )}

            <PlanCatalog
              plans={data.plans}
              features={data.features}
              hasOpenRequest={data.plan_request !== null}
              canManage={data.can_manage}
              stripeEnabled={data.stripe_enabled}
              trialAvailable={data.trial_available}
              working={actions.working}
              onSubscribe={guardedSubscribe}
              onChoose={openRequestDialog}
            />

            {planChangeDialog}

            <RequestPlanDialog
              plan={dialogPlan}
              current={data.subscription}
              busy={busy}
              onClose={closeRequestDialog}
              onSubmit={submitRequest}
            />
          </>
        )}
      </main>
    </div>
  );
};

export default SubscribeView;
