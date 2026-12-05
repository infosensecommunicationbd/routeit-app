import React from 'react';

/*
 * Single source of truth for the notification type → icon + color mapping.
 * Used by the header bell dropdown (size="sm") and the full-page notification
 * center (size="lg"). Adding a new event type means adding one row here and
 * both surfaces pick it up; unknown types fall back to a generic bell icon.
 */

type IconSpec = {
  /** Background + text color utility classes for the icon chip. */
  wrap: string;
  /** SVG `d` path for the glyph. */
  path: string;
  strokeWidth?: number;
};

// Named because several types share them: a driver's assignment or offer is
// an order, and a tip is money.
const ORDER_ICON: IconSpec = {
  wrap: 'bg-blue-100 text-blue-600',
  path: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
};

const PAYMENT_ICON: IconSpec = {
  wrap: 'bg-cyan-100 text-cyan-700',
  path: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
};

const ICONS: Record<string, IconSpec> = {
  order: ORDER_ICON,
  // Driver-side rows. The driver bell used to show a locally made "order" row
  // for a new assignment; the server's own row has to look the same rather
  // than fall back to the generic bell.
  order_assigned: ORDER_ICON,
  job_offer: ORDER_ICON,
  // Greyed: the offer is gone, there is nothing left to act on.
  job_offer_withdrawn: { ...ORDER_ICON, wrap: 'bg-gray-100 text-gray-600' },
  'driver.tip_received': PAYMENT_ICON,
  tip_received: PAYMENT_ICON,
  // A chat message: a speech bubble.
  chat_message: {
    wrap: 'bg-indigo-100 text-indigo-600',
    path: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
  },
  delivery: {
    wrap: 'bg-emerald-100 text-emerald-600',
    path: 'M5 13l4 4L19 7',
  },
  payment: PAYMENT_ICON,
  driver: {
    wrap: 'bg-violet-100 text-violet-600',
    path: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  },
  customer_created: {
    wrap: 'bg-indigo-100 text-indigo-600',
    path: 'M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z',
  },
  product_created: {
    // Cube — the catalog item glyph.
    wrap: 'bg-orange-100 text-orange-600',
    path: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
  },
  document_review_required: {
    wrap: 'bg-amber-100 text-amber-600',
    path: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  },
  document_verified: {
    wrap: 'bg-emerald-100 text-emerald-600',
    path: 'M5 13l4 4L19 7',
    strokeWidth: 2.5,
  },
  document_rejected: {
    wrap: 'bg-rose-100 text-rose-600',
    path: 'M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z',
  },
  support: {
    wrap: 'bg-sky-100 text-sky-600',
    path: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 01-4-.83L3 20l1.13-3.39A7.94 7.94 0 013 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
  },
};

const DEFAULT_ICON: IconSpec = {
  wrap: 'bg-gray-100 text-gray-600',
  path: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5',
};

const SIZES = {
  sm: { box: 'h-8 w-8 rounded-lg', svg: 'h-4 w-4' },
  lg: { box: 'h-10 w-10 rounded-xl', svg: 'h-5 w-5' },
} as const;

export const NotificationTypeIcon: React.FC<{ type: string; size?: 'sm' | 'lg' }> = ({ type, size = 'sm' }) => {
  const spec = ICONS[type] ?? DEFAULT_ICON;
  const dims = SIZES[size];
  return (
    <div className={`flex items-center justify-center ${dims.box} ${spec.wrap}`}>
      <svg className={dims.svg} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={spec.strokeWidth ?? 2} d={spec.path} />
      </svg>
    </div>
  );
};

export default NotificationTypeIcon;
