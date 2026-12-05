import type { Campaign, CampaignPlaceStatus } from '../../../services/platformCampaigns';

/**
 * How a merchant's place in a campaign reads in the console.
 *
 * `confirmed` depends on the campaign's rule: on one that counts at first
 * payment it means "has paid"; on one that counts at signup it only means
 * "subscribed", and saying "paying" there would claim money nobody received.
 */
export const placeStatusLabel = (status: CampaignPlaceStatus, campaign: Campaign | null): string => {
  switch (status) {
    case 'held':
      return 'In checkout';
    case 'pending':
      return 'Reserved, not paid yet';
    case 'confirmed':
      return campaign?.counts_on === 'first_payment' ? 'Paying' : 'Signed up';
    case 'released':
      return 'Released';
  }
};

export const PLACE_STATUS_STYLES: Record<CampaignPlaceStatus, string> = {
  held: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  pending: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  confirmed: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  released: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

export const RELEASE_REASON_LABELS: Record<string, string> = {
  left_before_paying: 'Left before paying',
};

/**
 * Take-up in one line, against the limit.
 *
 * "412" tells an admin nothing; "412 of 500" tells them the offer is about to
 * run out. On a pay-to-count campaign the reserved places are split out,
 * because they are the ones that may still come back.
 */
export const placesSummary = (campaign: Campaign): string => {
  const { confirmed, pending } = campaign.places;
  const taken = confirmed + pending;
  const cap = campaign.max_redemptions === null ? '' : ` of ${campaign.max_redemptions.toLocaleString()}`;

  if (campaign.counts_on === 'first_payment' && pending > 0) {
    return `${confirmed.toLocaleString()} paying + ${pending.toLocaleString()} reserved${cap}`;
  }

  return `${taken.toLocaleString()}${cap}`;
};
