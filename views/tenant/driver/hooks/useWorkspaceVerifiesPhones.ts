import { useEffect, useState } from 'react';
import { getAuthSession } from '../../../../services/auth';
import { fetchTenantAuthConfig } from '../../../../services/tenant';

/*
 * Can this workspace verify a phone number at all — is an OTP channel set up
 * (tenant auth config `otp_enabled`)? Without one, an "Unverified" pill beside
 * the driver's phone is a state they can never change, so it is hidden.
 * Null until the config has loaded.
 */
export function useWorkspaceVerifiesPhones(): boolean | null {
  const [verifiesPhones, setVerifiesPhones] = useState<boolean | null>(null);

  useEffect(() => {
    const tenantDomain = getAuthSession()?.tenant?.domain;
    if (!tenantDomain) return;
    let cancelled = false;
    fetchTenantAuthConfig(tenantDomain)
      .then((cfg) => { if (!cancelled) setVerifiesPhones(!!cfg.otp_enabled); })
      .catch(() => { /* unknown — the pill stays hidden */ });
    return () => { cancelled = true; };
  }, []);

  return verifiesPhones;
}

/**
 * The phone pill to show: "Verified" whenever the number is verified,
 * "Unverified" only where the workspace can actually verify it, else none.
 */
export function phonePillState(phoneVerified: boolean | null, workspaceVerifiesPhones: boolean | null): boolean | null {
  if (phoneVerified === true) return true;
  if (phoneVerified === false && workspaceVerifiesPhones === true) return false;
  return null;
}
