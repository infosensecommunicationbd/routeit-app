import React, { useMemo, useState } from 'react';
import { usePublishedPricing } from './useMarketingContent';
import { formatCentsAsCurrency } from '../../utils/money';
import { Container, Section } from '../common/SharedUI';
import PricingIntervalToggle, { type PricingInterval } from './PricingIntervalToggle';
import PricingOffersBanner from './PricingOffersBanner';
import type { PublicFeatureDefinition, PublicPlan } from '../../services/marketingContent';

interface PricingOverviewSectionProps {
  onNavigate: (path: string) => void;
}

/**
 * Built-in tiers.
 *
 * These are the fallback, not the source of truth. Once an admin publishes
 * public plans in the console's plan catalogue, the section renders those
 * instead — which is what stops this file and the console disagreeing about
 * what Routeit costs.
 */
const fallbackPlans = [
  {
    name: 'Starter',
    description: 'For a single location getting deliveries off spreadsheets.',
    price: '$89',
    details: 'Per month · 14-day trial',
    features: ['Route optimization', 'API access', 'Outbound webhooks'],
    cta: 'Start free trial',
    ctaPath: '/signup',
  },
  {
    name: 'Growth',
    description: 'For multi-location operations that need their own brand on the delivery.',
    price: '$219',
    details: 'Per month · 14-day trial',
    features: ['Multi-location dispatch', 'White-label tracking and portal', 'Priority support'],
    cta: 'Start free trial',
    ctaPath: '/signup',
    highlighted: true,
  },
  {
    name: 'Enterprise',
    description: 'Volume pricing, branded apps, and a named person who knows the account.',
    price: 'Custom',
    details: 'Custom pricing',
    features: ['Branded customer and driver apps', 'Dedicated account manager', 'SLA guarantee'],
    cta: 'Contact sales',
    ctaPath: '/contact-sales',
  },
];

/**
 * One plan per family, at the chosen interval.
 *
 * A plan carries ONE interval, so "Growth monthly" and "Growth yearly" are
 * separate rows that would otherwise sit side by side on the pricing page as
 * though they were rival tiers. Grouping by `family_key` and picking the
 * selected interval turns six rows into three plans with a switch.
 *
 * A plan with no family is standalone and always shown — that is every plan
 * created before families existed, and a custom tier that only has one
 * interval. A family with no plan at the chosen interval falls back to
 * whatever it does have, so switching to Annual never blanks a column.
 */
function plansForInterval(plans: PublicPlan[], interval: PricingInterval): PublicPlan[] {
  const families = new Map<string, PublicPlan[]>();
  const standalone: PublicPlan[] = [];

  for (const plan of plans) {
    if (!plan.family_key) {
      standalone.push(plan);
      continue;
    }
    families.set(plan.family_key, [...(families.get(plan.family_key) ?? []), plan]);
  }

  const chosen = [...families.values()].map(
    (members) => members.find((p) => p.interval === interval) ?? members[0],
  );

  // Back into the catalogue's own order, so the switch does not reshuffle
  // the columns under the visitor.
  return [...standalone, ...chosen].sort(
    (a, b) => plans.indexOf(a) - plans.indexOf(b),
  );
}

/**
 * The best annual saving in the catalogue, as a percentage.
 *
 * Computed from the real plans rather than written as copy, so the number on
 * the switch cannot drift from what a merchant is actually charged. Null when
 * nothing is cheaper annually, which correctly hides the claim.
 */
function annualSavingPercent(plans: PublicPlan[]): number | null {
  let best = 0;

  const families = new Map<string, PublicPlan[]>();
  for (const plan of plans) {
    if (!plan.family_key) continue;
    families.set(plan.family_key, [...(families.get(plan.family_key) ?? []), plan]);
  }

  for (const members of families.values()) {
    const monthly = members.find((p) => p.interval === 'month');
    const yearly = members.find((p) => p.interval === 'year');
    if (!monthly || !yearly || monthly.price_cents <= 0) continue;

    const twelveMonths = monthly.price_cents * 12;
    if (yearly.price_cents >= twelveMonths) continue;

    best = Math.max(best, Math.round(((twelveMonths - yearly.price_cents) / twelveMonths) * 100));
  }

  return best > 0 ? best : null;
}

/**
 * What `plan` adds over `previous`, in the catalogue's own labels: features it
 * includes that the previous plan does not, and limits it raises. Empty when the
 * plan carries no per-feature data, so the caller falls back to its highlights.
 */
function featuresAddedOver(
  previous: PublicPlan,
  plan: PublicPlan,
  catalog: PublicFeatureDefinition[] | null,
): string[] {
  if (!catalog || !plan.features || !previous.features) return [];
  const added: string[] = [];
  for (const feature of catalog) {
    const now = plan.features[feature.key];
    if (!now?.enabled) continue;
    const before = previous.features[feature.key];
    const limitText = now.limit_value === null ? 'Unlimited' : `Up to ${now.limit_value.toLocaleString()}`;
    if (!before?.enabled) {
      added.push(feature.is_limit ? `${feature.label}: ${limitText}` : feature.label);
    } else if (
      feature.is_limit &&
      before.limit_value !== null &&
      (now.limit_value === null || now.limit_value > before.limit_value)
    ) {
      added.push(`${feature.label}: ${limitText}`);
    }
  }
  return added;
}

