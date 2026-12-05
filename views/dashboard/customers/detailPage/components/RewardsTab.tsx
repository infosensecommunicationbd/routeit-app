import React from 'react';
import EmptyState from '../../../../../components/common/EmptyState';
import type { LoyaltyTransaction } from '../../../../../services/loyalty';
import type { RewardsTabProps } from '../types';
import { formatMerchantDate, parseServerDate } from '../../../../../utils/date';

/**
 * Read-only merchant view of the customer's loyalty points — the same
 * summary + ledger the customer sees on their own Rewards page (both sides
 * read the same backend aggregation, so the figures always match).
 * Labels/tones mirror CustomerRewardsView's TX_META so a transaction reads
 * identically on both surfaces.
 */

const POINTS = new Intl.NumberFormat('en-US');

const TX_META: Record<LoyaltyTransaction['type'], { label: string }> = {
  earn: { label: 'Earned' },
  redeem: { label: 'Redeemed' },
  clawback: { label: 'Reversed' },
  adjust: { label: 'Adjusted' },
};

const formatWhen = (iso: string | null): string => {
  return formatMerchantDate(parseServerDate(iso)) || '—';
};

const StatCard: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="bg-gray-50 rounded-xl border border-gray-100 p-4">
    <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
    <p className="text-[20px] font-bold text-gray-900 mt-1">{value}</p>
  </div>
);

const RewardsTab: React.FC<RewardsTabProps> = ({ loyalty, isLoading }) => {
  if (isLoading) return <p className="text-[12px] text-gray-400 italic">Loading rewards…</p>;

  if (!loyalty) {
    return (
      <EmptyState
        message="Rewards could not be loaded"
        hint="Reopen the tab or refresh the page to try again"
      />
    );
  }

  const { enabled, account, transactions } = loyalty;

  return (
    <div className="space-y-5">
      {!enabled && (
        <p className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          The rewards program is currently turned off — balances are kept but customers can't earn or redeem points.
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label="Points balance" value={POINTS.format(account.points_balance)} />
        <StatCard label="Lifetime earned" value={POINTS.format(account.lifetime_earned)} />
        <StatCard label="Lifetime redeemed" value={POINTS.format(account.lifetime_redeemed)} />
      </div>

      <div>
        <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2">Recent activity</p>
        {transactions.length === 0 ? (
          <EmptyState
            message="No rewards activity yet"
            hint="Points this customer earns and redeems will appear here"
          />
        ) : (
          <ul className="divide-y divide-gray-100">
            {transactions.map((tx) => {
              const meta = TX_META[tx.type] ?? { label: tx.type };
              const positive = tx.points > 0;
              return (
                <li key={tx.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-gray-900">{tx.reason || meta.label}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">{meta.label} · {formatWhen(tx.created_at)}</p>
                  </div>
                  <span className={`shrink-0 text-[13px] font-bold tabular-nums ${positive ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {positive ? '+' : ''}{POINTS.format(tx.points)} rewards
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default RewardsTab;
