import React, { useCallback, useEffect, useState } from 'react';
import { getTenantBrandName } from '../../../utils/tenantBranding';
import { Navigate } from 'react-router-dom';
import {
  fetchLoyalty,
  fetchLoyaltyTransactions,
  fetchRewards,
  fetchPublicCodes,
  redeemReward,
  type AdvertisedCode,
  type LoyaltyReward,
  type LoyaltyState,
  type LoyaltyTransaction,
} from '../../../services/loyalty';
import EmptyState from '../../../components/common/EmptyState';
import InlineLoader from '../../../components/common/InlineLoader';
import { formatCurrency, formatDate } from './wallet/helpers';
import { formatDiscount } from './rewards/rewardsFormat';
import RedeemRewardModal from './rewards/RedeemRewardModal';
import AdvertisedCodeCard from './rewards/AdvertisedCodeCard';
import RewardsProgramCard from './rewards/RewardsProgramCard';
import { earnRateCopy } from '../../../services/loyaltyRate';
import WalletToast from './wallet/components/WalletToast';
import { useMerchantBrand, getCachedMerchantBrand } from '../../../services/merchantBrand';

/* ---------- Helpers ---------- */

const POINTS = new Intl.NumberFormat('en-US');

const TX_META: Record<LoyaltyTransaction['type'], { label: string; tone: string }> = {
  earn: { label: 'Earned', tone: 'text-emerald-600' },
  redeem: { label: 'Redeemed', tone: 'text-[#2548AB]' },
  clawback: { label: 'Reversed', tone: 'text-rose-600' },
  adjust: { label: 'Adjusted', tone: 'text-gray-600' },
};

/** Retryable error body for a section whose secondary fetch failed. */
const SectionLoadError: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <div className="p-10">
    <EmptyState message="Couldn't load this section" hint="Something went wrong on our end." />
    <div className="mt-4 flex justify-center">
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
      >
        Try again
      </button>
    </div>
  </div>
);

/* ---------- Component ---------- */

