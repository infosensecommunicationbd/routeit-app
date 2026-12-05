import React, { useMemo, useState } from 'react';
import { Container, Section } from '../common/SharedUI';
import { formatCentsAsCurrency } from '../../utils/money';
import type { PublicFeatureDefinition, PublicPlan } from '../../services/marketingContent';
import { usePublishedPricing } from './useMarketingContent';
import { useIntegrationVisibility } from '../../utils/useIntegrationVisibility';

type TierValue = true | false | string;

interface FeatureRow {
  name: string;
  description: string;
  useCases?: string[];
  /** One entry per tier, in tier order. */
  values: TierValue[];
}

interface FeatureGroup {
  id: string;
  title: string;
  rows: FeatureRow[];
}

interface UseCaseFilter {
  id: string;
  label: string;
}

interface TierHeader {
  name: string;
  price: string;
  unit: string;
  description: string;
  ctaLabel: string;
  ctaPath: string;
  highlighted?: boolean;
}

interface PricingComparisonTableProps {
  onNavigate: (path: string) => void;
}

/*
 * The built-in sheet. Rendered only until the console publishes a plan
 * catalog; once it has, both this table and the pricing cards read the same
 * data, which is what stops the two pages disagreeing about what a plan
 * includes.
 *
 * It mirrors the Compare Plans sheet the plan catalog is seeded from
 * (Starter $89 / 500 orders, Growth $219 / 2,000 orders, Enterprise custom),
 * so a visitor who reaches this fallback sees the same plans, prices and
 * limits the catalog would have shown — not an older sheet.
 */
const fallbackTiers: TierHeader[] = [
  {
    name: 'Starter',
    price: '$89',
    unit: 'Per month · 14-day trial',
    description: 'For a single location getting deliveries off spreadsheets.',
    ctaLabel: 'Start free trial',
    ctaPath: '/signup',
  },
  {
    name: 'Growth',
    price: '$219',
    unit: 'Per month · 14-day trial',
    description: 'For multi-location operations that need their own brand on the delivery.',
    ctaLabel: 'Start free trial',
    ctaPath: '/signup',
    highlighted: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    unit: 'Custom pricing',
    description: 'Volume pricing, branded apps, and a named person who knows the account.',
    ctaLabel: 'Contact sales',
    ctaPath: '/contact-sales',
  },
];

const useCaseFilters: UseCaseFilter[] = [
  { id: 'all', label: 'All features' },
  { id: 'ecommerce-retail', label: 'Ecommerce & retail' },
  { id: 'qcommerce-groceries', label: 'Qcommerce & groceries' },
  { id: 'courier', label: 'Courier' },
  { id: 'food-beverage', label: 'Food & beverage' },
  { id: 'healthcare-life-science', label: 'Healthcare' },
  { id: 'route-optimization', label: 'Route optimization' },
];

