import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { clearAuthSession } from '../../../../services/auth';
import { useDriverOnboarding } from './DriverOnboardingContext';

const SUPPORT_PATH = '/driver/dashboard/support';

/*
 * Audit - Flag banner (auto-block system)
 *   The backend flags a driver whose average rating drops below 3.0 across
 *   at least 3 reviews. The banner tells the driver the flag happened, shows
 *   the reason, and links to support. A suspended driver sees a hard-block
 *   screen instead.
 */

const DriverFlagBanner: React.FC = () => {
  // Shares the onboarding provider's `/driver/me` rather than issuing its own —
  // the banner and the gate need the same payload on the same page load.
  const { profile } = useDriverOnboarding();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const onSupportPage = pathname === SUPPORT_PATH || pathname.startsWith(`${SUPPORT_PATH}/`);
  const signOut = () => {
    clearAuthSession();
    navigate('/driver/login', { replace: true });
  };

  if (!profile) return null;

  if (profile.is_suspended) {
    // Support is the one page a suspended driver can still use (to appeal), so
    // on it the full-screen block gives way to a slim bar and the page shows.
    if (onSupportPage) {
      return (
        <div className="fixed inset-x-0 top-0 z-[70] flex flex-wrap items-center justify-between gap-2 bg-rose-700 px-4 py-2 text-[12px] text-white">
          <span className="font-semibold">Account suspended — you can still contact support.</span>
          <button type="button" onClick={signOut} className="rounded-md bg-white/15 px-3 py-1 font-semibold hover:bg-white/25">
            Sign out
          </button>
        </div>
      );
    }
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-rose-900/90 backdrop-blur-sm p-6">
        <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center">
          <svg className="mx-auto w-12 h-12 text-rose-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="mt-4 text-[16px] font-bold text-gray-900">Account suspended</h2>
          <p className="mt-2 text-[12px] text-gray-600">
            Your account has been suspended by the operations team. New jobs will not be routed to you until the suspension is lifted.
          </p>
          {profile.flag_reason && (
            <p className="mt-2 text-[12px] font-medium text-gray-800">{profile.flag_reason}</p>
          )}
          <p className="mt-4 text-[11px] text-gray-500">
            Contact support to appeal.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link
              to={SUPPORT_PATH}
              className="rounded-lg bg-[#2548AB] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#1e3d8f]"
            >
              Contact support
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="rounded-lg border border-gray-200 px-4 py-2 text-[12px] font-semibold text-gray-700 hover:bg-gray-50"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile.is_flagged) {
    return (
      <div className="mx-4 mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3">
        <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-amber-900">Account under review</p>
          <p className="text-[11px] text-amber-800 mt-0.5">
            {profile.flag_reason ?? 'Your recent reviews triggered an automatic review. Your account is still active while the operations team investigates.'}
          </p>
        </div>
      </div>
    );
  }

  return null;
};

export default DriverFlagBanner;
