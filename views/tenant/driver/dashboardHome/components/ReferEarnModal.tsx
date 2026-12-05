import React, { useEffect, useState } from 'react';
import { GiftIcon } from '../shared/icons';
import { formatUsd } from '../../../../../utils/money';

// NOTE: there is intentionally NO client-side code generator here. The
// referral code is authoritative ONLY from the backend (it is keyed off the
// driver id, which the client cannot know - a fabricated code used the user id
// and produced a DIFFERENT, non-existent code, so anyone copying it during
// load got a dead code that could never be attributed). While the code is
// loading we show a skeleton and disable copy/share instead of guessing.

const CopyIcon: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
  </svg>
);
const CheckIcon: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

export const CopyButton: React.FC<{ value: string; label?: string; disabled?: boolean }> = ({ value, label = 'Copy', disabled = false }) => {
  const [copied, setCopied] = useState(false);
  const isDisabled = disabled || !value;
  const handleCopy = async () => {
    if (isDisabled) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* clipboard denied - silent */
    }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={isDisabled}
      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
        copied
          ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
          : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
      }`}
    >
      {copied ? <><CheckIcon /> Copied</> : <><CopyIcon /> {label}</>}
    </button>
  );
};

export const ReferEarnModal: React.FC<{
  open: boolean;
  onClose: () => void;
  /** Real code + link from the API. Until they arrive the modal shows a
   *  skeleton - it never fabricates a code. */
  code?: string;
  link?: string;
  invited?: number;
  rewardPerDriver?: number;
}> = ({ open, onClose, code: apiCode, link: apiLink, invited = 0, rewardPerDriver }) => {
  const code = apiCode ?? '';
  const link = apiLink ?? '';
  const ready = code.length > 0;
  // Desktop (no Web Share API) falls back to copying the link — flip the button
  // to a brief "Link copied" confirmation so it isn't a silent no-op.
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const rewardLabel = rewardPerDriver != null ? formatUsd(rewardPerDriver) : 'a bonus';

  const handleShare = async () => {
    if (!ready) return;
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
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* user cancelled or clipboard denied - no-op */
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Refer and earn"
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative overflow-hidden bg-brand-gradient px-6 py-5 text-white">
          <div className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="relative flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <GiftIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Refer &amp; earn</h3>
              <p className="text-[12px] text-white/85">Invite drivers, you both win 🎉</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-[13px] leading-relaxed text-gray-600">
            Share your referral code. Earn <span className="font-bold text-gray-900">{rewardLabel}</span> for every driver who joins with it and completes their first delivery - they get a reward too.
          </p>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Your referral code</p>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-3.5 py-2.5">
                {ready ? (
                  <span className="block truncate font-mono text-lg font-bold tracking-wider text-gray-900">{code}</span>
                ) : (
                  <span className="block h-6 w-2/3 animate-pulse rounded bg-gray-200" aria-label="Loading referral code" />
                )}
              </div>
              <CopyButton value={code} label="Copy" disabled={!ready} />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Invite link</p>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5">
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

        <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4">
          <p className="text-[11px] text-gray-500">
            {invited > 0 ? `${invited} driver${invited === 1 ? '' : 's'} invited so far` : 'Be the first to invite a driver'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-4 py-1.5 text-[12px] font-semibold text-gray-700 transition-colors hover:bg-gray-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReferEarnModal;
