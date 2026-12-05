import React from 'react';

/**
 * Small Verified / Unverified pill for a single contact channel (email or
 * phone). Single source of truth so the customer detail Contact section and the
 * customer edit form render the exact same badge. The overall customer
 * "Verified" hero badge is a different, aggregate signal — this one is
 * per-channel.
 */
const VerificationPill: React.FC<{ verified: boolean; className?: string }> = ({ verified, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${
      verified
        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
        : 'text-amber-700 bg-amber-50 border-amber-200'
    } ${className}`}
  >
    {verified ? (
      <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
    ) : (
      <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>
    )}
    {verified ? 'Verified' : 'Unverified'}
  </span>
);

export default VerificationPill;