const fallbackFeatureGroups: FeatureGroup[] = [
  {
    id: 'limits',
    title: 'Limits',
    rows: [
      {
        name: 'Orders per month',
        description: 'Orders the merchant may create in a billing month.',
        values: ['Up to 500', 'Up to 2,000', 'Unlimited'],
      },
      {
        name: 'Drivers',
        description: 'Driver accounts the merchant may have active at once.',
        values: ['Unlimited', 'Unlimited', 'Unlimited'],
      },
      {
        name: 'Locations',
        description: 'Branches or warehouses the merchant may operate.',
        values: ['1 location', 'Unlimited', 'Unlimited'],
      },
      {
        name: 'Team seats',
        description: 'Dashboard staff accounts.',
        values: ['Unlimited', 'Unlimited', 'Unlimited'],
      },
      {
        name: 'Products',
        description: 'Catalog products the merchant may hold.',
        values: ['Unlimited', 'Unlimited', 'Unlimited'],
      },
    ],
  },
  {
    id: 'core-operations',
    title: 'Core operations',
    rows: [
      {
        name: 'Customer API',
        description: 'Programmatic order access over the public REST API.',
        values: [true, true, true],
      },
      {
        name: 'Driver app',
        description: 'The mobile app drivers accept, pick up, and deliver from.',
        values: [true, true, true],
      },
      {
        name: 'Dispatcher panel',
        description: 'The live board dispatchers assign and watch deliveries from.',
        values: [true, true, true],
      },
      {
        name: 'Admin dashboard',
        description: 'The merchant back office for orders, people, and settings.',
        values: [true, true, true],
      },
      {
        name: 'Tracking link',
        description: 'A live tracking link for every delivery, no sign-in required.',
        values: [true, true, true],
      },
    ],
  },
  {
    id: 'delivery-routing',
    title: 'Delivery and routing',
    rows: [
      {
        name: 'Manual route planning',
        description: 'Dispatchers sequence stops by hand on the map.',
        values: [true, true, true],
      },
      {
        name: 'Multi-drop route optimization',
        description: 'Sequence the stops on a multi-drop route.',
        useCases: ['route-optimization', 'courier', 'qcommerce-groceries'],
        values: [true, true, true],
      },
      {
        name: 'Automated route planning',
        description: 'Plan and sequence routes without a dispatcher.',
        useCases: ['route-optimization', 'courier'],
        values: [false, true, true],
      },
      {
        name: 'Proof of delivery',
        description: 'Photo, signature, and code capture at drop-off.',
        values: [true, true, true],
      },
      {
        name: 'Cash on delivery',
        description: 'Collect cash at the door and reconcile it per driver.',
        values: [true, true, true],
      },
      {
        name: 'Barcode scanning',
        description: 'Scan parcels at pickup and drop-off.',
        values: [true, true, true],
      },
      {
        // There is no standalone scanner app — scanning lives in the
        // merchant dashboard's Scanner page, and nothing in the code
        // gates it by plan. The old row promised an app that doesn't
        // exist and tiers that aren't enforced.
        name: 'Parcel scanner',
        description: 'Verify an order against its parcels by scanning them in your dashboard.',
        values: [true, true, true],
      },
      {
        name: 'Shipment label',
        description: 'Printable labels for parcels and shipments.',
        values: [true, true, true],
      },
      {
        name: 'Chain of custody',
        description: 'A signed record of every handover a parcel passes through.',
        values: [true, true, true],
      },
      {
        name: 'Auto dispatching',
        description: 'Assign deliveries to drivers automatically by your rules.',
        useCases: ['qcommerce-groceries', 'courier', 'food-beverage'],
        values: [true, true, true],
      },
      {
        name: 'Manual dispatching',
        description: 'Assign deliveries to a chosen driver by hand.',
        values: [true, true, true],
      },
      {
        name: 'Zoning',
        description: 'Delivery zones drawn on a map, with fees and drivers per zone.',
        values: [true, true, true],
      },
      {
        name: 'Multi-warehouse',
        description: 'Run stock and dispatch from more than one location.',
        values: [false, true, true],
      },
    ],
  },
  {
    id: 'commerce-communication',
    title: 'Commerce and communication',
    rows: [
      {
        name: 'Advanced order pricing',
        description: 'Delivery fees and pricing rules beyond a flat rate.',
        values: [true, true, true],
      },
      {
        name: 'Real-time chat',
        description: 'Chat between dispatch, drivers, and customers in the order.',
        values: [true, true, true],
      },
      {
        name: 'Notifications',
        description: 'Automated updates at dispatch, pickup, and delivery.',
        values: [true, true, true],
      },
      {
        name: 'Webhooks',
        description: 'Signed HTTP callbacks to the merchant’s own systems on order events.',
        values: [true, true, true],
      },
      {
        name: 'Survey & feedback',
        description: 'Collect a rating and feedback after each delivery.',
        values: [true, true, true],
      },
      {
        name: 'Accounting',
        description: 'Earnings, payouts, and billing records in one place.',
        values: [true, true, true],
      },
    ],
  },
  {
    id: 'management',
    title: 'Management',
    rows: [
      { name: 'Order management', description: 'Create, edit, and follow every order.', values: [true, true, true] },
      { name: 'Failure management', description: 'Handle failed and returned deliveries as their own flow.', values: [true, true, true] },
      { name: 'Driver management', description: 'Onboard, verify, and manage drivers.', values: [true, true, true] },
      { name: 'Teams', description: 'Group staff and drivers into teams.', values: [true, true, true] },
      { name: 'User management', description: 'Dashboard users and their roles.', values: [true, true, true] },
      { name: 'Customer management', description: 'Customer accounts, addresses, and history.', values: [true, true, true] },
      { name: 'Service management', description: 'The delivery services and rates on offer.', values: [true, true, true] },
      { name: 'Delivery methods', description: 'The ways a delivery can be fulfilled.', values: [true, true, true] },
      { name: 'Vehicle management', description: 'Driver vehicles and their documents.', values: [true, true, true] },
      { name: 'Address book', description: 'Saved addresses for repeat senders and recipients.', values: [true, true, true] },
      { name: 'Tags', description: 'Label orders, customers, and drivers for filtering.', values: [true, true, true] },
    ],
  },
  {
    id: 'whitelabel-branding',
    title: 'White-label and branding',
    rows: [
      {
        name: 'White-label branding',
        description: 'Replace Routeit branding across the merchant’s surfaces.',
        values: [false, true, true],
      },
      {
        name: 'White-label tracking page',
        description: 'The recipient’s tracking page carries the merchant’s brand.',
        values: [false, true, true],
      },
      {
        name: 'White-label customer portal',
        description: 'The customer portal carries the merchant’s brand.',
        values: [false, true, true],
      },
      {
        name: 'White-label customer app',
        description: 'A customer app published under the merchant’s brand.',
        values: [false, true, true],
      },
      {
        name: 'White-label driver app',
        description: 'A driver app published under the merchant’s brand.',
        values: [false, true, true],
      },
      {
        name: 'White-label B2B invoicing',
        description: 'Invoices carry the merchant’s brand rather than Routeit’s.',
        values: [false, true, true],
      },
      {
        name: 'Custom domain',
        description: 'Serve the portal from the merchant’s own hostname.',
        values: [false, true, true],
      },
      {
        name: 'Driver sign-up in the driver app',
        description: 'Drivers can apply from inside the app, without a browser.',
        values: [false, true, true],
      },
      {
        name: 'Removing Routeit branding',
        description: 'No Routeit mark anywhere the merchant’s customers look.',
        values: [false, true, true],
      },
      {
        name: 'Multiple branded apps',
        description: 'More than one branded app from a single account.',
        values: [false, false, true],
      },
      {
        name: 'App store publishing service',
        description: 'We publish the branded apps to the App Store and Play.',
        values: [false, true, true],
      },
    ],
  },
  {
    id: 'service-support',
    title: 'Service and support',
    rows: [
      {
        name: 'Email support',
        description: 'Support over email on every plan.',
        values: [true, true, true],
      },
      {
        name: 'Priority chat support',
        description: 'Faster first-response target, with chat as well as email.',
        values: [false, true, true],
      },
      {
        name: 'Dedicated account manager',
        description: 'A named person who knows the account.',
        values: [false, false, true],
      },
      {
        name: 'Response time SLA',
        description: 'A contractual response time rather than a target.',
        values: [false, false, true],
      },
      {
        name: 'Custom integrations',
        description: 'We build the integration into their existing systems.',
        values: [false, false, true],
      },
      {
        name: 'Dedicated onboarding & migration',
        description: 'Guided setup and data migration from the previous tool.',
        values: [false, false, true],
      },
    ],
  },
  {
    id: 'platform',
    title: 'Platform',
    rows: [
      {
        name: 'Bulk order import',
        description: 'Create orders in bulk from a spreadsheet.',
        useCases: ['ecommerce-retail', 'courier'],
        values: [false, true, true],
      },
      {
        name: 'Advanced analytics',
        description: 'SLA breakdowns, driver scorecards, and dispatch metrics.',
        values: [false, true, true],
      },
      {
        name: 'MCP server access',
        description: 'Connect AI assistants through the MCP server.',
        values: [false, false, true],
      },
    ],
  },
];

