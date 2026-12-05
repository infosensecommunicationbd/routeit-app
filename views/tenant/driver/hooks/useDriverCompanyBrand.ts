import { useEffect, useMemo, useState } from 'react';
import { getAuthSession } from '../../../../services/auth';
import { fetchTenantAuthConfig } from '../../../../services/tenant';
import { resolveMerchantLogoUrl } from '../../../../services/settings';

/*
 * The merchant's logo + name for the driver-side chrome (dashboard sidebar and
 * the verification shell). Seeds from the auth session so the name paints on
 * first render, then upgrades to the tenant's configured logo.
 */

export interface DriverCompanyBrand {
  logoUrl: string;
  companyName: string;
}

export function useDriverCompanyBrand(): {
  companyBrand: DriverCompanyBrand;
  isCompanyLogoBroken: boolean;
  onLogoError: () => void;
} {
  const session = useMemo(() => getAuthSession(), []);
  const tenantDomain = session?.tenant?.domain || '';
  const tenantName = session?.tenant?.name || '';
  const [companyBrand, setCompanyBrand] = useState<DriverCompanyBrand>({ logoUrl: '', companyName: tenantName });
  const [isCompanyLogoBroken, setIsCompanyLogoBroken] = useState(false);

  useEffect(() => {
    if (!tenantDomain) return;
    let cancelled = false;
    fetchTenantAuthConfig(tenantDomain)
      .then((cfg) => {
        if (cancelled) return;
        setCompanyBrand({
          logoUrl: resolveMerchantLogoUrl(cfg.logo_url) || '',
          companyName: cfg.tenant_name || tenantName,
        });
        setIsCompanyLogoBroken(false);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [tenantDomain, tenantName]);

  return { companyBrand, isCompanyLogoBroken, onLogoError: () => setIsCompanyLogoBroken(true) };
}

export default useDriverCompanyBrand;
