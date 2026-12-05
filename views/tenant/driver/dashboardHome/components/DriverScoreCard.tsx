import React from 'react';
import { useTranslator } from '../../../../../services/i18n';
import { Card, CardHeader } from '../shared/Card';

const arcColor = (score: number) => (score >= 90 ? '#00C966' : score >= 75 ? '#2548AB' : '#f59e0b');

const Gauge: React.FC<{ score: number; status: string; showValue?: boolean }> = ({ score, status, showValue = true }) => {
  const size = 132;
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - Math.min(Math.max(score, 0), 100) / 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {/* track - stroke="#e5e7eb" is auto-darkened by app.css in dark mode */}
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e5e7eb" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke={arcColor(score)} strokeWidth={strokeWidth} strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold tabular-nums text-gray-900">{showValue ? score : '—'}</span>
        <span className="text-[10px] font-medium text-gray-400">/ 100</span>
      </div>
      <span
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
        style={{ backgroundColor: arcColor(score) }}
      >
        {status}
      </span>
    </div>
  );
};

/** A metric with no data yet (null) reads "—" with an empty bar — never 0%. */
const MetricBar: React.FC<{ label: string; value: number | null; show?: boolean }> = ({ label, value, show = true }) => {
  const known = show && value != null;
  return (
    <div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-gray-600">{label}</span>
        <span className="font-semibold tabular-nums text-gray-900">{known ? `${Math.round(value)}%` : '—'}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-[#00C966] transition-all duration-500" style={{ width: `${known ? Math.min(value, 100) : 0}%` }} />
      </div>
    </div>
  );
};

export const DriverScoreCard: React.FC<{
  score: number;
  status: string;
  /** Null while there is nothing to measure the metric over — the bar then
   *  shows "—" and the score is averaged over the metrics that do exist. */
  acceptance: number | null;
  onTime: number | null;
  customerSatisfaction: number | null;
  /** False until at least one real metric exists — hides the score behind a
   *  neutral "New driver" state instead of averaging column defaults. */
  hasHistory: boolean;
}> = ({ score, status, acceptance, onTime, customerSatisfaction, hasHistory }) => {
  const { t } = useTranslator();
  return (
  <Card className="flex h-full flex-col p-5">
    <CardHeader title={t('driver.home.score')} subtitle={t('driver.home.scoreHint')} />
    <div className="flex flex-col items-center pb-3 pt-1">
      <Gauge score={hasHistory ? score : 0} status={hasHistory ? status : t('driver.home.scoreNew')} showValue={hasHistory} />
    </div>
    {/* Three real metrics — these are what the score is computed from. There is
        no separate completion-rate metric on the driver profile, so the old
        "Completion rate" bar (fed the same on_time_rate) was removed. */}
    <div className="mt-3 space-y-3">
      <MetricBar label={t('driver.stats.acceptanceRate')} value={acceptance} show={hasHistory} />
      <MetricBar label={t('driver.stats.onTimeRate')} value={onTime} show={hasHistory} />
      <MetricBar label={t('driver.home.satisfaction')} value={customerSatisfaction} show={hasHistory} />
    </div>
  </Card>
  );
};

export default DriverScoreCard;
