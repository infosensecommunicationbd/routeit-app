# Tenant portal home

> Module: `auth` · Source: [views/auth/TenantPortalHomeView.tsx](../../../views/auth/TenantPortalHomeView.tsx) · Route: `/` on a tenant subdomain (role chooser) · Documented from current code

## Route(s)
- `/` — tenant subdomain only (e.g. `merchant-name.routeit.live`, or `merchant-name.localhost` in dev). Mounted from [App.tsx](../../../App.tsx) inside the `domainInfo.isTenantDomain` branch (`<Route path="/" element={<TenantPortalHomeView />} />`). No auth guard on the chooser itself — it always renders. The three destinations it links to (`/login`, `/customer/login`, `/driver/login`) are each wrapped in `AuthRedirectGuard`. On the apex domain (`routeit.live`) this route is never reached; the apex serves the marketing/landing routes instead.

## Purpose
The branded landing screen shown when an unauthenticated visitor hits the root of a merchant's tenant subdomain. It is a pure role chooser: it greets the visitor with the tenant's name/logo and offers three sign-in entry points — Customer, Driver, and Merchant — so each audience reaches the correct login surface.

It carries no credentials form of its own; it only routes the visitor to the relevant `*/login` page.

## Layout & on-screen sections
Full-viewport centered card on a `mesh-gradient` background. Top-to-bottom inside the rounded white card:

1. **Header (centered)** — the merchant logo (`<img>`) when a `logo_url` resolves, otherwise a square initial badge using the first character of the tenant name. Below it: a pill badge with a green status dot showing the tenant name, the heading `Welcome to your portal`, and the subline `Choose how you'd like to sign in.`
2. **Login options** — a responsive grid (`sm:grid-cols-3`) of three tappable cards, each a `react-router` `<Link>` with an icon, title, and one-line descriptor:
   - **Customer** → `/customer/login` — "Orders & deliveries"
   - **Driver** → `/driver/login` — "Routes & earnings"
   - **Merchant** → `/login` — "Dashboard & admin"
   Cards lift and gain a blue gradient icon treatment on hover.
3. **Footer** — `Powered by Routeit`, linking out to `https://routeit.live` (opens in a new tab).

## Components used
No shared design-system components. The view is self-contained, built from plain JSX/Tailwind plus:
- `Link` from `react-router-dom` for the three role cards.
- Inline SVG glyphs for each role (person, truck, storefront).

It does not use `DataTable`, `MapContainer`, `EmptyState`, or `InlineLoader`.

## Data & API
The page is mostly static, with one optional branding fetch:

- [services/tenant.ts](../../../services/tenant.ts) → `fetchTenantAuthConfig(tenantDomain)` — **GET** `${VITE_ROUTEIT_API_BASE_URL}/auth/tenant-config` (default base `http://routeit-api.test/api`), sending the tenant via the `X-Tenant-Domain` request header. Returns `TenantAuthConfig` (`tenant_name`, `tenant_domain`, `allow_phone_login`, `otp_enabled`, optional `logo_url`). Called once in a `useEffect` keyed on `tenantDomain`; failures are swallowed (`.catch(() => {})`) so the page degrades to the derived label.
- [services/settings.ts](../../../services/settings.ts) → `resolveMerchantLogoUrl(tenantConfig?.logo_url)` — pure helper that turns a relative storage path into an absolute URL (passes through `http(s)://…`, prefixes `/storage/…` for bare paths). No network call.

No polling. The single config fetch is fire-once on mount.

The tenant slug/domain come from [utils/tenantHost.ts](../../../utils/tenantHost.ts) (`getTenantSlug`, `getTenantDomainFromHost`), derived from `window.location.hostname` against the root domain (`VITE_ROUTEIT_ROOT_DOMAIN`, default `routeit.live`).

## State & interactions
- `tenantConfig: TenantAuthConfig | null` — the fetched branding/config, `null` until the request resolves.
- `tenantLabel` — title-cased fallback name built from the subdomain slug (split on `-`/`_`), defaulting to `Routeit` when there is no slug.
- `tenantName` — `tenantConfig?.tenant_name` when present, else `tenantLabel`. Drives the badge text, heading branding, and logo `alt`.
- `logoUrl` — resolved absolute logo URL or `null` (controls logo image vs. initial-badge fallback).
- Interactions are limited to navigating one of the three role `<Link>`s and the external `Powered by Routeit` link. No filters, view-mode toggles, bulk actions, or edit mode.

## Dialogs & modals
None. This view launches no dialogs or modals; every action is a route navigation.

## Empty, loading & error states
- **Before config loads / on fetch failure** — the page renders immediately with the slug-derived `tenantLabel` and the initial-badge fallback (no spinner, no blocking loader). A failed `fetchTenantAuthConfig` is silently caught, so the UI never shows an error; it just keeps the fallback branding.
- **No logo** — when `logo_url` is missing or unresolvable, the square initial badge (first character of `tenantName`) is shown instead of the `<img>`.
- **No empty state** — there is no list/table to be empty.

## File map
The view is a single flat file with no sibling sub-folders of its own:

- [views/auth/TenantPortalHomeView.tsx](../../../views/auth/TenantPortalHomeView.tsx) — the entire role-chooser screen.

Related auth surfaces it links to (siblings in `views/auth`, documented separately):
- `MerchantLoginPage.tsx` → mounted at `/login`.
- `TenantLoginPage.tsx` → mounted at `/customer/login` (role `customer`) and `/driver/login` (role `driver`).
- `TenantSignupPage.tsx` → `/customer/register`, `/driver/register`.

Shared building blocks for those pages live under [views/auth/components/](../../../views/auth/components/) (`AuthCard`, `TenantHeroPanel`, `SegmentedTabs`, etc.) but are not used by this chooser.

## Notes
- This is a thin presentational page: its only dynamic behavior is the optional `/auth/tenant-config` branding fetch; everything else is static routing.
- The chooser has **no** `AuthRedirectGuard` — an already-authenticated user landing on `/` still sees the chooser; redirection happens only after they click into a guarded `*/login` route.
- `tenantLabel` deliberately title-cases the subdomain (overriding sentence-case) because it is rendering a proper-noun business name derived from the host, consistent with the project's proper-noun capitalization rule.
- Brand string `Routeit` is the canonical spelling used in both the fallback label and the footer.
