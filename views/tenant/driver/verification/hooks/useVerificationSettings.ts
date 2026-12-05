import { useEffect, useMemo, useState } from 'react';
import { getAuthSession } from '../../../../../services/auth';
import type { DriverSettingsTab } from '../../settings/types';
import { useDriverSettings } from '../../settings/useDriverSettings';
import { useDriverOnboarding } from '../../system/DriverOnboardingContext';

/*
 * The verification steps collect their data through the very same forms the
 * Settings tabs use, so they drive the same hook. This wires it to the signed-
 * in session (the boilerplate the Settings view otherwise carries) and
 * re-reads the onboarding verdict after every successful save so the rail
 * ticks over the moment a requirement is met. Avatar changes don't post a
 * save banner, so they are picked up from the event the hook fires instead.
 */
export function useVerificationSettings(tab: DriverSettingsTab) {
  const session = useMemo(() => getAuthSession(), []);
  const [sessionUser, setSessionUser] = useState(session?.user);
  const { refresh: refreshOnboarding } = useDriverOnboarding();

  const settings = useDriverSettings({
    activeTab: tab,
    sessionToken: session?.token || '',
    sessionUserName: sessionUser?.name,
    sessionUserEmail: sessionUser?.email,
    sessionUserPhone: sessionUser?.phone,
    onSessionUserUpdate: setSessionUser,
    inVerificationFlow: true,
  });

  const { feedback } = settings;
  useEffect(() => {
    if (feedback) void refreshOnboarding();
  }, [feedback, refreshOnboarding]);

  useEffect(() => {
    const onAvatarChange = () => { void refreshOnboarding(); };
    window.addEventListener('routeit-driver-avatar-updated', onAvatarChange);
    return () => window.removeEventListener('routeit-driver-avatar-updated', onAvatarChange);
  }, [refreshOnboarding]);

  return settings;
}

export default useVerificationSettings;
