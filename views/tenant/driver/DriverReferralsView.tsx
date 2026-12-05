import React, { useCallback, useEffect, useState } from 'react';
import {
  fetchDriverReferralInfo,
  fetchDriverReferrals,
  type DriverReferralInfo,
  type DriverReferral,
} from '../../../services/referrals';
import { ReferralStatsRow } from './referrals/components/ReferralStatsRow';
import { ReferralCodeCard } from './referrals/components/ReferralCodeCard';
import { ReferralHistoryTable } from './referrals/components/ReferralHistoryTable';

// NOTE: the referral code/link come ONLY from the backend (info.code / info.link).
// We deliberately do NOT reconstruct a code client-side: the real code is keyed
// off the driver id, which the client can't know, so a guessed code differs from
// the real one and would never attribute when redeemed. While loading, the card
// shows a skeleton instead.

const DriverReferralsView: React.FC = () => {
  const [info, setInfo] = useState<DriverReferralInfo | null>(null);
  const [referrals, setReferrals] = useState<DriverReferral[]>([]);
  const [infoLoading, setInfoLoading] = useState(true);
  const [listLoading, setListLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    let cancelled = false;

    // Clear any prior error so a successful retry drops the banner / error card.
    setError(null);
    setInfoLoading(true);
    fetchDriverReferralInfo()
      .then((r) => { if (!cancelled) setInfo(r); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load referral info'); })
      .finally(() => { if (!cancelled) setInfoLoading(false); });

    setListLoading(true);
    fetchDriverReferrals()
      .then((r) => { if (!cancelled) setReferrals(r); })
      // Don't hide a failed history load behind the empty state — surface a
      // non-blocking error (without clobbering a more important info error).
      .catch(() => { if (!cancelled) setError((prev) => prev ?? 'Could not load your referral history. Try again later.'); })
      .finally(() => { if (!cancelled) setListLoading(false); });

    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const cleanup = load();
    return cleanup;
  }, [load]);

  const code = info?.code ?? '';
  const link = info?.link ?? '';
  const currency = info?.currency ?? 'USD';

  return (
    <div className="dashboard-page space-y-4 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-[18px] font-bold text-gray-900">Referrals</h1>
          <p className="text-[12px] text-gray-500 mt-0.5">Invite drivers and earn rewards when they complete their first delivery.</p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[12px] text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700 font-semibold">Dismiss</button>
        </div>
      )}

      {/* Stats */}
      <ReferralStatsRow
        invited={info?.invited ?? 0}
        completed={info?.completed ?? 0}
        earned={info?.earned ?? 0}
        currency={currency}
        loading={infoLoading}
      />

      {/* Code + history side by side on large screens */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <ReferralCodeCard
            code={code}
            link={link}
            rewardPerDriver={info?.reward_per_driver}
            currency={currency}
            loading={infoLoading}
            error={error}
            onRetry={load}
          />
        </div>
        <div className="lg:col-span-2">
          <ReferralHistoryTable referrals={referrals} loading={listLoading} currency={currency} />
        </div>
      </div>
    </div>
  );
};

export default DriverReferralsView;