const CustomerRewardsView: React.FC = () => {
  const [loyalty, setLoyalty] = useState<LoyaltyState | null>(null);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [rewards, setRewards] = useState<LoyaltyReward[]>([]);
  const [codes, setCodes] = useState<AdvertisedCode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // The catalog and activity fetches are secondary — a failure there shouldn't
  // blank the whole page, but it must not be silently swallowed as an empty
  // state either. Track each so those sections can offer a retry.
  const [rewardsError, setRewardsError] = useState(false);
  const [activityError, setActivityError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [redeemTarget, setRedeemTarget] = useState<LoyaltyReward | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Warm the merchant-brand cache so reward/offer money renders in the tenant
  // currency; resolving it re-renders this view (and its money cells).
  useMerchantBrand();
  const { currency } = getCachedMerchantBrand();

  const bumpReload = useCallback(() => setReloadKey((n) => n + 1), []);
  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    setRewardsError(false);
    setActivityError(false);
    fetchLoyalty()
      .then(async (state) => {
        if (cancelled) return;
        setLoyalty(state);
        // The catalog, offers, and ledger are only relevant when the program
        // is on; skip the extra calls when it's off.
        if (state.enabled) {
          // allSettled so a failed secondary fetch surfaces as a retryable
          // error on that section — not as a "nothing yet" empty state.
          const [txnsRes, rwdsRes, codesRes] = await Promise.allSettled([
            fetchLoyaltyTransactions(),
            fetchRewards(),
            fetchPublicCodes(),
          ]);
          if (!cancelled) {
            setTransactions(txnsRes.status === 'fulfilled' ? txnsRes.value : []);
            setActivityError(txnsRes.status === 'rejected');
            setRewards(rwdsRes.status === 'fulfilled' ? rwdsRes.value : []);
            setRewardsError(rwdsRes.status === 'rejected');
            setCodes(codesRes.status === 'fulfilled' ? codesRes.value : []);
          }
        } else {
          setTransactions([]);
          setRewards([]);
          setCodes([]);
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Failed to load rewards');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  /* ---------- Loading + error + disabled gates ---------- */

  if (isLoading && !loyalty) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-12 shadow-sm">
        <InlineLoader message="Loading rewards…" />
      </div>
    );
  }

  if (loadError && !loyalty) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-12 shadow-sm">
        <EmptyState message="Couldn't load your rewards" hint={loadError} />
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={bumpReload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  const state = loyalty as LoyaltyState;

  // Merchant hasn't turned the program on — the Rewards page isn't a reachable
  // surface. The nav item is hidden too; bounce a direct/stale URL home so
  // nothing is shown.
  if (!state.enabled) {
    return <Navigate to="/customer/dashboard" replace />;
  }

  const balance = state.account.points_balance;
  const activeRewards = rewards.filter((r) => r.is_active);
  // Same helper the merchant's settings preview uses, so both pages state the
  // configured rate identically.
  const earnRate = earnRateCopy(state.settings.points_per_dollar, state.settings.spend_increment, currency);

  // Progress toward the cheapest reward the customer can't yet afford — the
  // "next" reward to aim for. When everything is already affordable, the card
  // shows a "ready to redeem" state instead of a bar.
  const rewardsByCost = [...activeRewards].sort((a, b) => a.cost_points - b.cost_points);
  const nextReward = rewardsByCost.find((r) => r.cost_points > balance) ?? null;
  const cheapestCost = rewardsByCost[0]?.cost_points ?? 0;
  const affordableCount = rewardsByCost.filter((r) => balance >= r.cost_points).length;
  const progressTarget = nextReward?.cost_points ?? cheapestCost;
  const progressPct = progressTarget > 0 ? Math.min(100, Math.round((balance / progressTarget) * 100)) : 0;

  return (
    <div className="space-y-4">
      {/* Hero — one compact rewards card: balance + progress up top, lifetime
          figures in a thin strip below. Deliberately shorter than the wallet's
          card so the rewards page stays light and scannable. */}
      <div className="relative overflow-hidden rounded-2xl border border-[#2548AB]/15 bg-linear-to-br from-[#2548AB] via-[#2a55c5] to-[#3b6dde] px-5 py-4 text-white shadow-sm sm:px-6 sm:py-5">
        <div aria-hidden className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="absolute -right-24 bottom-0 h-44 w-44 rounded-full border border-white/10" />

        <div className="relative">
          {/* Balance + earn rate, star medallion on the right */}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.24em] text-white/70">{getTenantBrandName()} rewards</p>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-3xl font-black leading-none tracking-tight">{POINTS.format(balance)}</span>
                <span className="text-[13px] font-semibold text-white/75">rewards</span>
                {/* Earn rate in the merchant's own words and currency — a
                    fractional rate (0.0025) must not round to "0.003" here. */}
                <span className="text-[11px] text-white/60">· {earnRate.short}</span>
              </div>
            </div>
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-amber-200 to-amber-400 text-amber-700 shadow-inner">
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118L2.07 10.79c-.783-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
            </span>
          </div>

          {/* Progress toward the next reward */}
          <div className="mt-3">
            {nextReward ? (
              <>
                <div className="flex items-center justify-between gap-2 text-[11px] text-white/85">
                  <span className="truncate">{POINTS.format(nextReward.cost_points - balance)} to {nextReward.name}</span>
                  <span className="shrink-0 font-semibold">{progressPct}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-white transition-all duration-500" style={{ width: `${progressPct}%` }} />
                </div>
              </>
            ) : cheapestCost > 0 ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.25} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                {affordableCount === 1 ? '1 reward ready to redeem' : `${POINTS.format(affordableCount)} rewards ready to redeem`}
              </div>
            ) : (
              <p className="text-[11px] text-white/60">Rewards appear here once this merchant adds them.</p>
            )}
          </div>

          {/* Lifetime figures — thin strip */}
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
            <div>
              <p className="text-[15px] font-bold leading-none">{POINTS.format(state.account.lifetime_earned)}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-white/60">Earned</p>
            </div>
            <div className="border-x border-white/10 px-2">
              <p className="text-[15px] font-bold leading-none">{POINTS.format(state.account.lifetime_redeemed)}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-white/60">Redeemed</p>
            </div>
            <div className="pl-2">
              <p className="text-[15px] font-bold leading-none">{POINTS.format(activeRewards.length)}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-white/60">Rewards</p>
            </div>
          </div>
        </div>
      </div>

      {/* Program rules — mirrors Settings → Rewards on the merchant side */}
      <RewardsProgramCard settings={state.settings} currency={currency} />

      {/* Reward catalog */}
      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="text-[13px] font-semibold text-gray-900">Rewards</h2>
          <p className="mt-0.5 text-[11px] text-gray-500">Redeem your rewards for a coupon code to use at checkout.</p>
        </div>
        {rewardsError ? (
          <SectionLoadError onRetry={bumpReload} />
        ) : activeRewards.length === 0 ? (
          <div className="p-10">
            <EmptyState
              message="No rewards yet"
              hint="This merchant hasn't added any rewards. Check back soon — your balance is saved."
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {activeRewards.map((reward) => {
              const affordable = balance >= reward.cost_points;
              return (
                <div key={reward.id} className="flex flex-col rounded-xl border border-gray-100 bg-gray-50/40 p-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-[#2548AB]/10 px-2 py-0.5 text-[11px] font-bold text-[#2548AB]">
                        {formatDiscount(reward.discount_type, reward.discount_value, currency)}
                      </span>
                    </div>
                    <p className="mt-2 text-[14px] font-semibold text-gray-900">{reward.name}</p>
                    {reward.description && <p className="mt-0.5 text-[11px] text-gray-500">{reward.description}</p>}
                    {reward.min_order ? (
                      <p className="mt-1 text-[11px] text-gray-400">Min order {formatCurrency(reward.min_order, currency)}</p>
                    ) : null}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[13px] font-black text-gray-900">{POINTS.format(reward.cost_points)} rewards</span>
                    <button
                      type="button"
                      onClick={() => setRedeemTarget(reward)}
                      disabled={!affordable}
                      title={!affordable ? `Earn ${POINTS.format(reward.cost_points - balance)} more` : undefined}
                      className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {affordable ? 'Redeem' : 'Not enough'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Offers — advertised public codes */}
      {codes.length > 0 && (
        <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-5 py-4">
            {/* Same canonical name as Settings ("Coupon codes") and the
                checkout card ("Coupon code") — one term everywhere. */}
            <h2 className="text-[13px] font-semibold text-gray-900">Coupon codes</h2>
            <p className="mt-0.5 text-[11px] text-gray-500">Apply any of these coupon codes in the "New order" screen — no rewards needed.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
            {codes.map((code) => (
              <AdvertisedCodeCard key={code.code} code={code} />
            ))}
          </div>
        </div>
      )}

      {/* Activity */}
      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="text-[13px] font-semibold text-gray-900">Rewards activity</h2>
          <p className="mt-0.5 text-[11px] text-gray-500">Every time you earn or redeem, it shows up here.</p>
        </div>
        {activityError ? (
          <SectionLoadError onRetry={bumpReload} />
        ) : transactions.length === 0 ? (
          <div className="p-10">
            <EmptyState
              message="No rewards activity yet"
              hint="Place an order — once it's delivered you'll start earning rewards."
            />
          </div>
        ) : (
          <ul className="divide-y divide-gray-50">
            {transactions.map((tx) => {
              const meta = TX_META[tx.type];
              const positive = tx.points > 0;
              return (
                <li key={tx.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-gray-900">{tx.reason || meta.label}</p>
                    <p className="text-[11px] text-gray-500">{meta.label} · {formatDate(tx.created_at)}</p>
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

      <RedeemRewardModal
        reward={redeemTarget}
        balance={balance}
        currency={currency}
        onClose={() => setRedeemTarget(null)}
        onConfirm={async (rewardId) => {
          const result = await redeemReward(rewardId);
          bumpReload();
          showToast(`Coupon ${result.code} ready — ${formatDiscount(result.discount_type, result.discount_value, currency)} on your next order`);
          return result;
        }}
      />

      {toast && <WalletToast message={toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};

export default CustomerRewardsView;
