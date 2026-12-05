import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAuthSession } from '../../../services/auth';
import { useDarkMode } from '../../../utils/dashboardDarkMode';
import { ActivityLogSection } from './components/ActivityLogSection';

/**
 * Dedicated Activity log page. Split out of the profile settings stack so the
 * (potentially long) event history doesn't overload that page — the profile
 * rail's "Activity log" item now routes here instead of scrolling to a section.
 */
const ActivityLogView: React.FC = () => {
  const navigate = useNavigate();
  // Mirror the merchant module's scoped dark-mode preference while on this page
  // (kept in sync via the shared hook; this page has no toggle UI of its own).
  const darkModeUserId = useMemo(() => getAuthSession()?.user?.id ?? null, []);
  useDarkMode({ module: 'merchant', userId: darkModeUserId });

  return (
    <div className="space-y-5 p-5">
      {/* Page header with a back link to profile settings. */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/dashboard/profile')}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/30"
          aria-label="Back to profile settings"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </button>
        <div>
          <h1 className="text-[18px] font-bold text-gray-900">Activity log</h1>
          <p className="text-[12px] text-gray-500 mt-0.5">Review sign-ins and account changes on your account</p>
        </div>
      </div>

      <ActivityLogSection fullHeight />
    </div>
  );
};

export default ActivityLogView;
