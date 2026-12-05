import React, { useEffect, useMemo } from 'react';
import { Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { clearAuthSession, getAuthSession } from '../../../../services/auth';
import EmailVerificationBanner from '../../../../components/common/EmailVerificationBanner';
import { RouteErrorBoundary } from '../../../../components/common/RouteErrorBoundary';
import { useDriverCompanyBrand } from '../hooks/useDriverCompanyBrand';
import { useDriverOnboarding } from '../system/DriverOnboardingContext';
import VerificationHeader from './components/VerificationHeader';
import VerificationRail from './components/VerificationRail';
import { VERIFICATION_POLL_MS, VERIFICATION_STEPS } from './constants';
import { groupRequirements } from './helpers';
import type { VerificationStepId, VerificationStepState } from './types';

/*
 * The only shell a driver sees until the merchant verifies them.
 *
 * Nothing operational lives here — no deliveries, dispatch, earnings, duty
 * toggle, search or bell — just the requirements the backend gate checks,
 * each collected through the same form the Settings tab will use later, and
 * a way to ask for help. The route gate (`requires="incomplete"`) hands over
 * to the dashboard the moment the verdict flips.
 */

export interface VerificationOutletContext {
  steps: VerificationStepState[];
}

export const useVerificationSteps = (): VerificationOutletContext => useOutletContext<VerificationOutletContext>();

const DriverVerificationLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { onboarding, refresh } = useDriverOnboarding();
  const { companyBrand, isCompanyLogoBroken, onLogoError } = useDriverCompanyBrand();

  const session = useMemo(() => getAuthSession(), []);
  const driverName = session?.user?.name || 'Driver';
  const driverContact = session?.user?.email || session?.user?.phone || '';

  const steps = useMemo(() => groupRequirements(onboarding), [onboarding]);
  const activeStep: VerificationStepId | null =
    VERIFICATION_STEPS.find((s) => location.pathname === s.path || location.pathname.startsWith(`${s.path}/`))?.id ?? null;

  // The merchant's decision lands on their side; poll for it so the driver
  // is taken into the app without having to reload or sign in again.
  useEffect(() => {
    const id = setInterval(() => { void refresh(); }, VERIFICATION_POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  const outletContext: VerificationOutletContext = { steps };

  return (
    <div className="dashboard-shell dashboard-density-cozy flex min-h-screen flex-col bg-[#f6f9ff] text-gray-900">
      <VerificationHeader
        companyBrand={companyBrand}
        isCompanyLogoBroken={isCompanyLogoBroken}
        onLogoError={onLogoError}
        driverName={driverName}
        driverContact={driverContact}
        onSignOut={() => { clearAuthSession(); navigate('/driver/login'); }}
      />
      <EmailVerificationBanner context="tenant" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 lg:py-8">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <aside className="lg:col-span-4 lg:sticky lg:top-6 xl:col-span-3">
            <VerificationRail onboarding={onboarding} steps={steps} activeStep={activeStep} />
          </aside>
          <div className="min-w-0 lg:col-span-8 xl:col-span-9">
            <RouteErrorBoundary>
              <Outlet context={outletContext} />
            </RouteErrorBoundary>
          </div>
        </div>
      </main>
    </div>
  );
};

export default DriverVerificationLayout;
