import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getTenantSlug, getTenantDomainFromHost } from '../../utils/tenantHost';
import { fetchTenantAuthConfig, TenantAuthConfig } from '../../services/tenant';
import { applyTenantBranding, applyTenantDocumentTitle } from '../../utils/tenantBranding';
import { resolveMerchantLogoUrl } from '../../services/settings';

/**
 * The merchant portal's front door — the page a merchant's own domain or
 * subdomain serves before anyone signs in.
 *
 * It is the most-seen white-label surface there is, so it is dressed
 * entirely in the merchant's brand: their hero photo as the banner when
 * they have uploaded one, their primary/accent colours as the banner
 * gradient when they have not, their logo overlapping the banner, and
 * their colour on every interactive accent. A merchant who has set
 * nothing still gets the Routeit blue — the defaults ARE the platform's.
 */
const TenantPortalHomeView: React.FC = () => {
  const tenantSlug = getTenantSlug();
  const tenantDomain = getTenantDomainFromHost() || '';
  const tenantLabel = tenantSlug
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'Routeit';

  const [tenantConfig, setTenantConfig] = useState<TenantAuthConfig | null>(null);

  useEffect(() => {
    fetchTenantAuthConfig(tenantDomain)
      .then((config) => { setTenantConfig(config); applyTenantBranding(config); applyTenantDocumentTitle(config); })
      .catch((err) => {
        // Non-fatal: the portal still renders with the slug-derived
        // tenant label and default logo. Log so the failure isn't silent.
        console.warn('Failed to load tenant auth config for portal home:', err);
      });
  }, [tenantDomain]);

  const logoUrl = resolveMerchantLogoUrl(tenantConfig?.logo_url ?? null);
  const heroImageUrl = tenantConfig?.branding?.hero_image_url || null;
  // The resolved portal name already falls back to the business name
  // server-side, so it is the name this page presents whenever the API
  // sent one; the slug-derived label is only for before the config loads.
  const tenantName = tenantConfig?.branding?.portal_name || tenantConfig?.tenant_name || tenantLabel;
  const hideRouteitBranding = tenantConfig?.branding?.hide_routeit_branding === true;
  const supportUrl = tenantConfig?.branding?.support_url || null;
  const supportEmail = tenantConfig?.branding?.support_email || null;

  // Brand colours for the banner and accents. The API has already run the
  // primary through its legibility pass, and the fallbacks are the
  // platform's own, so an unconfigured merchant renders as Routeit.
  const primary = tenantConfig?.branding?.primary_color || '#2548AB';
  const accent = tenantConfig?.branding?.accent_color || '#0E6B5C';

  const roles = [
    {
      to: '/customer/login',
      title: 'Customer',
      blurb: 'Orders & deliveries',
      icon: (
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM5 19a7 7 0 0114 0" />
      ),
    },
    {
      to: '/driver/login',
      title: 'Driver',
      blurb: 'Routes & earnings',
      icon: (
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 17h6m-8 0H5a1 1 0 01-1-1V7a1 1 0 011-1h8a1 1 0 011 1v9m2 1h1.5a1.5 1.5 0 001.43-1.04l.88-2.63A2 2 0 0018.9 11H16m-9 6a2 2 0 104 0m6 0a2 2 0 104 0" />
      ),
    },
    {
      to: '/login',
      title: 'Merchant',
      blurb: 'Dashboard & admin',
      icon: (
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
      ),
    },
  ];

  return (
    <div className="brand-shell fixed inset-0 mesh-gradient overflow-y-auto">
      <div className="flex min-h-full items-center justify-center px-4 py-8">
        <div className="w-full max-w-4xl">
          <div
            className="relative overflow-hidden rounded-[24px] border border-slate-200 bg-white/95 shadow-[0_35px_80px_-35px_rgba(15,23,42,0.35)] backdrop-blur-sm"
            style={{ '--bp': primary, '--ba': accent } as React.CSSProperties}
          >
            {/* Brand banner: the merchant's hero photo, washed towards
                their primary colour at the foot; a merchant without one
                gets the same banner as a gradient of their own colours. */}
            {heroImageUrl ? (
              <div className="relative h-44 sm:h-60">
                <img src={heroImageUrl} alt={tenantName} data-no-sentence-case="true" className="absolute inset-0 h-full w-full object-cover" />
                <div
                  className="absolute inset-0"
                  style={{ background: `linear-gradient(180deg, transparent 45%, ${primary}59 80%, ${primary}B3)` }}
                />
              </div>
            ) : (
              <div
                className="relative h-32 overflow-hidden sm:h-40"
                style={{ background: `linear-gradient(120deg, ${primary}, ${accent})` }}
              >
                <div className="absolute -left-10 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
                <div className="absolute -right-8 -bottom-20 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
              </div>
            )}

            <div className="relative z-10 px-6 pb-8 sm:px-10 sm:pb-10">
              {/* Header — the logo tile sits on the banner's edge. */}
              <div className="-mt-10 flex flex-col items-center text-center">
                <div className="flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-[0_16px_30px_-16px_rgba(15,23,42,0.4)]">
                  {logoUrl ? (
                    <img src={logoUrl} alt={tenantName} data-no-sentence-case="true" className="h-full w-full object-contain p-1.5" />
                  ) : (
                    <span data-no-sentence-case="true" className="text-3xl font-black" style={{ color: primary }}>
                      {tenantName.charAt(0)}
                    </span>
                  )}
                </div>
                {/* The merchant's own name keeps its capitalisation ("Sochenda
                    LLC") — the app-wide sentence-case pass would lowercase it. */}
                <div
                  data-no-sentence-case="true"
                  className="mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em]"
                  style={{ color: primary, borderColor: `${primary}40`, backgroundColor: `${primary}0D` }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00C966]" />
                  {tenantName}
                </div>
                <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
                  Welcome to your portal
                </h1>
                <p className="mt-1.5 text-sm font-medium text-slate-500">
                  Choose how you'd like to sign in.
                </p>
              </div>

              {/* Sign-in options */}
              <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
                {roles.map((role) => (
                  <Link
                    key={role.to}
                    to={role.to}
                    className="group flex flex-col items-center rounded-[18px] border border-slate-200 bg-white p-6 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--bp)_45%,white)] hover:shadow-[0_20px_40px_-20px_rgba(15,23,42,0.3)]"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[color-mix(in_srgb,var(--bp)_10%,transparent)] text-(--bp) transition-all duration-200 group-hover:bg-[image:var(--brand-gradient)] group-hover:text-white group-hover:shadow-[0_8px_20px_-8px_rgba(15,23,42,0.45)]">
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        {role.icon}
                      </svg>
                    </div>
                    <h2 className="mt-3 text-base font-bold text-slate-900">{role.title}</h2>
                    <p className="mt-1 text-[11px] font-medium text-slate-400">{role.blurb}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-(--bp) transition-all duration-200 group-hover:gap-2">
                      Sign in
                      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" d="M9 6l6 6-6 6" />
                      </svg>
                    </span>
                  </Link>
                ))}
              </div>

              {/* Footer — rendered once the config has resolved, so a
                  merchant who hides the Routeit marks never flashes the
                  line this replaces. Their support contact, when they set
                  one, is the help path on this page. */}
              {tenantConfig && (
                <div className="mt-6 space-y-1.5">
                  {(supportUrl || supportEmail) && (
                    <p className="text-center text-xs font-medium text-slate-400">
                      Need help?{' '}
                      <a
                        href={supportUrl || `mailto:${supportEmail}`}
                        target={supportUrl ? '_blank' : undefined}
                        rel={supportUrl ? 'noreferrer' : undefined}
                        className="font-bold text-(--bp) transition hover:opacity-75"
                      >
                        Contact {tenantName}
                      </a>
                    </p>
                  )}
                  {hideRouteitBranding ? (
                    <p className="text-center text-xs font-medium text-slate-400">
                      © {new Date().getFullYear()} {tenantName}. All rights reserved.
                    </p>
                  ) : (
                    <p className="text-center text-xs font-medium text-slate-400">
                      Powered by{' '}
                      <a
                        href="https://routeit.live"
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-(--bp) transition hover:opacity-75"
                      >
                        Routeit
                      </a>
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TenantPortalHomeView;
