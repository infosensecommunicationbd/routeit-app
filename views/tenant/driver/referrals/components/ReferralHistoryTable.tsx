import React from 'react';
import type { DriverReferral } from '../../../../../services/referrals';
import { referralStatusTone } from '../../../../../services/referralStatus';
import { formatInMerchantTz } from '../../../../../utils/date';
import { formatMoney } from '../../../../../utils/money';

// Driver-facing labels (the merchant tab uses its own wording). 'pending' means
// the reward is waiting on the invited driver's FIRST delivery, not on anyone's
// approval - the label says so explicitly to avoid that confusion.
const DRIVER_STATUS_LABELS: Record<string, string> = {
  pending:   'Awaiting first delivery',
  completed: 'Completed',
  rewarded:  'Rewarded',
};

const statusLabel = (status: string): string => DRIVER_STATUS_LABELS[status] ?? DRIVER_STATUS_LABELS.pending;

const PENDING_HINT = 'Reward is added automatically once they complete their first delivery.';

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  return formatInMerchantTz(iso, { month: 'short', day: 'numeric', year: 'numeric' }) || '-';
}

interface ReferralHistoryTableProps {
  referrals: DriverReferral[];
  loading: boolean;
  currency: string;
}

export const ReferralHistoryTable: React.FC<ReferralHistoryTableProps> = ({ referrals, loading, currency }) => {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-lg bg-gray-100 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (referrals.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-10 flex flex-col items-center justify-center text-center">
        <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-3">
          <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4 2 2 0 010 4zm14 0a2 2 0 110-4 2 2 0 010 4zM5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
          </svg>
        </div>
        <p className="text-[13px] font-semibold text-gray-700">No referrals yet</p>
        <p className="text-[12px] text-gray-400 mt-1">Share your code to get started - you'll see your invited drivers here.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h3 className="text-[13px] font-bold text-gray-900">Referral history</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">{referrals.length} driver{referrals.length === 1 ? '' : 's'} invited</p>
      </div>

      {/* Desktop table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              {['Referred driver', 'Joined', 'First delivery', 'Status', 'Reward'].map((h) => (
                <th key={h} className="px-5 py-3 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {referrals.map((r) => {
              const tone = referralStatusTone(r.status);
              return (
                <tr key={r.id} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-5 py-3.5 text-[13px] font-semibold text-gray-900">{r.referred_name}</td>
                  <td className="px-5 py-3.5 text-[12px] text-gray-500">{formatDate(r.invited_at)}</td>
                  <td className="px-5 py-3.5 text-[12px] text-gray-500">{formatDate(r.completed_at)}</td>
                  <td className="px-5 py-3.5">
                    <span
                      title={r.status === 'pending' ? PENDING_HINT : undefined}
                      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone.text} ${tone.bg} ${tone.border}`}
                    >
                      {statusLabel(r.status)}
                    </span>
                  </td>
                  {/* Emerald only once the reward is actually paid (rewarded);
                      a still-promised reward stays neutral. */}
                  <td className={`px-5 py-3.5 text-[12px] font-semibold ${r.status === 'rewarded' ? 'text-emerald-600' : 'text-gray-900'}`}>
                    {r.reward_amount > 0 ? formatMoney(r.reward_amount, currency) : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="sm:hidden divide-y divide-gray-100">
        {referrals.map((r) => {
          const tone = referralStatusTone(r.status);
          return (
            <div key={r.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-gray-900 truncate">{r.referred_name}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">Joined {formatDate(r.invited_at)}</p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span
                  title={r.status === 'pending' ? PENDING_HINT : undefined}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold text-right ${tone.text} ${tone.bg} ${tone.border}`}
                >
                  {statusLabel(r.status)}
                </span>
                {/* Emerald only once the reward is actually paid; a promised but
                    unpaid reward stays neutral (matches the desktop column). */}
                {r.reward_amount > 0 && (
                  <span className={`text-[11px] font-bold ${r.status === 'rewarded' ? 'text-emerald-600' : 'text-gray-500'}`}>
                    {formatMoney(r.reward_amount, currency)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Reassure the referrer the reward isn't waiting on anyone's approval. */}
      <p className="px-5 py-3 border-t border-gray-100 text-[11px] text-gray-400">
        Rewards are added automatically once your invited driver completes their first delivery - no approval needed.
      </p>
    </div>
  );
};
