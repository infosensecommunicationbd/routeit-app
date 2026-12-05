import React from 'react';
import EmptyState from '../../../../../components/common/EmptyState';
import { formatMoney } from '../../../../../utils/money';
import { formatMerchantDate, parseServerDate } from '../../../../../utils/date';
import type { WalletTabProps } from '../types';

/**
 * Read-only merchant view of the customer's wallet — the same formatWallet
 * payload the customer's own Wallet page consumes (balance, month-to-date
 * figures, recent transaction tail), so both surfaces always show identical
 * numbers. Amounts render in the wallet's own currency (per-payload currency
 * convention). No top-up / promo actions here — those stay customer-side.
 */

const formatWhen = (iso: string | null | undefined): string => {
  return formatMerchantDate(parseServerDate(iso)) || '—';
};

const StatCard: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="bg-gray-50 rounded-xl border border-gray-100 p-4">
    <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
    <p className="text-[20px] font-bold text-gray-900 mt-1">{value}</p>
  </div>
);

const STATUS_STYLES: Record<string, string> = {
  completed: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  pending: 'text-amber-700 bg-amber-50 border-amber-200',
  failed: 'text-rose-700 bg-rose-50 border-rose-200',
};

const WalletTab: React.FC<WalletTabProps> = ({ wallet, isLoading }) => {
  if (isLoading) return <p className="text-[12px] text-gray-400 italic">Loading wallet…</p>;

  if (!wallet) {
    return (
      <EmptyState
        message="Wallet could not be loaded"
        hint="Reopen the tab or refresh the page to try again"
      />
    );
  }

  const currency = wallet.currency;
  const spentThisMonth = (wallet.spent_this_month_cents ?? 0) / 100;
  const toppedUpThisMonth = (wallet.topped_up_this_month_cents ?? 0) / 100;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label="Balance" value={formatMoney(wallet.balance, currency)} />
        <StatCard label="Spent this month" value={formatMoney(spentThisMonth, currency)} />
        <StatCard label="Topped up this month" value={formatMoney(toppedUpThisMonth, currency)} />
      </div>

      {wallet.updated_at && (
        <p className="text-[11px] text-gray-400">Last balance change {formatWhen(wallet.updated_at)}</p>
      )}

      <div>
        <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2">Recent transactions</p>
        {wallet.transactions.length === 0 ? (
          <EmptyState
            message="No wallet activity yet"
            hint="Top-ups, order payments and refunds will appear here"
          />
        ) : (
          <ul className="divide-y divide-gray-100">
            {wallet.transactions.map((tx) => {
              const credit = tx.amount >= 0;
              return (
                <li key={tx.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-gray-900">{tx.description}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {formatWhen(tx.date)}
                      {tx.orderNumber ? <> · Order {tx.orderNumber}</> : null}
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    {tx.status !== 'completed' && (
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${STATUS_STYLES[tx.status] ?? 'text-gray-600 bg-gray-50 border-gray-200'}`}>
                        {tx.status === 'pending' ? 'Pending' : 'Failed'}
                      </span>
                    )}
                    <span className={`text-[13px] font-bold tabular-nums ${credit ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {credit ? '+' : ''}{formatMoney(tx.amount, currency)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default WalletTab;
