import React from 'react';
import { formatDate } from './formatters';

/**
 * Account-flagged notice for the driver detail page — the merchant-side
 * mirror of the amber banner the driver sees in their own portal
 * (DriverFlagBanner), so both sides know the account is under review.
 * The flag is set automatically when the driver's rating drops below 3.0.
 */
const FlagBanner: React.FC<{ reason?: string | null; flaggedAt?: string | null }> = ({ reason, flaggedAt }) => {
  const flaggedDate = flaggedAt ? new Date(flaggedAt) : null;
  const flaggedLabel = flaggedDate && !Number.isNaN(flaggedDate.getTime()) ? formatDate(flaggedDate) : null;
  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3">
      <svg className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      </svg>
      <div className="min-w-0">
        <p className="text-[12px] font-semibold text-amber-900">
          Account flagged{flaggedLabel ? ` since ${flaggedLabel}` : ''}
        </p>
        <p className="text-[11px] text-amber-800 mt-0.5">
          {reason?.trim() || 'This driver is flagged for review.'} The driver sees the same notice in their portal.
        </p>
      </div>
    </div>
  );
};

export default FlagBanner;
