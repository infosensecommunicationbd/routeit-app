import React from 'react';
import type { LoyaltyPublicSettings } from '../../../../services/loyalty';
import { orderStatusLabel } from '../../../../services/orderStatus';
import { earnRateCopy } from '../../../../services/loyaltyRate';
import { pluralize } from '../../../../utils/pluralize';

/**
 * "How rewards work" — the customer-side mirror of the merchant's
 * Settings → Rewards tab. Every line here is the merchant's own saved
 * configuration (earn rate, earning statuses, exclusions, expiry windows), so a
 * customer reads the same program the merchant configured instead of a generic
 * description of it.
 */

/** "delivered", "delivered or picked up" — statuses as they read mid-sentence. */
const joinStatuses = (statuses: string[]): string => {
  const labels = statuses.map((s) => orderStatusLabel(s).toLowerCase());
  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(', ')} or ${labels[labels.length - 1]}`;
};

/** "tips", "tips and delivery fees", "tax, tips and delivery fees". */
const joinExclusions = (settings: LoyaltyPublicSettings): string => {
  const parts: string[] = [];
  if (settings.exclude_tax) parts.push('tax');
  if (settings.exclude_tip) parts.push('tips');
  if (settings.exclude_delivery_fee) parts.push('delivery fees');
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
};

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex gap-2.5">
    <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2548AB]/40" />
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-0.5 text-[12px] leading-relaxed text-gray-700">{children}</p>
    </div>
  </div>
);

interface Props {
  settings: LoyaltyPublicSettings;
  currency: string;
}

const RewardsProgramCard: React.FC<Props> = ({ settings, currency }) => {
  const rate = earnRateCopy(settings.points_per_dollar, settings.spend_increment, currency);
  const statuses = joinStatuses(settings.earning_statuses ?? []);
  const excluded = joinExclusions(settings);

  return (
    <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-5 py-4">
        <h2 className="text-[13px] font-semibold text-gray-900">How rewards work</h2>
        <p className="mt-0.5 text-[11px] text-gray-500">The rules this merchant set for earning and redeeming.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <Row label="Earning">{rate.sentence}</Row>

        {statuses && (
          <Row label="When rewards land">
            Rewards are added once your order is {statuses}.
          </Row>
        )}

        <Row label="What counts">
          {excluded
            ? `Your order total counts toward earning — ${excluded} do not.`
            : 'Your full order total counts toward earning.'}
        </Row>

        <Row label="Rewards expiry">
          {settings.points_expiry_days > 0
            ? `Rewards expire ${pluralize(settings.points_expiry_days, 'day')} after you earn them.`
            : 'Your rewards never expire.'}
        </Row>

        <Row label="Coupon expiry">
          A coupon you redeem stays usable for {pluralize(settings.coupon_expiry_days, 'day')}.
        </Row>
      </div>
    </div>
  );
};

export default RewardsProgramCard;
