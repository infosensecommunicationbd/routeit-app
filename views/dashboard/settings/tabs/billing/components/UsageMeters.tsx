import React from 'react';
import type { FeatureDefinition, UsageEntry } from '../../../../../../services/platformBilling';
import { describeUsage, usagePercent } from '../helpers';

interface UsageMetersProps {
  usage: Record<string, UsageEntry>;
  features: Record<string, FeatureDefinition>;
}

/**
 * How much of each limit the merchant is using.
 *
 * A limit of null is "no limit" and gets no bar. A usage of null could not
 * be read and shows a dash, never a zero.
 */
export const UsageMeters: React.FC<UsageMetersProps> = ({ usage, features }) => {
  const entries = Object.entries(usage);
  if (entries.length === 0) return null;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Usage this period</p>
      <ul className="mt-4 space-y-4">
        {entries.map(([key, entry]) => {
          const label = features[key]?.label ?? key;
          const percent = usagePercent(entry.usage, entry.limit);
          const tone = entry.over_limit
            ? 'bg-rose-500'
            : percent !== null && percent >= 80
              ? 'bg-amber-500'
              : 'bg-[#2548AB]';

          return (
            <li key={key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13px] font-medium text-gray-800 dark:text-slate-200">{label}</span>
                <span className={`text-[12px] font-semibold ${entry.over_limit ? 'text-rose-600' : 'text-gray-500 dark:text-slate-400'}`}>
                  {describeUsage(entry.usage, entry.limit)}
                </span>
              </div>
              {percent !== null && (
                <div
                  className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  aria-label={`${label} usage`}
                >
                  <div className={`h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} />
                </div>
              )}
              {entry.over_limit && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">
                  {entry.enforcement === 'block'
                    ? 'Over the limit. New ones are blocked until you move up a plan.'
                    : 'Over the limit. Consider moving up a plan.'}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
