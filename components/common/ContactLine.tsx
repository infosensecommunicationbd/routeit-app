import React from 'react';
import CopyButton from './CopyButton';

// Contact-method icon paths (phone handset / envelope) — shared so every
// contact row (customer + driver, on the deliveries card and detail panel)
// reads the same visual language.
const CONTACT_ICON_PATH: Record<'phone' | 'email', string> = {
  phone: 'M3 5a2 2 0 012-2h3.28a2 2 0 011.9 1.37l1.12 3.35a2 2 0 01-.45 2.05l-1.5 1.5a16 16 0 006.36 6.36l1.5-1.5a2 2 0 012.05-.45l3.35 1.12A2 2 0 0121 15.72V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z',
  email: 'M3 7l9 6 9-6m-18 0a2 2 0 012-2h14a2 2 0 012 2m-18 0v10a2 2 0 002 2h14a2 2 0 002-2V7',
};

/**
 * One contact row: a tel:/mailto: link (icon + value) plus a copy button.
 * Clicking the value dials/opens mail; the copy button lifts just the value
 * to the clipboard. Shared by the customer and driver rows on the deliveries
 * card and detail panel. Both the link and the copy button stop propagation so
 * a click never triggers an enclosing clickable card row.
 */
const ContactLine: React.FC<{ kind: 'phone' | 'email'; value: string }> = ({ kind, value }) => (
  <div className="flex items-center gap-1">
    <a
      href={`${kind === 'phone' ? 'tel' : 'mailto'}:${value}`}
      onClick={(e) => e.stopPropagation()}
      className="flex items-center gap-1.5 min-w-0 text-[11px] text-gray-500 hover:text-[#2548AB] transition-colors"
    >
      <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d={CONTACT_ICON_PATH[kind]} />
      </svg>
      <span className="min-w-0 truncate">{value}</span>
    </a>
    <CopyButton value={value} label={kind === 'phone' ? 'Copy phone number' : 'Copy email address'} />
  </div>
);

export default ContactLine;
