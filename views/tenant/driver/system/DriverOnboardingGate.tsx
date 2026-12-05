import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useDriverOnboarding } from './DriverOnboardingContext';
import { verifyPathForDashboardRequest } from '../verification/redirect';

/*
 * Route-level half of the driver gate.
 *
 * The driver module is split in two: the verification flow (`/driver/verify`)
 * and the full dashboard (`/driver/dashboard`). A driver whose onboarding is
 * incomplete only ever sees the former — every dashboard URL redirects there —
 * and a verified driver asking for the verification flow is sent back to the
 * dashboard, so the two can't be open at the same time and the browser URL
 * always matches what's on screen.
 *
 * Redirect rather than a blocking screen so the back button behaves.
 */
interface Props {
  /** Which half of the module this gate protects. */
  requires: 'complete' | 'incomplete';
}

const DriverOnboardingGate: React.FC<Props> = ({ requires }) => {
  const { locked, loading } = useDriverOnboarding();
  const location = useLocation();

  // Never decide on a guess — in EITHER direction. Rendering the page while
  // the verdict was in flight flashed the full dashboard at a locked driver
  // and then yanked it away; showing a placeholder for the one in-flight
  // `/driver/me` is the honest version of "we don't know yet".
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f9ff] p-8" role="status" aria-live="polite">
        <span className="text-[12px] text-gray-500">Checking your account…</span>
      </div>
    );
  }

  if (requires === 'complete' && locked) {
    return <Navigate to={verifyPathForDashboardRequest(location.pathname, location.search)} replace />;
  }
  if (requires === 'incomplete' && !locked) {
    return <Navigate to="/driver/dashboard" replace />;
  }
  return <Outlet />;
};

export default DriverOnboardingGate;
