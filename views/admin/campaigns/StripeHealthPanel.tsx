import React from 'react';
import { Link } from 'react-router-dom';
import { formatCentsAsCurrency } from '../../../utils/money';
import type { StripeHealth } from '../../../services/platformCampaigns';

interface StripeHealthPanelProps {
  health: StripeHealth | null;
  canManage: boolean;
  busy: boolean;
  onResyncPlans: () => void;
  /** Move everyone on a superseded Price onto the plan's current one. */
  onMigrateSubscribers: (planId: number) => void;
}

const Stat: React.FC<{ label: string; value: React.ReactNode; tone?: 'ok' | 'warn' | 'bad' }> = ({
  label,
  value,
  tone = 'ok',
}) => {
  const valueTone =
    tone === 'bad' ? 'text-rose-600' : tone === 'warn' ? 'text-amber-600' : 'text-slate-900';

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1 text-lg font-bold ${valueTone}`}>{value}</p>
    </div>
  );
};

/**
 * Whether the Stripe side is actually working.
 *
 * The question this answers is narrow and specific: can a merchant buy a plan
 * right now, and if not, which one of the four things is broken — the keys, the
 * webhook endpoint, a plan that never reached Stripe, or events arriving and
 * failing.
 *
 * ## Why the unsynced-plan list is named rather than counted
 *
 * A plan that is priced, active and public but has no Stripe Price shows no
 * Subscribe button, and from the console it looks completely normal. The
 * failure is silent on every other screen, so this is the one place it has to
 * be loud — with the plan's name and the actual Stripe error, not a number.
 *
 * ## Drift is reported, never auto-corrected
 *
 * `subscriptions_stale` counts Stripe-billed subscriptions nobody has heard
 * from in over a day. It is a prompt for a human, not a repair job that runs
 * itself: a bug in the status mapping quietly rewriting live billing rows
 * across the estate is a much worse outcome than a number somebody has to look
 * at.
 */
export const StripeHealthPanel: React.FC<StripeHealthPanelProps> = ({
  health,
  canManage,
  busy,
  onResyncPlans,
  onMigrateSubscribers,
}) => {
  if (!health) return null;

  if (!health.configured) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
        <h3 className="text-sm font-bold text-amber-900">Stripe is not connected</h3>
        <p className="mt-1 max-w-2xl text-[13px] font-medium text-amber-800">
          Merchants cannot buy a plan online until the platform Stripe keys are set. Plans, campaigns and
          entitlements all keep working — subscriptions are assigned by hand and invoiced separately until
          then.
        </p>
        <Link
          to="/admin/stripe-keys"
          className="mt-3 inline-block rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[12px] font-bold text-amber-900 transition hover:bg-amber-100"
        >
          Add the Stripe keys
        </Link>
      </section>
    );
  }

  const unsynced = health.plans_unsynced;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">Stripe</h3>
            {health.mode === 'test' && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                Sandbox
              </span>
            )}
          </div>
          <p className="text-[13px] font-medium text-slate-600">
            Plans push to Stripe automatically when you save them. These are the numbers worth watching.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            disabled={busy}
            onClick={onResyncPlans}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Re-sync all plans
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Sellable plans" value={`${health.plans_sellable} of ${health.plans_total}`} />
        <Stat
          label="Not in Stripe"
          value={unsynced.length}
          tone={unsynced.length > 0 ? 'bad' : 'ok'}
        />
        <Stat label="Paying by card" value={health.subscriptions_stripe} />
        <Stat label="Invoiced by hand" value={health.subscriptions_manual} />
        <Stat
          label="Failed webhooks"
          value={health.webhooks_failed}
          tone={health.webhooks_failed > 0 ? 'bad' : 'ok'}
        />
      </div>

      {!health.webhook_configured && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-800">
          No webhook signing secret is set. Payments will go through, but nothing will come back to update a
          merchant&rsquo;s plan — every subscription will need syncing by hand until this is fixed.
        </p>
      )}

      {health.subscriptions_stale > 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-800">
          {health.subscriptions_stale} subscription(s) have not been heard from by Stripe in over a day. That
          usually means a webhook event we do not subscribe to, or an endpoint that stopped delivering. Open a
          merchant and sync them to check.
        </p>
      )}

      {(health.grandfathered?.length ?? 0) > 0 && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3">
          <p className="text-[13px] font-bold text-sky-900">
            {health.grandfathered.length} merchant(s) are on an older price
          </p>
          <p className="mt-0.5 text-[12px] font-medium text-sky-800">
            A repricing keeps existing subscribers on the amount they signed at. Moving them is a
            decision with legal weight in some places, so it is never done automatically — reassign
            their plan from the merchant page when you want it to happen.
          </p>
          <ul className="mt-2 space-y-1">
            {health.grandfathered.slice(0, 10).map((row) => (
              <li key={row.tenant_id} className="text-[12px] font-medium text-sky-800">
                <span className="font-bold">{row.tenant_id}</span> — paying{' '}
                {formatCentsAsCurrency(row.paying_cents, row.currency)} on {row.plan_name ?? 'their plan'},
                now listed at {formatCentsAsCurrency(row.plan_cents, row.currency)}
              </li>
            ))}
          </ul>
          {health.grandfathered.length > 10 && (
            <p className="mt-1 text-[11px] font-semibold text-sky-700">
              and {health.grandfathered.length - 10} more
            </p>
          )}

          {/* One button per affected plan, because the move is per-plan.
              Deliberately not a single "migrate everything": repricing two
              cohorts at once is two decisions, and they rarely want both. */}
          {canManage && (
            <div className="mt-3 flex flex-wrap gap-2">
              {[...new Set(health.grandfathered.map((r) => r.plan_id).filter((id): id is number => typeof id === 'number'))].map(
                (planId) => {
                  const name = health.grandfathered.find((r) => r.plan_id === planId)?.plan_name ?? `plan #${planId}`;
                  const count = health.grandfathered.filter((r) => r.plan_id === planId).length;

                  return (
                    <button
                      key={planId}
                      type="button"
                      disabled={busy}
                      onClick={() => onMigrateSubscribers(planId)}
                      className="rounded-lg border border-sky-300 bg-white px-3 py-1.5 text-[12px] font-bold text-sky-800 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Move {count} on {name} to the current price
                    </button>
                  );
                },
              )}
            </div>
          )}
        </div>
      )}

      {unsynced.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="text-[13px] font-bold text-rose-900">
            These plans cannot be bought — they never reached Stripe
          </p>
          <ul className="mt-2 space-y-1.5">
            {unsynced.map((plan) => (
              <li key={plan.id} className="text-[12px] font-medium text-rose-800">
                <span className="font-bold">{plan.name}</span>
                {plan.error ? <span className="opacity-90"> — {plan.error}</span> : ' — not pushed yet'}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

export default StripeHealthPanel;
