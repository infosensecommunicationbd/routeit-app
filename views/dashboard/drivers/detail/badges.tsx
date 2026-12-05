import React from 'react';
import type { ApiDriverActivityEvent } from '../../../../services/drivers';

const ACTIVITY_ICON_PATHS: Record<string, { bg: string; path: React.ReactNode }> = {
  delivery_completed: {
    bg: 'bg-emerald-100 text-emerald-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />,
  },
  order_assigned: {
    bg: 'bg-violet-100 text-violet-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />,
  },
  status_changed: {
    bg: 'bg-blue-100 text-blue-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />,
  },
  zone_entered: {
    bg: 'bg-amber-100 text-amber-600',
    path: (
      <>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
      </>
    ),
  },
  break_started: {
    bg: 'bg-orange-100 text-orange-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />,
  },
  shift_started: {
    bg: 'bg-teal-100 text-teal-600',
    path: (
      <>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </>
    ),
  },
  // Staff decisions. Kept visually distinct from the driver's own activity —
  // shield for the account gate, car for the vehicle, document for paperwork.
  verification: {
    bg: 'bg-emerald-100 text-emerald-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.031 9-11.622 0-1.042-.133-2.052-.382-3.016z" />,
  },
  vehicle_review: {
    bg: 'bg-indigo-100 text-indigo-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 17h14M5 17a2 2 0 01-2-2v-3a1 1 0 011-1h1l2-4h10l2 4h1a1 1 0 011 1v3a2 2 0 01-2 2M5 17a2 2 0 002 2h1a2 2 0 002-2M14 17a2 2 0 002 2h1a2 2 0 002-2" />,
  },
  document_review: {
    bg: 'bg-sky-100 text-sky-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />,
  },
  suspension: {
    bg: 'bg-rose-100 text-rose-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />,
  },
  flag: {
    bg: 'bg-amber-100 text-amber-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 2H21l-3 6 3 6h-8.5l-1-2H5a2 2 0 00-2 2z" />,
  },
  branch: {
    bg: 'bg-violet-100 text-violet-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />,
  },
  details_updated: {
    bg: 'bg-gray-100 text-gray-600',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />,
  },
};

export const ActivityIcon: React.FC<{ type: ApiDriverActivityEvent['type'] }> = ({ type }) => {
  const cfg = ACTIVITY_ICON_PATHS[type] ?? ACTIVITY_ICON_PATHS.status_changed;
  return (
    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${cfg.bg}`}>
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        {cfg.path}
      </svg>
    </div>
  );
};
