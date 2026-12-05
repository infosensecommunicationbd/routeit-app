import { useEffect, useState } from 'react';
import { fetchPlatformGoogleMapsKeyIsSet } from '../../../../services/mapProviderStore';

/**
 * Whether Google Maps is switched on for the whole platform.
 *
 *   true  — the platform key is set; picking Google Maps reaches the web and
 *           both mobile apps.
 *   false — it is not; the mobile apps will keep drawing OpenStreetMap even if
 *           the merchant picks Google Maps here.
 *   null  — not known yet, or the check failed. Callers show nothing rather
 *           than warn about something they could not confirm.
 */
export function usePlatformGoogleMapsStatus(): boolean | null {
  const [isSet, setIsSet] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchPlatformGoogleMapsKeyIsSet().then((result) => {
      if (!cancelled) setIsSet(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return isSet;
}
