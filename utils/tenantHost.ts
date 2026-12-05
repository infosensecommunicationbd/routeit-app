const ROOT_DOMAIN = (import.meta.env.VITE_ROUTEIT_ROOT_DOMAIN || 'routeit.live').toLowerCase();
const LOCAL_DOMAINS = ['localhost', '127.0.0.1'];

// Platform-owned preview/staging hosts, treated as the main domain —
// mirrors PLATFORM_DOMAINS in services/tenant.ts (detectDomain).
const PLATFORM_HOSTS = [
  'routeit-main.vercel.app',
  'routeit-staging.vercel.app',
  'routeit-two.vercel.app',
];

const RESERVED_HOSTS = new Set([
  ROOT_DOMAIN,
  `www.${ROOT_DOMAIN}`,
  ...LOCAL_DOMAINS,
  ...PLATFORM_HOSTS,
]);

export function getTenantDomainFromHost(hostname?: string): string | null {
  const host = (hostname || (typeof window !== 'undefined' ? window.location.hostname : '')).toLowerCase().trim();

  if (!host || RESERVED_HOSTS.has(host)) {
    return null;
  }

  if (host.endsWith(`.${ROOT_DOMAIN}`)) {
    return host;
  }

  // Support local tenant subdomains (e.g., merchant-name.localhost)
  for (const localDomain of LOCAL_DOMAINS) {
    if (host.endsWith(`.${localDomain}`)) {
      const subdomain = host.replace(`.${localDomain}`, '');
      return `${subdomain}.${ROOT_DOMAIN}`;
    }
  }

  // A merchant's own custom domain (e.g., orders.theirbrand.com) pointed at
  // the platform: the host itself is the tenant address. The API resolves
  // it only while the domain is an ACTIVE white-label domain — a hostname
  // nobody has proven resolves to no tenant and the config fetch fails, so
  // returning the host here cannot route anyone to the wrong merchant.
  // (detectDomain in services/tenant.ts classifies hosts the same way for
  // routing; this helper feeds the pages that fetch the tenant config.)
  return host;
}

export function isTenantSubdomainHost(hostname?: string): boolean {
  return getTenantDomainFromHost(hostname) !== null;
}

export function getTenantSlug(hostname?: string): string {
  const domain = getTenantDomainFromHost(hostname);

  if (!domain) {
    return 'merchant';
  }

  return domain.replace(`.${ROOT_DOMAIN}`, '');
}
