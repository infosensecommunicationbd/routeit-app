import React, { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import AdminPageHeader from './components/AdminPageHeader';
import PlanEditorModal from './billing/PlanEditorModal';
import { formatCentsAsCurrency } from '../../utils/money';
import { adminCan } from '../../services/platformAdmin';
import {
  deletePlan,
  fetchPlanCatalog,
  formatPlanPrice,
  type FeatureDefinition,
  type Plan,
  type PlanEnforcement,
} from '../../services/platformBilling';

const AdminPlansView: React.FC = () => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [features, setFeatures] = useState<FeatureDefinition[]>([]);
  const [enforcementModes, setEnforcementModes] = useState<Array<{ value: PlanEnforcement; label: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Plan | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Plan | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [busy, setBusy] = useState(false);

  const canManage = adminCan('platform.billing.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPlanCatalog();
      setPlans(data.plans);
      setFeatures(data.features);
      setEnforcementModes(data.enforcement_modes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the plan catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const runDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setDeleteError('');
    try {
      await deletePlan(deleteTarget.id);
      setPlans((prev) => prev.filter((plan) => plan.id !== deleteTarget.id));
      setNotice(`Plan "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      // The API refuses to delete a plan with subscribers, and that refusal
      // is the whole explanation — keep the dialog open so it can be read.
      setDeleteError(err instanceof Error ? err.message : 'Could not delete the plan.');
    } finally {
      setBusy(false);
    }
  };

  const upsertPlan = (plan: Plan) => {
    setPlans((prev) => {
      const exists = prev.some((row) => row.id === plan.id);
      return exists ? prev.map((row) => (row.id === plan.id ? plan : row)) : [...prev, plan];
    });
  };

  /** Count the features a plan actually grants, for the card summary. */
  const grantedCount = (plan: Plan): number =>
    Object.values(plan.features).filter((f) => f.configured && (f.enabled || f.limit_value !== null)).length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Revenue"
        title="Plans"
        description="What the platform sells. A plan's limits and features decide what every merchant on it is allowed to do."
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
            >
              Create plan
            </button>
          ) : undefined
        }
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-[12px] font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <InlineLoader message="Loading the plan catalog…" />
        </div>
      ) : plans.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <EmptyState
            message="No plans yet."
            hint={
              canManage
                ? 'Create your first plan to start putting merchants on one. Until a merchant is on a plan, nothing is restricted for them.'
                : 'Nobody has created a plan yet.'
            }
          />
          {canManage && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
              >
                Create plan
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.id}
              className={`flex flex-col justify-between gap-4 rounded-2xl border bg-white p-5 shadow-sm ${
                plan.is_active ? 'border-slate-200' : 'border-slate-200 opacity-70'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900">{plan.name}</h3>
                    <p className="font-mono text-[11px] text-slate-400">{plan.key}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {!plan.is_active && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Inactive
                      </span>
                    )}
                    {!plan.is_public && (
                      <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-700">
                        Private
                      </span>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-xl font-semibold text-slate-900">
                  {formatPlanPrice(plan.price_cents, plan.currency, plan.interval, formatCentsAsCurrency)}
                </p>
                {plan.trial_days > 0 && (
                  <p className="mt-0.5 text-[12px] text-slate-500">{plan.trial_days}-day trial</p>
                )}

                {plan.description && (
                  <p className="mt-3 text-[13px] leading-relaxed text-slate-600">{plan.description}</p>
                )}

                <dl className="mt-4 flex gap-5 border-t border-slate-100 pt-3 text-[12px]">
                  <div>
                    <dt className="text-slate-400">Subscribers</dt>
                    <dd className="font-semibold tabular-nums text-slate-800">{plan.subscriber_count}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Grants</dt>
                    <dd className="font-semibold tabular-nums text-slate-800">
                      {grantedCount(plan)} of {features.length}
                    </dd>
                  </div>
                </dl>
              </div>

              {canManage && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(plan)}
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTarget(plan);
                      setDeleteError('');
                    }}
                    className="rounded-lg border border-rose-200 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-rose-600 transition hover:border-rose-400"
                  >
                    Delete
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <PlanEditorModal
        open={creating || editing !== null}
        plan={editing}
        features={features}
        enforcementModes={enforcementModes}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSaved={(plan, wasCreate) => {
          upsertPlan(plan);
          setCreating(false);
          setEditing(null);
          setNotice(wasCreate ? `Plan "${plan.name}" created.` : `Plan "${plan.name}" saved.`);
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete "${deleteTarget.name}"?` : ''}
        message="Merchants on this plan would lose its entitlements, so the API refuses while anyone is still subscribed. Deactivate the plan instead to hide it from new subscribers while keeping existing ones working."
        error={deleteError || undefined}
        confirmLabel="Delete plan"
        variant="danger"
        isBusy={busy}
        onConfirm={() => void runDelete()}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError('');
        }}
      />
    </div>
  );
};

export default AdminPlansView;
