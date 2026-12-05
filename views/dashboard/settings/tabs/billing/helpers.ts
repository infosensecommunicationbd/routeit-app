import type { FeatureDefinition, PlanInterval } from '../../../../../services/platformBilling';
import { formatCentsAsCurrency } from '../../../../../utils/money';
import { formatMerchantDate, parseServerDate } from '../../../../../utils/date';

/** A plan's headline price, the way a merchant reads it. */
export const describePrice = (priceCents: number, currency: string, interval: PlanInterval): { amount: string; per: string | null } => {
  if (interval === 'none') return { amount: 'Custom', per: null };
  if (priceCents === 0) return { amount: 'Free', per: null };
  return { amount: formatCentsAsCurrency(priceCents, currency), per: interval === 'year' ? 'per year' : 'per month' };
};

export const formatDate = (iso: string | null | undefined): string => {
  return formatMerchantDate(parseServerDate(iso)) || '—';
};

/** "3 of 5", "12 used · no limit", "— of 5": usage that is honest about nulls. */
export const describeUsage = (usage: number | null, limit: number | null): string => {
  const used = usage === null ? '—' : usage.toLocaleString();
  return limit === null ? `${used} used · no limit` : `${used} of ${limit.toLocaleString()}`;
};

/** 0–100, or null when there is nothing to measure against. */
export const usagePercent = (usage: number | null, limit: number | null): number | null => {
  if (usage === null || limit === null || limit <= 0) return null;
  return Math.min(100, Math.round((usage / limit) * 100));
};

/** Feature definitions keyed by feature key. */
export const indexFeatures = (features: FeatureDefinition[]): Record<string, FeatureDefinition> =>
  Object.fromEntries(features.map((feature) => [feature.key, feature]));

/**
 * Catalog rows worth comparing: the switches that differ between tiers and
 * the limits. Baseline features are on every plan, so a row of ticks says
 * nothing.
 */
export const comparableFeatures = (features: FeatureDefinition[]): FeatureDefinition[] =>
  features.filter((feature) => !feature.is_baseline);

/** Group comparable features by their catalog group, in catalog order. */
export const groupFeatures = (features: FeatureDefinition[]): Array<{ group: string; rows: FeatureDefinition[] }> => {
  const groups = new Map<string, FeatureDefinition[]>();
  for (const feature of comparableFeatures(features)) {
    const rows = groups.get(feature.group) ?? [];
    rows.push(feature);
    groups.set(feature.group, rows);
  }
  return Array.from(groups.entries()).map(([group, rows]) => ({ group, rows }));
};

/** The short list a plan card leads with: enabled, non-limit, non-baseline. */
export const planHighlights = (
  planFeatures: Record<string, { enabled: boolean; limit_value: number | null }>,
  catalog: FeatureDefinition[],
  max = 5,
): string[] =>
  comparableFeatures(catalog)
    .filter((feature) => !feature.is_limit && planFeatures[feature.key]?.enabled)
    .slice(0, max)
    .map((feature) => feature.label);
