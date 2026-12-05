import React from 'react';
import { getTenantDomainFromHost } from '../../utils/tenantHost';

/**
 * Builds an absolute URL to the public Help center.
 *
 * The Help center (`/help-center`) is only mounted on the apex marketing
 * domain — the merchant/customer/driver portals run on tenant subdomains where
 * that route doesn't exist (the tenant route tree redirects unknown paths home).
 * So we can't use a router `<Link>`; we point an `<a>` at the apex host instead.
 *
 * The apex host is derived from the current location (no env var needed):
 *   - On a tenant subdomain → strip the leading label, keeping any dev port
 *     (`iceage.routeit.live` → `routeit.live`; `acme.localhost:5173` → `localhost:5173`).
 *   - On the apex itself (or bare localhost) → use the host unchanged. This is the
 *     admin case, and guards against mangling `routeit.live` into `live`.
 */
export function helpCenterHref(): string {
  if (typeof window === 'undefined') return '/help-center';
  const { protocol, host } = window.location;
  const onTenant = getTenantDomainFromHost() !== null;
  const apexHost = onTenant ? host.replace(/^[^.]+\./, '') : host;
  return `${protocol}//${apexHost}/help-center`;
}

interface HelpCenterButtonProps {
  className?: string;
}

/**
 * The single shared "?" Help center button in every portal header (Customer,
 * Merchant, Driver). Opens the public Help center in a new tab so the portal
 * stays put. Presentational only — do not fork this markup; any visual change
 * lives here so all modules stay identical. (The admin sidebar uses a dark-tone
 * variant inline because its surface is slate, but shares `helpCenterHref`.)
 */
export const HelpCenterButton: React.FC<HelpCenterButtonProps> = ({ className }) => (
  <a
    href={helpCenterHref()}
    target="_blank"
    rel="noreferrer"
    aria-label="Help center"
    title="Help center"
    className={`relative rounded-lg p-2.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800${className ? ` ${className}` : ''}`}
  >
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.99-1.45 1.827v.75m-.179 2.481h.008v.008H12v-.008z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  </a>
);

export default HelpCenterButton;
