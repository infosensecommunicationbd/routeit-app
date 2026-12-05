import React, { useMemo } from 'react';
import InlineLoader from '../../../../../components/common/InlineLoader';
import SubscriptionAccessBanner from '../../../../../components/common/SubscriptionAccessBanner';
import { CurrentPlanCard } from './components/CurrentPlanCard';
import { InvoicesTable } from './components/InvoicesTable';
import { OffersPanel } from './components/OffersPanel';
import { OveragePanel } from './components/OveragePanel';
import { PlanCatalog } from './components/PlanCatalog';
import { PlanRequestPanel } from './components/PlanRequestPanel';
import { RequestPlanDialog } from './components/RequestPlanDialog';
import { SubscriptionControls } from './components/SubscriptionControls';
import { UsageMeters } from './components/UsageMeters';
import { indexFeatures } from './helpers';
import { useBillingTab } from './hooks/useBillingTab';
import { usePlanChangeGuard } from './hooks/usePlanChangeGuard';
import { useSubscriptionActions } from './hooks/useSubscriptionActions';

/**
 * Settings → Plan & billing.
 *
 * What the merchant is on, how much of it they use, the plans they could
 * move to, and what Routeit has billed them.
 *
 * Two paths out of here, and which one a plan gets is the server's call:
 *
 * - A **public, priced, Stripe-synced** plan is bought on the spot. Nobody
 *   should have to wait for approval to hand over money.
 * - A **private or custom** plan is requested, and a person at Routeit
 *   decides. A negotiated contract is a conversation, not a checkout.
 *
 * Assembly only — loading lives in useBillingTab, the Stripe round trips in
 * useSubscriptionActions, and each panel owns its own rendering.
 */
export const BillingTab: React.FC = () => {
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

  const featureIndex = useMemo(() => indexFeatures(data?.features ?? []), [data?.features]);

  if (loading) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <InlineLoader message="Loading your plan…" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6 shadow-sm dark:border-red-900/60 dark:bg-slate-900">
        <p className="text-[13px] font-semibold text-red-700 dark:text-red-300">Could not load your plan.</p>
        <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">{error ?? 'Something went wrong.'}</p>
        <button
          type="button"
          onClick={() => void reload()}
          className="mt-4 rounded-xl border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Plan & billing</h2>
        <p className="text-[12px] text-gray-500 dark:text-slate-400">Your Routeit plan, what it includes, and what you have been billed.</p>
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

      {/* Server-written, so the lapse wording and the lapse policy cannot
          drift apart. Renders nothing for a healthy plan. */}
      <SubscriptionAccessBanner compact />

      {actions.confirming && (
        <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
          <InlineLoader message="Confirming your payment…" />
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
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
        <UsageMeters usage={data.usage} features={featureIndex} />
      </div>

      {/* Where they stand against the plan's allowance. Renders nothing
          unless the plan actually sells one. */}
      <OveragePanel rows={data.overage} />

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

      <InvoicesTable invoices={data.invoices} />

      {planChangeDialog}

      <RequestPlanDialog
        plan={dialogPlan}
        current={data.subscription}
        busy={busy}
        onClose={closeRequestDialog}
        onSubmit={submitRequest}
      />
    </div>
  );
};

export default BillingTab;
