import React from 'react';
import EmptyState from '../../../components/common/EmptyState';
import {
  campaignPhase,
  CAMPAIGN_STATUS_STYLES,
  type Campaign,
} from '../../../services/platformCampaigns';
import { formatCampaignDate } from '../../../utils/date';
import { placesSummary } from './constants';

interface CampaignsTableProps {
  campaigns: Campaign[];
  canManage: boolean;
  busy: boolean;
  onEdit: (campaign: Campaign) => void;
  onEnd: (campaign: Campaign) => void;
  onViewMerchants: (campaign: Campaign) => void;
}

const AUDIENCE_LABELS: Record<Campaign['audience'], string | null> = {
  everyone: null,
  new: 'New merchants only',
  returning: 'Returning merchants only',
};

const formatDate = (iso: string | null): string => formatCampaignDate(iso) ?? '—';

const PHASE_LABELS: Record<ReturnType<typeof campaignPhase>, string> = {
  running: 'Running',
  scheduled: 'Scheduled',
  ended: 'Ended',
  paused: 'Paused',
};

/**
 * Every campaign the platform has run, with the live ones on top.
 *
 * The four columns that matter to somebody deciding whether an offer is
 * working: what it gives, how people get it, how long it runs, and how many
 * have taken it.
 *
 * ## Take-up is shown against the cap, not alone
 *
 * "412" tells an admin nothing. "412 of 500" tells them the opening offer is
 * about to run out, which is a decision they need to make this week.
 *
 * ## Stripe failures surface per row
 *
 * A discount campaign whose Stripe coupon failed to create still looks live
 * everywhere else and will silently fail at checkout. It is called out on the
 * row rather than only in the health panel, because the admin looking at the
 * campaign is the one who can fix it.
 */
export const CampaignsTable: React.FC<CampaignsTableProps> = ({
  campaigns,
  canManage,
  busy,
  onEdit,
  onEnd,
  onViewMerchants,
}) => {
  if (campaigns.length === 0) {
    return (
      <EmptyState
        message="No campaigns yet"
        hint="Run an opening offer, a launch month, or a win-back. Extra free days are applied at checkout; percentage and fixed discounts are pushed to Stripe for you."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[820px] border-collapse text-sm">
        <thead className="bg-slate-50">
          <tr>
            {['Campaign', 'Offer', 'How merchants get it', 'Runs', 'Taken up', ''].map((heading) => (
              <th
                key={heading}
                className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {campaigns.map((campaign) => {
            const phase = campaignPhase(campaign);
            const audience = AUDIENCE_LABELS[campaign.audience];

            return (
              <tr key={campaign.id} className="border-t border-slate-100 align-top">
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900" data-no-sentence-case="true">{campaign.name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${CAMPAIGN_STATUS_STYLES[phase]}`}>
                      {PHASE_LABELS[phase]}
                    </span>
                  </div>
                  {campaign.description && (
                    <p className="mt-0.5 max-w-sm text-[12px] font-medium text-slate-500" data-no-sentence-case="true">{campaign.description}</p>
                  )}
                  {campaign.stripe_sync_error && (
                    <p className="mt-1 max-w-sm text-[12px] font-semibold text-rose-600">
                      Stripe rejected this discount: {campaign.stripe_sync_error}
                    </p>
                  )}
                </td>

                <td className="px-4 py-3 font-semibold text-slate-800">{campaign.label}</td>

                <td className="px-4 py-3 text-[12px] font-medium text-slate-600">
                  {campaign.auto_apply ? (
                    <span className="font-bold text-emerald-700">Applied automatically</span>
                  ) : campaign.code ? (
                    <>
                      They type <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold">{campaign.code}</span>
                    </>
                  ) : (
                    'Granted by an admin'
                  )}
                  {campaign.plan_ids.length > 0 && (
                    <span className="mt-0.5 block text-slate-400">
                      {`${campaign.plan_ids.length} plan${campaign.plan_ids.length === 1 ? '' : 's'} only`}
                    </span>
                  )}
                  {audience && <span className="mt-0.5 block text-slate-400">{audience}</span>}
                </td>

                <td className="px-4 py-3 text-[12px] font-medium text-slate-600">
                  {formatDate(campaign.starts_at)} – {campaign.ends_at ? formatDate(campaign.ends_at) : 'open ended'}
                </td>

                <td className="px-4 py-3">
                  <span className="font-semibold text-slate-800">{placesSummary(campaign)}</span>
                  {campaign.max_redemptions !== null && (
                    <span className="mt-0.5 block text-[11px] font-medium text-slate-400">
                      {campaign.counts_on === 'first_payment' ? 'Counted when they pay' : 'Counted at signup'}
                      {campaign.places.in_checkout > 0 && ` · ${campaign.places.in_checkout} in checkout`}
                    </span>
                  )}
                </td>

                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onViewMerchants(campaign)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      Merchants
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onEdit(campaign)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                          Edit
                        </button>
                        {phase !== 'ended' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onEnd(campaign)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-bold text-slate-500 transition hover:border-rose-200 hover:text-rose-600 disabled:opacity-50"
                          >
                            End
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default CampaignsTable;
