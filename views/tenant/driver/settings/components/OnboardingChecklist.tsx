import React from 'react';
import type { DriverOnboarding, DriverOnboardingRequirement } from '../../../../../services/driverApp';

/*
 * The one screen a gated driver can act on. Lists exactly what's still
 * required, in the order the backend evaluates it, with a jump to the tab that
 * fixes each item.
 *
 * Deliberately distinguishes "you need to do this" from "we're reviewing" —
 * merchant approval is a requirement the driver cannot action, and showing it
 * as an unticked to-do makes a complete submission look like a mistake.
 */

interface Props {
  onboarding: DriverOnboarding;
  onGoToTab: (tab: string) => void;
}

const TickIcon: React.FC = () => (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

/** Names what the driver still owes, for the review row's copy: up to two
 *  labels then a "+N more" tail, so the line stays one sentence. */
const summarizeOutstanding = (labels: string[]): string => {
  const lower = labels.map((l) => l.charAt(0).toLowerCase() + l.slice(1));
  if (lower.length === 1) return lower[0];
  if (lower.length === 2) return `${lower[0]} and ${lower[1]}`;
  return `${lower[0]}, ${lower[1]} and ${lower.length - 2} more`;
};

const Row: React.FC<{
  item: DriverOnboardingRequirement;
  onGoToTab: (tab: string) => void;
  /** The driver's own requirements that are still outstanding. Merchant review
   *  hasn't started while this is non-empty — saying "nothing for you to do"
   *  then told a driver who had submitted nothing that they were done. */
  outstandingOwn: string[];
}> = ({ item, onGoToTab, outstandingOwn }) => {
  // An unmet requirement the driver can't action reads as "in progress" — but
  // only once their own part is actually in. Before that it's not under review
  // at all, it's queued behind their own to-do list.
  const waiting = !item.done && item.blocked_by_review && outstandingOwn.length === 0;
  const queued = !item.done && item.blocked_by_review && outstandingOwn.length > 0;

  return (
    <li className="flex items-start gap-3 py-2.5">
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
          item.done
            ? 'border-emerald-200 bg-emerald-500 text-white'
            : waiting
            ? 'border-amber-300 bg-amber-50 text-amber-600'
            : 'border-gray-300 bg-white text-transparent'
        }`}
        aria-hidden="true"
      >
        {item.done ? <TickIcon /> : waiting ? <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" /> : null}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-[12px] font-semibold ${item.done ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
          {item.label}
        </p>
        {!item.done && (
          <p className="mt-0.5 text-[11px] text-gray-500">
            {waiting
              ? 'Submitted — the merchant is reviewing. Nothing for you to do.'
              : queued
              ? `Starts once you've added ${summarizeOutstanding(outstandingOwn)}.`
              : item.description}
          </p>
        )}
      </div>
      {!item.done && !waiting && !queued && (
        <button
          type="button"
          onClick={() => onGoToTab(item.tab)}
          className="shrink-0 rounded-lg border border-[#2548AB]/30 px-2.5 py-1 text-[11px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/5"
        >
          Finish this step
        </button>
      )}
    </li>
  );
};

const OnboardingChecklist: React.FC<Props> = ({ onboarding, onGoToTab }) => {
  const { complete, awaiting_review: awaitingReview, completed_count: done, total_count: total, requirements } = onboarding;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  // Everything still outstanding that the driver can actually action. Drives
  // the merchant-review row's copy so it never claims a review is under way
  // before the driver has submitted anything.
  const outstandingOwn = requirements.filter((r) => !r.done && !r.blocked_by_review).map((r) => r.label);

  if (complete) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white">
            <TickIcon />
          </span>
          <div>
            <p className="text-[13px] font-semibold text-emerald-900">You're all set</p>
            <p className="text-[11px] text-emerald-800">Your account is fully verified and every part of the app is unlocked.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-xl border shadow-sm ${awaitingReview ? 'border-amber-200 bg-white' : 'border-[#2548AB]/20 bg-white'}`}>
      <div className={`px-5 py-4 ${awaitingReview ? 'bg-amber-50' : 'bg-[#2548AB]/5'}`}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold text-gray-900">
              {awaitingReview ? 'Waiting on the merchant' : 'Finish setting up your account'}
            </h3>
            <p className="mt-0.5 text-[11px] text-gray-600">
              {awaitingReview
                ? "You've submitted everything. The merchant reviews your vehicle and documents — usually within 24 hours — and the rest of the app unlocks automatically."
                : 'Deliveries, dispatch and earnings stay locked until these are done. Each item links to where you complete it.'}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-700 tabular-nums">
            {done}/{total}
          </span>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white">
          <div
            className={`h-full rounded-full transition-all duration-500 ${awaitingReview ? 'bg-amber-400' : 'bg-[#2548AB]'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
      <ul className="divide-y divide-gray-100 px-5 py-1">
        {requirements.map((item) => (
          <Row key={item.key} item={item} onGoToTab={onGoToTab} outstandingOwn={outstandingOwn} />
        ))}
      </ul>
    </div>
  );
};

export default OnboardingChecklist;
