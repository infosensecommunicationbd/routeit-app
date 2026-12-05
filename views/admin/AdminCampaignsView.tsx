import React, { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import { CampaignEditorModal } from './campaigns/CampaignEditorModal';
import { CampaignRedemptionsModal } from './campaigns/CampaignRedemptionsModal';
import { CampaignsTable } from './campaigns/CampaignsTable';
import { StripeHealthPanel } from './campaigns/StripeHealthPanel';
import { useCampaigns } from './campaigns/useCampaigns';
import { adminCan } from '../../services/platformAdmin';
import { fetchSubscriptions, type PlanSummary } from '../../services/platformBilling';
import type { Campaign } from '../../services/platformCampaigns';

/**
 * Platform console → Campaigns.
 *
 * Where the platform runs an opening offer, a launch month, or a win-back —
 * set once, applied to every checkout, with nobody touching a plan, a merchant
 * or the Stripe dashboard.
 *
 * The Stripe health panel shares this page deliberately. Both answer the same
 * underlying question — "can merchants actually buy right now" — and an admin
 * who has just created a campaign is exactly the person who needs to see that
 * two plans never reached Stripe.
 *
 * Assembly only: loading and writes live in useCampaigns, and each panel owns
 * its own rendering.
 */
const AdminCampaignsView: React.FC = () => {
  const {
    campaigns,
    types,
    durations,
    countsOnOptions,
    audiences,
    health,
    loading,
    error,
    busy,
    notice,
    save,
    end,
    resyncPlans,
    migrateSubscribers,
  } = useCampaigns();

  const [editing, setEditing] = useState<Campaign | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [endTarget, setEndTarget] = useState<Campaign | null>(null);
  const [merchantsOf, setMerchantsOf] = useState<Campaign | null>(null);
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  // The plan whose grandfathered subscribers are about to be moved, held
  // while the admin types its key to confirm.
  const [migrateTarget, setMigrateTarget] = useState<number | null>(null);
  const [migrateConfirm, setMigrateConfirm] = useState('');

  const canManage = adminCan('platform.billing.manage');

  // The plan list is only used to scope a campaign to particular plans. Its
  // failure is not worth blocking the page for — the editor simply offers no
  // plan filter, which is the same as "every plan".
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await fetchSubscriptions();
        if (!cancelled) setPlans(data.plans);
      } catch {
        if (!cancelled) setPlans([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openEditor = useCallback((campaign: Campaign | null) => {
    setEditing(campaign);
    setEditorOpen(true);
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <InlineLoader message="Loading campaigns…" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Billing"
        title="Campaigns"
        description="Time-boxed offers: extra free days, a percentage off, or a fixed amount. Discounts are pushed to Stripe for you; free days are applied at checkout."
        actions={
          canManage && (
            <button
              type="button"
              onClick={() => openEditor(null)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              New campaign
            </button>
          )
        }
      />

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-semibold text-rose-700">
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className={`rounded-xl border px-4 py-3 text-[13px] font-semibold ${
            notice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {notice.text}
        </p>
      )}

      <StripeHealthPanel
        health={health}
        canManage={canManage}
        busy={busy}
        onResyncPlans={() => void resyncPlans()}
        onMigrateSubscribers={(planId) => {
          setMigrateConfirm('');
          setMigrateTarget(planId);
        }}
      />

      <CampaignsTable
        campaigns={campaigns}
        canManage={canManage}
        busy={busy}
        onEdit={openEditor}
        onEnd={setEndTarget}
        onViewMerchants={setMerchantsOf}
      />

      <CampaignRedemptionsModal campaign={merchantsOf} onClose={() => setMerchantsOf(null)} />

      <CampaignEditorModal
        open={editorOpen}
        campaign={editing}
        plans={plans}
        types={types}
        durations={durations}
        audiences={audiences}
        countsOnOptions={countsOnOptions}
        busy={busy}
        onClose={() => setEditorOpen(false)}
        onSave={(input) => {
          void save(input, editing).then((ok) => {
            if (ok) setEditorOpen(false);
          });
        }}
      />

      <ConfirmDialog
        open={endTarget !== null}
        title={endTarget ? `End "${endTarget.name}"?` : 'End campaign'}
        variant="danger"
        confirmLabel="End campaign"
        cancelLabel="Keep running"
        isBusy={busy}
        onCancel={() => setEndTarget(null)}
        onConfirm={() => {
          const target = endTarget;
          setEndTarget(null);
          if (target) void end(target);
        }}
        message={
          <p className="text-[13px]">
            New merchants stop getting this offer straight away. Everyone already on it keeps what they were
            given — we promised it, so we do not take it back.
          </p>
        }
      />

      {/*
        Bulk repricing, gated behind typing the plan key.

        Not ceremony: this changes what live merchants are charged, and the
        server refuses without the key for the same reason. A plain "are you
        sure" is too easy to click past for something with a refund attached.
      */}
      <ConfirmDialog
        open={migrateTarget !== null}
        title="Move everyone onto the current price?"
        variant="danger"
        confirmLabel="Move subscribers"
        cancelLabel="Leave them"
        isBusy={busy}
        onCancel={() => setMigrateTarget(null)}
        onConfirm={() => {
          const planId = migrateTarget;
          const confirm = migrateConfirm.trim();
          setMigrateTarget(null);
          if (planId !== null) void migrateSubscribers(planId, confirm);
        }}
        message={
          <div className="space-y-2 text-[13px]">
            <p>
              Every merchant still on the old price moves to the current one, prorated from today.
              Most of them are paying less than the plan now lists, so for most of them this is a
              price rise.
            </p>
            <p className="font-semibold">
              Tell them before you do this. In several jurisdictions you are required to.
            </p>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Type the plan key to confirm
              </span>
              <input
                value={migrateConfirm}
                onChange={(e) => setMigrateConfirm(e.target.value)}
                placeholder="growth"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </label>
          </div>
        }
      />
    </div>
  );
};

export default AdminCampaignsView;
