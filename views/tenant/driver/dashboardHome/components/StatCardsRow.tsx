import React from 'react';
import { useTranslator } from '../../../../../services/i18n';
import { Card } from '../shared/Card';
import { IconTile, type TileColor } from '../shared/IconTile';
import { currency, pct } from '../shared/format';
import { DollarIcon, ClockIcon, TrendUpIcon, StarIcon, TruckIcon } from '../shared/icons';

interface StatCardsRowProps {
  todayEarnings: number;
  /** Real week-to-date earnings, shown as honest context under today's total
   *  (the API has no "yesterday" figure, so there's no real day-over-day %). */
  weekEarnings: number;
  /** Each rate is null while there is nothing to measure it over (no scheduled
   *  deliveries, no answered offers, no reviews) — the card then shows "—"
   *  rather than the backend's 100% / 100% / 5.0 column defaults, which would
   *  otherwise make a brand-new driver look flawless. */
  onTimeRate: number | null;
  acceptanceRate: number | null;
  rating: number | null;
  /** Sample sizes behind each rate, when the payload carries them — shown as
   *  the card hint so "100%" is read against "across 3 deliveries". */
  onTimeSample?: number | null;
  acceptanceSample?: number | null;
  reviewsTotal?: number | null;
  /** Lifetime delivered-order count — the same figure the merchant's driver
   *  detail hero shows as "Deliveries", so both sides read one number. */
  lifetimeDeliveries: number;
  /** Whether the driver has any completed deliveries (gates the count card). */
  hasHistory: boolean;
  /** Earnings card waits on the earnings summary; the rate/rating cards wait
   *  on the profile. Each clears as soon as ITS request settles (success OR
   *  failure) so values fall back to 0 instead of staying blank. */
  earningsLoading: boolean;
  metricsLoading: boolean;
  currencyCode?: string | null;
}

const Skeleton = () => <span className="mt-1 block h-7 w-16 animate-pulse rounded bg-gray-100" />;

/** "Across 12 scheduled deliveries" when the sample size is known, else a
 *  plain "All time" — the rates are lifetime figures, never a rolling window. */
const sampleHint = (
  t: (key: string, params?: Record<string, string | number>) => string,
  sample: number | null | undefined,
  kind: 'scheduled' | 'offers',
): string =>
  sample != null && sample > 0
    ? t(`driver.stats.${kind}Sample.${sample === 1 ? 'one' : 'other'}`, { count: sample })
    : t('driver.stats.allTime');

export const StatCardsRow: React.FC<StatCardsRowProps> = ({
  todayEarnings, weekEarnings, onTimeRate, acceptanceRate, rating, onTimeSample, acceptanceSample, reviewsTotal,
  lifetimeDeliveries, hasHistory, earningsLoading, metricsLoading, currencyCode,
}) => {
  const { t } = useTranslator();
  const cards: Array<{
    label: string; value: React.ReactNode; hint: React.ReactNode; color: TileColor; icon: React.ReactNode; ready: boolean;
  }> = [
    {
      label: t('driver.stats.todayEarnings'),
      value: currency(todayEarnings, currencyCode),
      hint: <span className="text-emerald-600">{t('driver.stats.thisWeek', { amount: currency(weekEarnings, currencyCode) })}</span>,
      color: 'emerald',
      icon: <DollarIcon className="h-5 w-5" />,
      ready: !earningsLoading,
    },
    {
      label: t('driver.nav.deliveries'),
      value: hasHistory ? String(lifetimeDeliveries) : '—',
      hint: <span className="text-gray-500">{hasHistory ? t('driver.stats.allTime') : t('driver.stats.noDeliveries')}</span>,
      color: 'blue',
      icon: <TruckIcon className="h-5 w-5" />,
      ready: !metricsLoading,
    },
    {
      label: t('driver.stats.onTimeRate'),
      value: onTimeRate != null ? pct(onTimeRate) : '—',
      hint: (
        <span className="text-gray-500">
          {onTimeRate != null ? sampleHint(t, onTimeSample, 'scheduled') : t('driver.stats.noScheduled')}
        </span>
      ),
      color: 'violet',
      icon: <ClockIcon className="h-5 w-5" />,
      ready: !metricsLoading,
    },
    {
      label: t('driver.stats.acceptanceRate'),
      value: acceptanceRate != null ? pct(acceptanceRate) : '—',
      hint: (
        <span className="text-gray-500">
          {acceptanceRate != null ? sampleHint(t, acceptanceSample, 'offers') : t('driver.stats.noOffers')}
        </span>
      ),
      color: 'orange',
      icon: <TrendUpIcon className="h-5 w-5" />,
      ready: !metricsLoading,
    },
    {
      label: t('driver.stats.rating'),
      value: rating != null ? (
        <span className="inline-flex items-center gap-1.5">
          {rating.toFixed(1)} <StarIcon className="h-4 w-4 text-amber-400" />
        </span>
      ) : '—',
      hint: (
        <span className="text-gray-500">
          {rating == null
            ? t('driver.stats.noRatings')
            : reviewsTotal != null && reviewsTotal > 0
              ? t(`driver.stats.reviews.${reviewsTotal === 1 ? 'one' : 'other'}`, { count: reviewsTotal })
              : t('driver.stats.customerRating')}
        </span>
      ),
      color: 'pink',
      icon: <StarIcon className="h-5 w-5" />,
      ready: !metricsLoading,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {cards.map((c) => (
        <Card key={c.label} className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{c.label}</p>
              {c.ready
                ? <p className="mt-1 truncate text-2xl font-bold tabular-nums text-gray-900">{c.value}</p>
                : <Skeleton />}
              <p className="mt-1 text-[11px] font-semibold">{c.hint}</p>
            </div>
            <IconTile color={c.color}>{c.icon}</IconTile>
          </div>
        </Card>
      ))}
    </div>
  );
};

export default StatCardsRow;
