import type { TenantAuthConfig, TenantBranding } from '../services/tenant';
import { themeFromBrandColor, type DashboardTheme } from './dashboardTheme';

/**
 * The merchant's white-label branding on the web customer surfaces.
 *
 * The API resolves `branding` on the tenant-config payload against the
 * merchant's plan, so an unentitled merchant arrives here with the Routeit
 * defaults and nothing needs to know about the grant. Every customer-facing
 * page that already fetches tenant-config hands the result to
 * {@link applyTenantBranding}; the customer portal layout reads the derived
 * theme through {@link tenantBrandTheme}.
 *
 * Kept in a module-level cache because the pages that need the brand name
 * for a tab title (order details, rewards, wallet) mount well after the
 * config was fetched and should not each refetch it.
 */

const DEFAULT_BRAND_NAME = 'Routeit';

/** The Routeit primary colour the API resolves for a merchant with no
 *  custom colour applied (WhitelabelService defaults, server-side). A
 *  merchant whose resolved colour differs from this has a brand colour of
 *  their own in effect. */
const ROUTEIT_DEFAULT_PRIMARY = '#2548ab';

/** Whether a resolved primary colour is just the Routeit default. The API
 *  sends lowercase `#rrggbb`; normalise anyway so callers stay honest. */
export function isRouteitDefaultBrandColor(hex: string | null | undefined): boolean {
  if (!hex) return true;
  let value = hex.trim().toLowerCase();
  if (!value.startsWith('#')) value = `#${value}`;
  if (/^#[0-9a-f]{3}$/.test(value)) {
    value = `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  return value === ROUTEIT_DEFAULT_PRIMARY;
}

let cached: TenantBranding | null = null;

/** The last branding applied, or null before any tenant-config fetch. */
export function getCachedTenantBranding(): TenantBranding | null {
  return cached;
}

/** The name the product goes by on this tenant: the merchant's portal name
 *  once they hide the Routeit marks, Routeit otherwise. */
export function getTenantBrandName(): string {
  if (cached?.hide_routeit_branding && cached.portal_name) return cached.portal_name;
  return DEFAULT_BRAND_NAME;
}

/** Whether the Routeit marks should be dropped from customer-facing chrome. */
export function isRouteitBrandingHidden(): boolean {
  return cached?.hide_routeit_branding === true;
}

/** The dashboard theme derived from the merchant's primary colour, or null
 *  when there is no branding yet / the colour is not a usable hex. */
export function tenantBrandTheme(branding: TenantBranding | null | undefined): DashboardTheme | null {
  return branding?.primary_color ? themeFromBrandColor(branding.primary_color) : null;
}

/**
 * Apply a tenant-config payload's branding to the document: the accent
 * variables on the root element (so pages outside a dashboard shell, such as
 * the sign-in pages, pick it up through `.brand-shell`), the brand gradient,
 * the favicon, and the cache the title helpers read.
 *
 * The `--brand-gradient` variable (index.html) paints the shared
 * `.bg-brand-gradient` / `.text-brand-gradient` elements — the sign-in
 * buttons among them. It is only overridden while a merchant's own colour
 * is in effect: a merchant on the Routeit defaults keeps the platform
 * gradient exactly as it is, and Routeit's own pages never call this.
 *
 * Idempotent and safe to call with a payload that predates branding.
 */
export function applyTenantBranding(config: Pick<TenantAuthConfig, 'branding'> | null | undefined): void {
  const branding = config?.branding ?? null;
  cached = branding;
  if (typeof document === 'undefined') return;

  const theme = tenantBrandTheme(branding);
  const root = document.documentElement;
  if (theme) {
    root.style.setProperty('--dash-accent', theme.accent);
    root.style.setProperty('--dash-accent-strong', theme.accentStrong);
    root.style.setProperty('--dash-accent-soft', theme.accentSoft);
    root.style.setProperty('--dash-accent-rgb', theme.accentRgb);
  }

  if (theme && !isRouteitDefaultBrandColor(branding?.primary_color)) {
    root.style.setProperty(
      '--brand-gradient',
      `linear-gradient(135deg, ${theme.accent} 0%, ${theme.accentStrong} 100%)`,
    );
  } else {
    root.style.removeProperty('--brand-gradient');
  }

  if (branding?.favicon_url) {
    const link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (link && link.href !== branding.favicon_url) link.href = branding.favicon_url;
  }
}

/**
 * The name a tenant gateway page (portal home, sign-in, sign-up, password
 * recovery) presents for this tenant: the merchant's resolved portal name,
 * which the API already falls back to the business name, then the config's
 * tenant name. Null when no config has loaded yet.
 */
export function tenantPortalDisplayName(
  config: Pick<TenantAuthConfig, 'branding' | 'tenant_name'> | null | undefined,
): string | null {
  return config?.branding?.portal_name || config?.tenant_name || null;
}

/**
 * Point the browser tab at the tenant's own name. The Branding form
 * promises the portal name shows in the browser tab; gateway pages call
 * this alongside {@link applyTenantBranding} so the tab is the merchant's
 * name rather than the platform's marketing title. Pages deeper in the
 * portal set their own titles and do not call this.
 */
export function applyTenantDocumentTitle(
  config: Pick<TenantAuthConfig, 'branding' | 'tenant_name'> | null | undefined,
): void {
  if (typeof document === 'undefined') return;
  const name = tenantPortalDisplayName(config);
  if (name) document.title = name;
}
