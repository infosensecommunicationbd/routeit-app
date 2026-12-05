import React from 'react';
import EmptyState from '../../../components/common/EmptyState';
import InlineLoader from '../../../components/common/InlineLoader';
import ModalShell from '../../../components/common/ModalShell';
import { formatCentsAsCurrency } from '../../../utils/money';
import type { Campaign, CampaignRedemption } from '../../../services/platformCampaigns';
import { PLACE_STATUS_STYLES, placeStatusLabel, placesSummary, RELEASE_REASON_LABELS } from './constants';
import { useCampaignRedemptions } from './useCampaignRedemptions';
import { formatAdminDateTime } from '../formatters';

interface CampaignRedemptionsModalProps {
  /** Null when closed. */
  campaign: Campaign | null;
  onClose: () => void;
}

const formatDate = (iso: string | null): string => formatAdminDateTime(iso, '—');

/** The date that explains where the place is now. */
const statusDate = (row: CampaignRedemption): string => {
  switch (row.status) {
    case 'held':
      return `Until ${row.held_until ? new Date(row.held_until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}`;
    case 'pending':
      return `Since ${formatDate(row.redeemed_at)}`;
    case 'confirmed':
      return formatDate(row.confirmed_at ?? row.redeemed_at);
    case 'released':
      return formatDate(row.released_at);
  }
};

const granted = (row: CampaignRedemption, campaign: Campaign): string => {
  if (row.granted_days > 0) return `${row.granted_days} free day${row.granted_days === 1 ? '' : 's'}`;
  if (row.granted_discount_cents > 0) {
    const amount = formatCentsAsCurrency(row.granted_discount_cents, row.currency);
    return campaign.duration === 'once' ? `${amount} off the first invoice` : `${amount} off each invoice`;
  }

  return '—';
};

/**
 * Who has a campaign, and where each of them stands.
 *
 * The question an admin running a "first 20" offer actually has: who are the
 * twenty, which of them have paid, and did anyone give a place back. The
 * summary line answers the count; the rows answer the who.
 */
export const CampaignRedemptionsModal: React.FC<CampaignRedemptionsModalProps> = ({ campaign, onClose }) => {
  const { rows, loading, error } = useCampaignRedemptions(campaign);

  if (!campaign) return null;

  const { places } = campaign;

  return (
    <ModalShell
      open
      title={`${campaign.name}: merchants`}
      subtitle={`${placesSummary(campaign)} taken${places.left !== null ? ` · ${places.left.toLocaleString()} left` : ''}`}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-3">
        {(places.in_checkout > 0 || places.released > 0) && (
          <p className="text-[12px] font-medium text-slate-500">
            {places.in_checkout > 0 && `${places.in_checkout} on the checkout page now, each holding a place for up to an hour. `}
            {places.released > 0 &&
              `${places.released} left before paying and gave their place back${
                places.released_after_close > 0
                  ? ` — ${places.released_after_close} after the offer closed, so nobody could take those`
                  : ''
              }.`}
          </p>
        )}

        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] font-semibold text-rose-700">{error}</p>
        )}

        {loading ? (
          <InlineLoader message="Loading merchants…" />
        ) : rows.length === 0 && !error ? (
          <EmptyState message="Nobody has this offer yet" hint="Merchants appear here as soon as they open checkout with it." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {['Merchant', 'Plan', 'Place', 'Given'].map((heading) => (
                    <th key={heading} className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100 align-top">
                    <td className="px-3 py-2">
                      <span className="font-bold text-slate-900" data-no-sentence-case="true">{row.tenant_name ?? row.tenant_id}</span>
                      {row.subscription_status_label && (
                        <span className="block text-[11px] font-medium text-slate-400">
                          Subscription: {row.subscription_status_label.toLowerCase()}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-[12px] font-medium text-slate-600">{row.plan_name ?? '—'}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${PLACE_STATUS_STYLES[row.status]}`}>
                        {placeStatusLabel(row.status, campaign)}
                      </span>
                      <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                        {statusDate(row)}
                        {row.release_reason && ` · ${RELEASE_REASON_LABELS[row.release_reason] ?? row.release_reason}`}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[12px] font-medium text-slate-600">{granted(row, campaign)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export default CampaignRedemptionsModal;