const PricingOverviewSection: React.FC<PricingOverviewSectionProps> = ({ onNavigate }) => {
  const { plans: publishedPlans, catalog, offers } = usePublishedPricing();
  const [interval, setInterval] = useState<PricingInterval>('month');

  // Only worth a switch when the catalogue actually sells both.
  const hasBothIntervals = useMemo(
    () =>
      (publishedPlans ?? []).some((p) => p.family_key && p.interval === 'month') &&
      (publishedPlans ?? []).some((p) => p.family_key && p.interval === 'year'),
    [publishedPlans],
  );

  const saving = useMemo(() => annualSavingPercent(publishedPlans ?? []), [publishedPlans]);

  const visiblePlans = useMemo(
    () => (publishedPlans ? plansForInterval(publishedPlans, interval) : null),
    [publishedPlans, interval],
  );

  // Map catalogue plans onto the shape this section already renders, so the
  // markup below is untouched by where the data came from.
  const plans = visiblePlans
    ? visiblePlans.map((plan, index) => ({
        name: plan.name,
        description: plan.description ?? '',
        price:
          plan.interval === 'none'
            ? 'Custom'
            : plan.price_cents === 0
              ? 'Free'
              : formatCentsAsCurrency(plan.price_cents, plan.currency),
        details:
          plan.interval === 'none'
            ? 'Custom pricing'
            : plan.price_cents === 0
              ? 'No credit card required'
              : `Per ${plan.interval === 'year' ? 'year' : 'month'}${plan.trial_days > 0 ? ` · ${plan.trial_days}-day trial` : ''}`,
        ...(() => {
          // After the first plan, lead with what this one adds over the previous,
          // so each card lists different lines.
          const previous = index > 0 ? visiblePlans[index - 1] : null;
          const added = previous ? featuresAddedOver(previous, plan, catalog).slice(0, 6) : [];
          return added.length > 0
            ? { features: added, lead: previous!.name }
            : { features: plan.highlights.slice(0, 4), lead: null as string | null };
        })(),
        // Priced plans start from signup — every new merchant lands on the
        // default plan and can ask to move from the dashboard. Only a
        // contract-priced plan needs a conversation first.
        cta: plan.interval === 'none' ? 'Contact sales' : plan.trial_days > 0 ? 'Start free trial' : 'Get started',
        ctaPath: plan.interval === 'none' ? '/contact-sales' : '/signup',
        // Middle tier gets the emphasis, matching how the built-in list read.
        highlighted: visiblePlans.length > 2 && index === 1,
      }))
    : fallbackPlans.map((plan, index) => ({
        ...plan,
        lead: index > 0 ? fallbackPlans[index - 1].name : (null as string | null),
      }));

  return (
    <Section className="bg-slate-50">
      <Container>
        {/* The running offer, before the prices — it changes what the
            prices mean. */}
        <PricingOffersBanner offers={offers} />

        {hasBothIntervals && (
          <div className="mb-8 flex justify-center">
            <PricingIntervalToggle value={interval} onChange={setInterval} savingPercent={saving} />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-[24px] p-8 border transition-all ${
                plan.highlighted
                  ? 'bg-white border-[#00B7D1]/30 shadow-[0_35px_70px_-40px_rgba(0,183,209,0.55)]'
                  : 'bg-white border-slate-100 shadow-sm'
              }`}
            >
              <p className="text-sm font-black text-[#2548AB] uppercase tracking-[0.15em]">{plan.name}</p>
              <p className="text-slate-500 text-sm mt-3 font-medium leading-relaxed">{plan.description}</p>
              <p className="mt-6 text-4xl font-black text-slate-900 tracking-tight">{plan.price}</p>
              <p className="text-xs text-slate-400 mt-1 font-semibold uppercase tracking-[0.12em]">{plan.details}</p>

              {plan.lead && <p className="mt-8 text-xs font-black uppercase tracking-[0.12em] text-slate-500">Everything in <span data-no-sentence-case="true">{plan.lead}</span>, plus:</p>}
              <ul className={`${plan.lead ? 'mt-4' : 'mt-8'} space-y-3`}>
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-3 text-slate-700 font-semibold text-sm">
                    <span className="w-5 h-5 rounded-full bg-green-50 text-[#00C966] border border-green-100 flex items-center justify-center">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>

              <button
                onClick={() => onNavigate(plan.ctaPath)}
                className={`btn-ui btn-ui-md mt-8 w-full rounded-[15px] font-bold transition-all ${
                  plan.highlighted
                    ? 'bg-brand-gradient text-white shadow-lg'
                    : 'bg-white border border-slate-200 text-slate-800 hover:border-[#00B7D1] hover:text-[#00B7D1]'
                }`}
              >
                {plan.cta}
              </button>
            </div>
          ))}
        </div>
      </Container>
    </Section>
  );
};

export default PricingOverviewSection;
