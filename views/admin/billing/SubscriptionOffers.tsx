import React from 'react';
import { formatCentsAsCurrency } from '../../../utils/money';
import type { Subscription } from '../../../services/platformBilling';
import { PLACE_STATUS_STYLES } from '../campaigns/constants';

interface SubscriptionOffersProps {
  offers: NonNullable<Subscription['offers']>;
  currency: string;
}

const STATUS_LABELS: Record<NonNullable<Subscription['offers']>[number]['status'], string> = {
  pending: 'Reserved, not paid yet',
  confirmed: 'Applied',
  released: 'Released',
};

/**
 * The campaigns a merchant has had, inside their subscription panel.
 *
 * The plan alone does not say what someone pays — a merchant on Growth with
 * the founding offer pays half of it for life — so the offer sits next to the
 * plan it changes rather than only on the Campaigns page.
 */
export const SubscriptionOffers: React.FC<SubscriptionOffersProps> = ({ offers, currency }) => (
  <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Offers</p>
    <ul className="space-y-1.5">
      {offers.map((offer) => (
        <li key={offer.name} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[12px]">
          <span className="font-bold text-slate-800" data-no-sentence-case="true">{offer.name}</span>
          <span className="text-slate-600">
            {offer.granted_days > 0
              ? `${offer.granted_days} free day${offer.granted_days === 1 ? '' : 's'}`
              : offer.granted_discount_cents > 0
                ? `${offer.label} (${formatCentsAsCurrency(offer.granted_discount_cents, currency)} per invoice)`
                : offer.label}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${PLACE_STATUS_STYLES[offer.status]}`}>
            {STATUS_LABELS[offer.status]}
          </span>
        </li>
      ))}
    </ul>
  </div>
);

export default SubscriptionOffers;
