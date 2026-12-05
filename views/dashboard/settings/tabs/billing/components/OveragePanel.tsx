import React from 'react';
import { formatCentsAsCurrency } from '../../../../../../utils/money';
import type { OveragePreviewRow } from '../../../../../../services/platformBilling';

interface OveragePanelProps {
  rows: OveragePreviewRow[];
}

/**
 * Where the merchant stands against the plan's allowance, before the bill.
 *
 * Only rendered when the plan actually sells an allowance — most do not, and a
 * panel explaining a charge that cannot happen is noise.
 *
 * ## It shows the position even at zero
 *
 * A merchant comfortably inside their allowance still sees the bar. That is the
 * point: the first time anyone learns an allowance exists must not be the month
 * they blow through it. An overage line discovered on an invoice is a dispute;
 * the same number seen three weeks earlier is a decision to upgrade.
 */
export const OveragePanel: React.FC<OveragePanelProps> = ({ rows }) => {
  if (rows.length === 0) return null;

  const total = rows.reduce((sum, row) => sum + row.amount_cents, 0);
  const currency = rows[0]?.currency ?? 'USD';

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">This period&rsquo;s usage</h3>
          <p className="text-[12px] text-gray-500 dark:text-slate-400">
            Your plan includes an allowance. Anything past it is added to your next invoice.
          </p>
        </div>
        {total > 0 && (
          <p className="text-[13px] font-semibold text-amber-700 dark:text-amber-300">
            {formatCentsAsCurrency(total, currency)} so far
          </p>
        )}
      </div>

      <ul className="mt-4 space-y-4">
        {rows.map((row) => {
          // Capped at 100 so the bar still reads as "full" rather than
          // overflowing its track when usage runs well past the allowance.
          const percent = row.included > 0 ? Math.min(100, Math.round((row.used / row.included) * 100)) : 0;
          const over = row.over > 0;

          return (
            <li key={row.feature}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[13px] font-semibold text-gray-800 dark:text-slate-200">{row.label}</span>
                <span className="text-[12px] text-gray-500 dark:text-slate-400">
                  {row.used.toLocaleString()} of {row.included.toLocaleString()} {row.unit ?? ''}
                </span>
              </div>

              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full ${over ? 'bg-amber-500' : 'bg-[#2548AB]'}`}
                  style={{ width: `${percent}%` }}
                />
              </div>

              <p className="mt-1 text-[11px] text-gray-500 dark:text-slate-400">
                {over ? (
                  <>
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      {row.over.toLocaleString()} over
                    </span>{' '}
                    &mdash; {formatCentsAsCurrency(row.unit_cents, row.currency)} each, adding{' '}
                    {formatCentsAsCurrency(row.amount_cents, row.currency)} to your next invoice.
                  </>
                ) : (
                  <>
                    {(row.included - row.used).toLocaleString()} left. After that,{' '}
                    {formatCentsAsCurrency(row.unit_cents, row.currency)} each.
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default OveragePanel;
