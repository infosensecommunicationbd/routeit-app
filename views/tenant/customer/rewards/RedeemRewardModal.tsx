import React, { useEffect, useState } from 'react';
import { formatDiscount } from './rewardsFormat';
import type { LoyaltyReward, RewardRedeemResult } from '../../../../services/loyalty';

const POINTS = new Intl.NumberFormat('en-US');

export interface RedeemRewardModalProps {
  /** The reward being redeemed; null closes the modal. */
  reward: LoyaltyReward | null;
  balance: number;
  /** Merchant ISO 4217 currency code for the reward's fixed-discount value. */
  currency?: string;
  onClose: () => void;
  onConfirm: (rewardId: number) => Promise<RewardRedeemResult>;
}

/**
 * Confirm + result modal for redeeming a single catalog reward. The customer
 * confirms spending the reward's cost, then sees the minted coupon code.
 */
const RedeemRewardModal: React.FC<RedeemRewardModalProps> = ({ reward, balance, currency = 'USD', onClose, onConfirm }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<RewardRedeemResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (reward) {
      setBusy(false);
      setError('');
      setResult(null);
      setCopied(false);
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [reward]);

  if (!reward) return null;

  const cost = reward.cost_points;
  const offer = formatDiscount(reward.discount_type, reward.discount_value, currency);
  const remaining = balance - cost;
  const canAfford = remaining >= 0;

  const handleConfirm = async () => {
    setError('');
    if (!canAfford) {
      setError(`You need ${POINTS.format(cost - balance)} more rewards for this reward.`);
      return;
    }
    setBusy(true);
    try {
      const r = await onConfirm(reward.id);
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't redeem this reward. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the code is still visible to copy by hand */
    }
  };

  return (
    <div className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-gray-100 bg-gradient-to-br from-[#eef3ff] via-white to-[#eaf0ff] px-6 py-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#2548AB]">Reward</p>
              <h3 className="mt-1 text-lg font-bold text-gray-900">{reward.name}</h3>
              <p className="mt-1 text-[12px] text-gray-500">{offer} · {POINTS.format(cost)} rewards</p>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700" aria-label="Close">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>

        {result ? (
          <div className="space-y-3 px-6 py-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50">
              <svg className="h-6 w-6 text-emerald-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
            </div>
            <p className="text-[13px] text-gray-600">Your coupon is ready — {formatDiscount(result.discount_type, result.discount_value, currency)} on your next order.</p>
            <button
              type="button"
              onClick={copyCode}
              className="mx-auto flex items-center gap-2 rounded-xl border border-dashed border-[#2548AB]/40 bg-[#2548AB]/5 px-4 py-3 text-[16px] font-mono font-bold tracking-widest text-[#2548AB] transition hover:bg-[#2548AB]/10"
            >
              {result.code}
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
            </button>
            <p className="text-[11px] text-gray-500">
              {copied ? 'Copied to clipboard.' : 'Apply this code in the "New order" screen.'}
            </p>
            <div className="pt-2">
              <button type="button" onClick={onClose} className="rounded-xl bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]">
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-4 px-6 py-5">
              <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                <span className="text-[12px] font-medium text-gray-600">Cost</span>
                <span className="text-[16px] font-black text-gray-900">{POINTS.format(cost)} rewards</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#2548AB]/5 px-4 py-3">
                <span className="text-[12px] font-medium text-gray-600">Balance after</span>
                <span className={`text-[16px] font-black ${canAfford ? 'text-[#2548AB]' : 'text-rose-600'}`}>
                  {POINTS.format(Math.max(0, remaining))} rewards
                </span>
              </div>
              {!canAfford && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] text-amber-800">
                  You have {POINTS.format(balance)} rewards. Earn {POINTS.format(cost - balance)} more to redeem this reward.
                </p>
              )}
              {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-gray-100 bg-gray-50/40 px-6 py-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-[12px] font-semibold text-gray-700 transition hover:bg-gray-50">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !canAfford}
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2548AB] px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? 'Creating coupon…' : 'Redeem reward'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RedeemRewardModal;
