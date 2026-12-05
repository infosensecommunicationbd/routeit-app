import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const MAIN_DOMAIN = 'routeit.live';
const LOCAL_DOMAINS = ['localhost', '127.0.0.1'];
// Vercel preview/staging URLs that should be treated as the main platform domain
const PLATFORM_DOMAINS = [
  'routeit-main.vercel.app',
  'routeit-staging.vercel.app',
  'routeit-two.vercel.app',
];

export interface DomainInfo {
  isMainDomain: boolean;
  isTenantDomain: boolean;
  tenantSubdomain: string | null;
  fullHost: string;
}

export function detectDomain(): DomainInfo {
  const hostname = window.location.hostname.toLowerCase();

  // Check for local tenant subdomains (e.g., merchant-name.localhost)
  // Maps to production domain for API requests (merchant-name.routeit.live)
  for (const localDomain of LOCAL_DOMAINS) {
    if (hostname.endsWith(`.${localDomain}`) && hostname !== localDomain) {
      const subdomain = hostname.replace(`.${localDomain}`, '');
      return { isMainDomain: false, isTenantDomain: true, tenantSubdomain: subdomain, fullHost: `${subdomain}.${MAIN_DOMAIN}` };
    }
  }

  if (LOCAL_DOMAINS.includes(hostname) || PLATFORM_DOMAINS.includes(hostname)) {
    return { isMainDomain: true, isTenantDomain: false, tenantSubdomain: null, fullHost: hostname };
  }

  if (hostname === MAIN_DOMAIN || hostname === `www.${MAIN_DOMAIN}`) {
    return { isMainDomain: true, isTenantDomain: false, tenantSubdomain: null, fullHost: hostname };
  }

  if (hostname.endsWith(`.${MAIN_DOMAIN}`)) {
    const subdomain = hostname.replace(`.${MAIN_DOMAIN}`, '');
    return { isMainDomain: false, isTenantDomain: true, tenantSubdomain: subdomain, fullHost: hostname };
  }

  // Custom domain treated as tenant
  return { isMainDomain: false, isTenantDomain: true, tenantSubdomain: null, fullHost: hostname };
}

/**
 * The merchant's white-label branding, as the API resolves it against their
 * plan. An unentitled merchant gets the Routeit defaults here, so readers
 * apply it unconditionally — see `utils/tenantBranding.ts`.
 */
export interface TenantBranding {
  /** The merchant's business name — the API resolves the retired
   *  portal-name override away, so this is always the business name. */
  portal_name: string | null;
  /** `#rrggbb`, the Routeit blue when the merchant has none applied. */
  primary_color: string;
  accent_color: string;
  favicon_url: string | null;
  /** The merchant's own sign-in / portal-home photo; null keeps the stock image. */
  hero_image_url: string | null;
  /** Drop the Routeit marks from customer-facing chrome. */
  hide_routeit_branding: boolean;
  support_email: string | null;
  support_url: string | null;
}

export interface TenantAuthConfig {
  tenant_name: string;
  tenant_domain: string;
  allow_phone_login: boolean;
  /** Must a customer give a phone number at sign-up? A driver always does.
   *  The number is collected, not verified. Absent on older backends, which
   *  reads as false. */
  customer_phone_required?: boolean;
  /** False while the store is not open for business (inactive, or no running
   *  trial or paid plan): it takes no new customer or driver accounts, so the
   *  sign-up page shows a notice instead of the form. Existing accounts can
   *  still sign in. Absent on older backends, which reads as true. */
  accepting_signups?: boolean;
  otp_enabled: boolean;
  // Verification channels available for this tenant (WhatsApp / Telegram),
  // in priority order. Empty when phone verification isn't enabled.
  otp_channels: Array<'whatsapp' | 'telegram'>;
  logo_url?: string;
  /** The merchant's operating country (nnjeim/world id) + its display name.
   *  Present so the customer/driver signup screen can pre-select and LOCK the
   *  country + phone dial code to the merchant's country. Null on legacy
   *  tenants that never set one — the pickers then stay free. */
  country_id?: number | null;
  country_name?: string | null;
  /** White-label branding, resolved server-side against the plan. Absent on
   *  payloads that predate it — readers treat that as the Routeit defaults. */
  branding?: TenantBranding | null;
}

export async function fetchTenantAuthConfig(tenantDomain: string): Promise<TenantAuthConfig> {
  const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

  let response: Response;
  try {
    response = await fetchWithDiagnostics(`${API_BASE_URL}/auth/tenant-config`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Tenant-Domain': tenantDomain,
      },
    }, { label: 'tenant get auth-config' });
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'Unable to connect to the server. Please try again later.');
  }

  const payload = await parseApiEnvelope<TenantAuthConfig>(response);

  if (!response.ok || !payload.success) {
    throw new Error(payload.message || 'Failed to load tenant configuration');
  }

  // Default channels to [] so callers can render without guarding on undefined
  // when talking to an older backend that predates the channels field. The
  // same goes for `accepting_signups`: only an explicit false closes sign-up.
  return {
    ...payload.data,
    otp_channels: payload.data.otp_channels ?? [],
    accepting_signups: payload.data.accepting_signups !== false,
  };
}
