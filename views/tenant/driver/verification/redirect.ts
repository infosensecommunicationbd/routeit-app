import { DRIVER_VERIFY_PATH } from '../system/DriverOnboardingContext';
import { VERIFICATION_STEPS } from './constants';

/**
 * Where a locked driver should land when they asked for a dashboard URL.
 * Deep links into Settings (a "document rejected" notification opens
 * `/driver/dashboard/settings?tab=vehicle`) keep their intent by resolving the
 * tab to the verification step that collects it; everything else goes to the
 * flow's index, which picks the first outstanding step.
 */
export const verifyPathForDashboardRequest = (pathname: string, search: string): string => {
  if (pathname === '/driver/dashboard/settings' || pathname === '/driver/dashboard/profile') {
    const tab = new URLSearchParams(search).get('tab') ?? (pathname.endsWith('/profile') ? 'profile' : null);
    const step = tab ? VERIFICATION_STEPS.find((s) => s.tabs.includes(tab)) : undefined;
    if (step) return step.path;
  }
  if (pathname === '/driver/dashboard/support') return `${DRIVER_VERIFY_PATH}/support`;
  return DRIVER_VERIFY_PATH;
};
