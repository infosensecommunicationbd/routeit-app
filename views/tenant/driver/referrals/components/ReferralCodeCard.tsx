import React, { useEffect, useRef, useState } from 'react';
import { CopyButton } from '../../dashboardHome/components/ReferEarnModal';
import { formatMoney } from '../../../../../utils/money';

interface ReferralCodeCardProps {
  code: string;
  link: string;
  rewardPerDriver?: number;
  currency: string;
  /** While true (or before the code arrives) we show a skeleton and disable
   *  copy/share - we never render a fabricated code. */
  loading?: boolean;
  /** Non-null when the info fetch failed — surfaces an inline retry instead of
   *  a perpetual skeleton. */
  error?: string | null;
  /** Re-runs the info/list fetch. */
  onRetry?: () => void;
}

export const ReferralCodeCard: React.FC<ReferralCodeCardProps> = ({ code, link, rewardPerDriver, currency, loading, error, onRetry }) => {
  const ready = !loading && code.length > 0;
  // Loading finished but no code arrived → the fetch failed. Show a retry
  // affordance rather than skeletons that never resolve.
  const failed = !loading && code.length === 0;
  // On desktop (no Web Share API) the button copies the link — flip to a brief
  // "Link copied" confirmation so the click isn't a silent no-op.
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (copiedTimer.current) clearTimeout(copiedTimer.current); }, []);
  const flashCopied = () => {
    setCopied(true);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (!ready) return;
    const rewardLabel = rewardPerDriver != null ? formatMoney(rewardPerDriver, currency) : 'a bonus';
    const shareData = {
      title: 'Drive with us',
      text: `Join me as a driver and earn ${rewardLabel}! Use my code ${code}.`,
      url: link,
    };
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share(shareData);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
        flashCopied();
      }
    } catch {
      /* cancelled or denied - no-op */
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-[#2548AB]/10 flex items-center justify-center">
          <svg className="w-5 h-5 text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4 2 2 0 010 4zm14 0a2 2 0 110-4 2 2 0 010 4zM5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
          </svg>
        </div>
        <div>
          <h2 className="text-[14px] font-bold text-gray-900">Your referral code</h2>
          {rewardPerDriver != null && (
            <p className="text-[12px] text-gray-500">Earn {formatMoney(rewardPerDriver, currency)} per driver who completes their first delivery</p>
          )}
        </div>
      </div>

      {failed ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center">
          <p className="text-[13px] font-semibold text-gray-700">Couldn't load your referral code</p>
          <p className="mt-1 text-[12px] text-gray-500">{error || 'Something went wrong. Please try again.'}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex items-center justify-center rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
            >
              Try again
            </button>
          )}
        </div>
      ) : (
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Referral code</p>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-3">
              {ready ? (
                <span className="block font-mono text-xl font-bold tracking-wider text-gray-900">{code}</span>
              ) : (
                <span className="block h-7 w-2/3 animate-pulse rounded bg-gray-200" aria-label="Loading referral code" />
              )}
            </div>
            <CopyButton value={code} label="Copy" disabled={!ready} />
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Invite link</p>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
              {ready ? (
                <span className="block truncate text-[12px] text-gray-600">{link}</span>
              ) : (
                <span className="block h-4 w-full animate-pulse rounded bg-gray-200" aria-label="Loading invite link" />
              )}
            </div>
            <CopyButton value={link} label="Copy" disabled={!ready} />
          </div>
        </div>

        <button
          type="button"
          onClick={handleShare}
          disabled={!ready}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2548AB] py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#1e3d8f] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {copied ? (
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
          )}
          {copied ? 'Link copied' : 'Share invite'}
        </button>
      </div>
      )}
    </div>
  );
};