const CheckIcon: React.FC = () => (
  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-green-50 text-[#00C966] border border-green-100" aria-label="Included">
    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
    </svg>
  </span>
);

const DashIcon: React.FC = () => (
  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-400 border border-slate-200" aria-label="Not included">
    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 12h12" />
    </svg>
  </span>
);

const renderValue = (value: TierValue) => {
  if (value === true) return <CheckIcon />;
  if (value === false) return <DashIcon />;
  return <span className="text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-[10px]">{value}</span>;
};

/**
 * Tiers and rows from the published catalog. Null when the catalog cannot
 * drive the table (no plans, or no feature definitions), so the caller can
 * keep the built-in sheet.
 */
const buildFromCatalog = (
  plans: PublicPlan[] | null,
  catalog: PublicFeatureDefinition[] | null,
): { tiers: TierHeader[]; groups: FeatureGroup[] } | null => {
  if (!plans || plans.length === 0 || !catalog || catalog.length === 0) return null;
  if (!plans.some((plan) => plan.features && Object.keys(plan.features).length > 0)) return null;

  const tiers: TierHeader[] = plans.map((plan, index) => {
    const custom = plan.interval === 'none';
    const free = !custom && plan.price_cents === 0;
    return {
      name: plan.name,
      price: custom ? 'Custom' : free ? 'Free' : formatCentsAsCurrency(plan.price_cents, plan.currency),
      unit: custom
        ? 'Custom pricing'
        : free
          ? 'No credit card'
          : `Per ${plan.interval === 'year' ? 'year' : 'month'}${plan.trial_days > 0 ? ` · ${plan.trial_days}-day trial` : ''}`,
      description: plan.description ?? '',
      ctaLabel: custom ? 'Contact sales' : plan.trial_days > 0 ? 'Start free trial' : 'Get started',
      ctaPath: custom ? '/contact-sales' : '/signup',
      highlighted: plans.length > 2 && index === 1,
    };
  });

  const groups = new Map<string, FeatureRow[]>();
  for (const feature of catalog) {
    // Service commitments (a named account manager, dedicated onboarding)
    // are real lines on a plan, so they stay; only rows no plan mentions
    // are dropped, since a row of dashes says nothing.
    const values: TierValue[] = plans.map((plan) => {
      const grant = plan.features?.[feature.key];
      if (!grant) return false;
      if (feature.is_limit) {
        if (!grant.enabled) return false;
        if (grant.limit_value === null) return 'Unlimited';
        return `Up to ${grant.limit_value.toLocaleString()}`;
      }
      return grant.enabled;
    });
    if (values.every((value) => value === false)) continue;

    const rows = groups.get(feature.group) ?? [];
    rows.push({ name: feature.label, description: feature.description, values });
    groups.set(feature.group, rows);
  }

  const built: FeatureGroup[] = Array.from(groups.entries()).map(([title, rows]) => ({
    id: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    title,
    rows,
  }));

  return built.length > 0 ? { tiers, groups: built } : null;
};

const rowMatchesUseCase = (row: FeatureRow, useCaseId: string): boolean => {
  if (useCaseId === 'all') return true;
  if (!row.useCases || row.useCases.length === 0) return false;
  return row.useCases.includes(useCaseId);
};

const PricingComparisonTable: React.FC<PricingComparisonTableProps> = ({ onNavigate }) => {
  const [activeUseCase, setActiveUseCase] = useState<string>('all');
  const { plans, catalog } = usePublishedPricing();

  const fromCatalog = useMemo(() => buildFromCatalog(plans, catalog), [plans, catalog]);
  const catalogDriven = fromCatalog !== null;
  const tiers = fromCatalog?.tiers ?? fallbackTiers;
  // The built-in fallback table names "Customer API", which nothing implements
  // yet; it is listed only while its Integration visibility switch is on. (The
  // catalog-driven table gets the same rule from the API.)
  const customerApiOn = useIntegrationVisibility().isVisible('plan_customer_api');
  const featureGroups = useMemo(
    () => fromCatalog?.groups
      ?? (customerApiOn
        ? fallbackFeatureGroups
        : fallbackFeatureGroups.map((group) => ({
          ...group,
          rows: group.rows.filter((row) => row.name !== 'Customer API'),
        }))),
    [fromCatalog, customerApiOn],
  );

  const highlightedCounts = useMemo(() => {
    if (activeUseCase === 'all') return null;
    return featureGroups.map((group) => ({
      id: group.id,
      count: group.rows.filter((row) => rowMatchesUseCase(row, activeUseCase)).length,
    }));
  }, [activeUseCase, featureGroups]);

  const totalHighlighted = highlightedCounts?.reduce((sum, g) => sum + g.count, 0) ?? 0;

  return (
    <Section className="bg-white">
      <Container>
        {!catalogDriven && (
        <div className="mb-8">
          <p className="text-xs font-black uppercase tracking-[0.15em] text-[#2548AB] mb-2">Filter by use case</p>
          <div className="flex flex-wrap gap-2">
            {useCaseFilters.map((filter) => {
              const isActive = activeUseCase === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setActiveUseCase(filter.id)}
                  className={`px-4 py-2 rounded-[15px] text-sm font-bold transition-all border ${
                    isActive
                      ? 'bg-brand-gradient text-white border-transparent shadow-md'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#00B7D1] hover:text-[#00B7D1]'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
          {activeUseCase !== 'all' && (
            <p className="mt-3 text-sm text-slate-500 font-medium">
              Showing {totalHighlighted} features most relevant to this use case. All other features remain visible but dimmed.
            </p>
          )}
        </div>
        )}

        <p className="mb-2 text-center text-xs font-semibold text-slate-400 sm:hidden">Swipe to compare plans</p>
        <div className="overflow-x-auto rounded-[24px] border border-slate-100 shadow-sm bg-white">
          <table className="w-full min-w-[720px] border-collapse">
            <thead className="bg-slate-50 sticky top-0 z-10">
              <tr>
                <th className="sticky left-0 z-20 bg-slate-50 text-left px-4 sm:px-6 py-5 w-36 sm:w-[38%] align-bottom">
                  <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.15em]">Feature</p>
                </th>
                {tiers.map((tier) => (
                  <th key={tier.name} className={`px-6 py-5 text-center align-bottom ${tier.highlighted ? 'bg-gradient-to-b from-[#2548AB]/5 to-transparent' : ''}`}>
                    <div className="flex flex-col items-center gap-1">
                      <p className={`text-[11px] font-black uppercase tracking-[0.15em] ${tier.highlighted ? 'text-[#00B7D1]' : 'text-[#2548AB]'}`}>
                        {tier.name}
                        {tier.highlighted && <span className="ml-2 text-[9px] text-white bg-brand-gradient px-2 py-0.5 rounded-full">Popular</span>}
                      </p>
                      <p className="text-2xl font-black text-slate-900 tracking-tight mt-1">{tier.price}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em]">{tier.unit}</p>
                      <button
                        type="button"
                        onClick={() => onNavigate(tier.ctaPath)}
                        className={`btn-ui mt-3 w-full rounded-[12px] px-4 py-2 text-xs font-bold transition-all ${
                          tier.highlighted
                            ? 'bg-brand-gradient text-white shadow-md'
                            : 'bg-white border border-slate-200 text-slate-800 hover:border-[#00B7D1] hover:text-[#00B7D1]'
                        }`}
                      >
                        {tier.ctaLabel}
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {featureGroups.map((group) => (
                <React.Fragment key={group.id}>
                  <tr className="bg-slate-50/60">
                    <td colSpan={tiers.length + 1} className="px-6 py-3">
                      <p className="text-xs font-black uppercase tracking-[0.15em] text-slate-600">{group.title}</p>
                    </td>
                  </tr>
                  {group.rows.map((row, idx) => {
                    const isDimmed = activeUseCase !== 'all' && !rowMatchesUseCase(row, activeUseCase);
                    return (
                      <tr
                        key={`${group.id}-${idx}`}
                        className={`border-t border-slate-100 transition-opacity ${isDimmed ? 'opacity-40' : ''}`}
                      >
                        <td className="sticky left-0 z-10 bg-white px-4 sm:px-6 py-3.5 align-middle">
                          <div className="group relative inline-flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-800">{row.name}</span>
                            <span
                              className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-100 text-slate-400 text-[10px] font-bold cursor-help"
                              title={row.description}
                              aria-label={row.description}
                            >
                              ?
                            </span>
                          </div>
                        </td>
                        {row.values.map((value, tierIdx) => (
                          <td
                            key={tierIdx}
                            className={`px-6 py-3.5 text-center align-middle ${tiers[tierIdx].highlighted ? 'bg-[#2548AB]/[0.02]' : ''}`}
                          >
                            {renderValue(value)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-2"><CheckIcon /> Included</span>
          <span className="inline-flex items-center gap-2"><DashIcon /> Not included</span>
          <span className="inline-flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-[8px]">Limit</span>
            Quantified limit or bespoke value
          </span>
        </div>
      </Container>
    </Section>
  );
};

export default PricingComparisonTable;
