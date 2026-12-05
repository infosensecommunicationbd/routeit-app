import React from 'react';
import type { WalletState } from '../../../../../services/wallet';
import { formatMoney } from '../../../../../utils/money';

interface WalletStatsRowProps {
  wallet: WalletState;
  currency: string;
  stats: {
    pendingInFlight: number;
    pendingInFlightCount: number;
  };
}

interface MetricTile {
  label: string;
  value: string;
  sub: string;
  chipCls: string;
  ringCls: string;
  icon: React.ReactNode;
}

/**
 * Vertical metric stack that sits beside the wallet card (the card now owns the
 * balance, so there's no "Balance" tile here — that was a duplicate). Tiles use
 * the solid colored icon-chip style from the customer dashboard-home stat cards
 * so the two surfaces read as one system. Each tile flex-grows so 2–3 of them
 * fill the card's height.
 */
const WalletStatsRow: React.FC<WalletStatsRowProps> = ({ wallet, currency, stats }) => {
  // The backend never emits `pending` wallet transactions today (every row is
  // stamped `completed`), so only show the Pending tile once there is real
  // pending activity — otherwise it would read $0.00 / 0 in-flight forever.
  const showPending = stats.pendingInFlightCount > 0;

  const tiles: MetricTile[] = [
    {
      label: 'This month spent',
      value: formatMoney((wallet.spent_this_month_cents ?? 0) / 100, currency),
      sub: 'Orders + fees',
      chipCls: 'bg-blue-500',
      ringCls: 'ring-blue-500/20',
      icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    },
    {
      label: 'This month topped up',
      value: formatMoney((wallet.topped_up_this_month_cents ?? 0) / 100, currency),
      sub: 'Wallet reloads',
      chipCls: 'bg-emerald-500',
      ringCls: 'ring-emerald-500/20',
      icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 4v16m8-8H4" /></svg>,
    },
    ...(showPending
      ? [{
          label: 'Pending',
          value: formatMoney(stats.pendingInFlight, currency),
          sub: `${stats.pendingInFlightCount} in-flight`,
          chipCls: 'bg-amber-500',
          ringCls: 'ring-amber-500/20',
          icon: <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
        }]
      : []),
  ];

  return (
    <div className="flex h-full flex-col gap-3">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="flex flex-1 items-center justify-between gap-4 rounded-xl border border-gray-100 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wider text-gray-500 dark:text-slate-400">{tile.label}</p>
            <p className="mt-1 truncate text-xl font-bold leading-none text-gray-900 dark:text-slate-100">{tile.value}</p>
            <p className="mt-1 truncate text-[11px] text-gray-400 dark:text-slate-500">{tile.sub}</p>
          </div>
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-lg ring-4 ${tile.chipCls} ${tile.ringCls}`}>
            {tile.icon}
          </div>
        </div>
      ))}
    </div>
  );
};

export default WalletStatsRow;
