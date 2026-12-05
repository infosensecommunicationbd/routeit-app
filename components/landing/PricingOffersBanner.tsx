import React from 'react';
import type { PublicOffer } from '../../services/marketingContent';
import { formatCampaignDate } from '../../utils/date';

interface PricingOffersBannerProps {
  offers: PublicOffer[];
}

/**
 * The offer that is running, shown to people who have not signed up yet.
 *
 * This is where an opening offer earns its keep. Showing it only on the billing
 * tab — after signup — is backwards: the person it is meant to convince has not
 * signed up, and a merchant who discovers three free months *after* paying full
 * price has been treated badly by a system that knew.
 *
 * It says "applied automatically" on purpose. The commonest way a promotion
 * fails is a visitor hunting for a code box that does not exist, concluding the
 * offer is not really available, and leaving.
 */
export const PricingOffersBanner: React.FC<PricingOffersBannerProps> = ({ offers }) => {
  if (offers.length === 0) return null;

  // One banner, not a stack of cards — a pricing page that opens with a list
  // of promotions reads as a sale rather than a product. Free days and a
  // discount do apply together, though, so every running offer is named in
  // it: hiding one would undersell what the visitor actually gets.
  const single = offers.length === 1;
  // With several, each description already states its own window, and one
  // shared "until" date would be wrong for all but one of them.
  const endsAt = single ? formatCampaignDate(offers[0].ends_at) : null;

  return (
    <div className="mx-auto mb-8 max-w-3xl rounded-[20px] border border-green-100 bg-green-50 px-6 py-4 text-center">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-[#00C966]">
        {single ? offers[0].name : 'Launch offers'}
      </p>
      <p className="mt-1 text-lg font-bold tracking-tight text-slate-900">
        {offers.map((offer) => offer.label).join(' + ')}
      </p>
      {offers.map((offer) =>
        offer.description ? (
          <p key={offer.name} className="mt-1 text-sm font-medium leading-relaxed text-slate-600">
            {offer.description}
          </p>
        ) : null,
      )}
      <p className="mt-2 text-xs font-semibold text-slate-500">
        Applied automatically when you sign up{endsAt ? ` — until ${endsAt}` : ''}. No code needed.
      </p>
    </div>
  );
};

export default PricingOffersBanner;
