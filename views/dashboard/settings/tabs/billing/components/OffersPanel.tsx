import React from 'react';
import type { MerchantOffer } from '../../../../../../services/merchantSubscription';
import { formatCampaignDate } from '../../../../../../utils/date';

interface OffersPanelProps {
  offers: MerchantOffer[];
}

/**
 * Offers this merchant can take right now.
 *
 * Shown before they choose a plan, not discovered on the Stripe checkout page.
 * An opening offer nobody knows about converts nobody, and a merchant who only
 * finds out about three free months after paying full price has been treated
 * badly by a system that knew.
 *
 * Auto-applied offers say so explicitly. A merchant hunting for a promo code
 * box that does not exist, for a discount that was already going to be applied,
 * is a support ticket the copy can prevent.
 */
export const OffersPanel: React.FC<OffersPanelProps> = ({ offers }) => {
  if (offers.length === 0) return null;

  return (
    <section
      aria-label="Current offers"
      className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20"
    >
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
        Available to you
      </h3>

      <ul className="mt-2 space-y-2">
        {offers.map((offer) => (
          <li key={offer.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-[13px] font-bold text-emerald-900 dark:text-emerald-100">{offer.label}</span>
            <span className="text-[12px] text-emerald-800 dark:text-emerald-200">
              {offer.description || offer.name}
            </span>
            {offer.auto_apply ? (
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                Applied automatically
              </span>
            ) : (
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-slate-900 dark:text-emerald-300 dark:ring-emerald-900/60">
                Enter your code at checkout
              </span>
            )}
            {offer.ends_at && (
              <span className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                until {formatCampaignDate(offer.ends_at)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default OffersPanel;
