import React from 'react';

/**
 * Bare animated spinner glyph — the single source of truth for the
 * `animate-spin` SVG that was otherwise copy-pasted into the customer
 * load states and the driver edit Save button. Size and colour come from
 * `className` (defaults to a 24px brand-blue spinner); when no text colour
 * is supplied it inherits `currentColor`, so it sits correctly on coloured
 * buttons. For the wrapped, message-bearing variants use InlineLoader
 * (in-section) or PageLoader (full-screen).
 */
const SpinnerIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6 text-[#2548AB]' }) => (
  <svg className={`animate-spin ${className}`} fill="none" viewBox="0 0 24 24" aria-hidden="true">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
  </svg>
);

export default SpinnerIcon;
