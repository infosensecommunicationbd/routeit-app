import { isSiteLanguage, SITE_SOURCE_LANGUAGE, type SiteLanguageCode } from './siteTranslateLanguages';

/**
 * Where a translation may apply. Pure functions only, so the rules can be
 * unit-tested without a browser.
 *
 *  - `public`: landing, pricing, help, blog and tracking pages. A visitor's
 *    choice in the header menu is saved and applies here.
 *  - `none`: every signed-in or account surface (merchant dashboard, customer
 *    portal, driver portal, admin console, sign-in forms). Machine translation
 *    rewrites order data there (it turned "$25.20" into words and translated
 *    customer names and addresses), so a saved choice must never reach it.
 *
 * The driver portal has its own Khmer, written by hand (services/i18n). Google
 * is kept away from it on purpose: it "corrected" that Khmer into wrong words.
 */
export type SiteScope = 'public' | 'none';

const NO_TRANSLATION_PREFIXES = [
  '/dashboard',
  '/admin',
  '/customer',
  '/driver',
  '/billing',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/invite',
  '/mcp',
];

const startsWithSegment = (pathname: string, prefix: string): boolean =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export const siteScopeForPath = (pathname: string): SiteScope =>
  NO_TRANSLATION_PREFIXES.some((prefix) => startsWithSegment(pathname, prefix)) ? 'none' : 'public';

/** The language the page at `pathname` should be shown in, given the visitor's saved choice. */
export const resolveSiteLanguage = (pathname: string, saved: SiteLanguageCode): SiteLanguageCode =>
  siteScopeForPath(pathname) === 'public' ? saved : SITE_SOURCE_LANGUAGE;

/** A stored value that is not an offered language falls back to English. */
export const parseSavedSiteLanguage = (raw: string | null | undefined): SiteLanguageCode =>
  isSiteLanguage(raw) ? raw : SITE_SOURCE_LANGUAGE;

/**
 * The `googtrans` cookie is how the Google widget remembers and reads its
 * language: "/<page language>/<target>". Setting it before the widget loads
 * makes the first paint after a reload translate by itself.
 */
export const googtransValue = (target: SiteLanguageCode): string => `/${SITE_SOURCE_LANGUAGE}/${target}`;

/**
 * Cookie strings that remove `googtrans`. Google writes it on the host and
 * sometimes on the parent domain, so every spelling is expired.
 */
export const googtransClearCookies = (hostname: string): string[] => {
  const expired = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  const parts = hostname.split('.');
  const cookies = [expired, `${expired}; domain=${hostname}`];
  if (parts.length > 1) cookies.push(`${expired}; domain=.${hostname}`);
  if (parts.length > 2) cookies.push(`${expired}; domain=.${parts.slice(1).join('.')}`);
  return cookies;
};
