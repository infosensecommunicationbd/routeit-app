# Routeit per-page documentation

This is per-page documentation generated from the current code. Each page (route or embedded surface) has its own markdown file describing what it does, its routes, the components it renders, and the APIs it talks to. Pages are grouped by module, and each module has its own folder with an index ([module README](#modules)).

> The public marketing **landing module is intentionally NOT documented** (out of scope). The `views/landing/` surface (Home, Pricing, Features, Blog, Contact, Terms, About us, Careers, Our team, press releases, Earn detail, How it works detail, Get started) is a marketing site, not an application surface, so it is deliberately excluded here. The one exception, `views/landing/ProgressReportView.tsx`, is an admin-only build tracker and is documented under [admin](#admin).

## Modules

- [auth](#auth) — sign-in, signup, password, and portal entry surfaces
- [dashboard](#dashboard) — merchant operations workspace
- [customer](#customer) — tenant customer self-service portal
- [driver](#driver) — tenant driver app
- [admin](#admin) — platform (SaaS) admin console
- [tracking](#tracking) — public, no-login order tracking
- [shared](#shared) — embedded cross-surface components (chat, calls)

---

## auth

Sign-in, signup, password-recovery, and portal-entry surfaces across the apex domain and tenant subdomains. Folder index: [./auth/README.md](./auth/README.md).

| Page | Route(s) | Doc |
| --- | --- | --- |
| Login | `/login` (apex, merchant), `/admin/login` (apex, admin mode) | [./auth/Login.md](./auth/Login.md) |
| Signup | `/signup` (apex, merchant register) | [./auth/Signup.md](./auth/Signup.md) |
| Forgot password | `/forgot-password` (apex + tenant subdomain) | [./auth/ForgotPassword.md](./auth/ForgotPassword.md) |
| Reset password | `/reset-password` (apex + tenant subdomain) | [./auth/ResetPassword.md](./auth/ResetPassword.md) |
| Verify email | `/verify-email` (apex + tenant subdomain) | [./auth/VerifyEmail.md](./auth/VerifyEmail.md) |
| Tenant login (customer/driver) | `/customer/login` (role=customer), `/driver/login` (role=driver) — tenant subdomain | [./auth/TenantLogin.md](./auth/TenantLogin.md) |
| Tenant signup (customer/driver) | `/customer/register`, `/driver/register` — tenant subdomain | [./auth/TenantSignup.md](./auth/TenantSignup.md) |
| Merchant login (tenant) | `/login` on a tenant subdomain (merchant/owner) | [./auth/MerchantLogin.md](./auth/MerchantLogin.md) |
| Tenant portal home | `/` on a tenant subdomain (role chooser) | [./auth/TenantPortalHome.md](./auth/TenantPortalHome.md) |

## dashboard

The merchant operations workspace at `/dashboard/*` on a tenant subdomain (ActorGuard merchant). Folder index: [./dashboard/README.md](./dashboard/README.md).

| Page | Route(s) | Doc |
| --- | --- | --- |
| Dashboard home | `/dashboard` (index) — tenant subdomain, ActorGuard merchant | [./dashboard/Home.md](./dashboard/Home.md) |
| Orders | `/dashboard/orders`, `/dashboard/orders/trash` | [./dashboard/Orders.md](./dashboard/Orders.md) |
| Order detail | `/dashboard/orders/:id` | [./dashboard/OrderDetail.md](./dashboard/OrderDetail.md) |
| Create / edit order (advanced) | `/dashboard/orders/create-advanced`, `/dashboard/orders/:id/edit` | [./dashboard/CreateOrder.md](./dashboard/CreateOrder.md) |
| Deliveries | `/dashboard/deliveries` | [./dashboard/Deliveries.md](./dashboard/Deliveries.md) |
| Bulk import | `/dashboard/deliveries/bulk-import` | [./dashboard/BulkImport.md](./dashboard/BulkImport.md) |
| Drivers | `/dashboard/drivers`, `/dashboard/drivers/trash` | [./dashboard/Drivers.md](./dashboard/Drivers.md) |
| Driver detail | `/dashboard/drivers/:id` | [./dashboard/DriverDetail.md](./dashboard/DriverDetail.md) |
| Driver edit | `/dashboard/drivers/:id/edit` | [./dashboard/DriverEdit.md](./dashboard/DriverEdit.md) |
| Driver payouts | `/dashboard/driver-payouts` | [./dashboard/DriverPayouts.md](./dashboard/DriverPayouts.md) |
| Customers | `/dashboard/customers`, `/dashboard/customers/trash` | [./dashboard/Customers.md](./dashboard/Customers.md) |
| Customer detail | `/dashboard/customers/:id` | [./dashboard/CustomerDetail.md](./dashboard/CustomerDetail.md) |
| Customer edit | `/dashboard/customers/:id/edit` | [./dashboard/CustomerEdit.md](./dashboard/CustomerEdit.md) |
| Inventory | `/dashboard/inventory`, `/dashboard/inventory/trash` | [./dashboard/Inventory.md](./dashboard/Inventory.md) |
| Analytics | `/dashboard/analytics` | [./dashboard/Analytics.md](./dashboard/Analytics.md) |
| Settings | `/dashboard/settings` | [./dashboard/Settings.md](./dashboard/Settings.md) |
| Payments | `/dashboard/payments` | [./dashboard/Payments.md](./dashboard/Payments.md) |
| Notifications | `/dashboard/notifications` (wraps shared NotificationsPage) | [./dashboard/Notifications.md](./dashboard/Notifications.md) |
| Account profile | `/dashboard/profile` | [./dashboard/Profile.md](./dashboard/Profile.md) |
| Support | `/dashboard/support` | [./dashboard/Support.md](./dashboard/Support.md) |
| Print (labels & invoices) | `/dashboard/print` (legacy `/dashboard/labels` redirects here) | [./dashboard/Print.md](./dashboard/Print.md) |
| Team management panel | Embedded panel — rendered as the Settings -> Team tab (not its own route) | [./dashboard/TeamManagementPanel.md](./dashboard/TeamManagementPanel.md) |

## customer

The tenant customer self-service portal at `/customer/dashboard/*` on a tenant subdomain (ActorGuard tenant_customer). Folder index: [./customer/README.md](./customer/README.md).

| Page | Route(s) | Doc |
| --- | --- | --- |
| Customer home | `/customer/dashboard` (index) — tenant subdomain, ActorGuard tenant_customer | [./customer/Home.md](./customer/Home.md) |
| Customer orders | `/customer/dashboard/orders`, `/customer/dashboard/orders/trash` | [./customer/Orders.md](./customer/Orders.md) |
| Customer order details | `/customer/dashboard/orders/:orderNumber` | [./customer/OrderDetails.md](./customer/OrderDetails.md) |
| Customer addresses | `/customer/dashboard/addresses` | [./customer/Addresses.md](./customer/Addresses.md) |
| Customer profile | `/customer/dashboard/profile` | [./customer/Profile.md](./customer/Profile.md) |
| Customer wallet | `/customer/dashboard/wallet` | [./customer/Wallet.md](./customer/Wallet.md) |
| Customer support | `/customer/dashboard/support` | [./customer/Support.md](./customer/Support.md) |
| Customer notifications | `/customer/dashboard/notifications` (wraps shared NotificationsPage) | [./customer/Notifications.md](./customer/Notifications.md) |

## driver

The tenant driver app at `/driver/dashboard/*` on a tenant subdomain (ActorGuard tenant_driver). Folder index: [./driver/README.md](./driver/README.md).

| Page | Route(s) | Doc |
| --- | --- | --- |
| Driver home | `/driver/dashboard` (index) — tenant subdomain, ActorGuard tenant_driver | [./driver/Home.md](./driver/Home.md) |
| Driver deliveries | `/driver/dashboard/deliveries` | [./driver/Deliveries.md](./driver/Deliveries.md) |
| Driver earnings | `/driver/dashboard/earnings` | [./driver/Earnings.md](./driver/Earnings.md) |
| Driver reviews | `/driver/dashboard/reviews` | [./driver/Reviews.md](./driver/Reviews.md) |
| Driver policy | `/driver/dashboard/policy` | [./driver/Policy.md](./driver/Policy.md) |
| Driver settings | `/driver/dashboard/settings` (tabs via `?tab=`) | [./driver/Settings.md](./driver/Settings.md) |
| Driver notifications | `/driver/dashboard/notifications` (wraps shared NotificationsPage) | [./driver/Notifications.md](./driver/Notifications.md) |
| Driver referrals | `/driver/dashboard/referrals` | [./driver/Referrals.md](./driver/Referrals.md) |
| Driver support | `/driver/dashboard/support` (`?new` opens create modal) | [./driver/Support.md](./driver/Support.md) |

## admin

The platform (SaaS) admin console at `/admin/*` on the apex domain (ActorGuard platform_admin). Folder index: [./admin/README.md](./admin/README.md).

| Page | Route(s) | Doc |
| --- | --- | --- |
| Admin dashboard | `/admin` (index) — apex, ActorGuard platform_admin | [./admin/Dashboard.md](./admin/Dashboard.md) |
| Merchant analytics | `/admin/analytics` — per-merchant order volume, success, and value across the estate | [./admin/Analytics.md](./admin/Analytics.md) |
| System health | `/admin/health` — merchant databases, schema drift, background jobs, and cache | [./admin/SystemHealth.md](./admin/SystemHealth.md) |
| Admin merchants | `/admin/merchants` | [./admin/Merchants.md](./admin/Merchants.md) |
| Approval queue | `/admin/approvals` — new merchants awaiting review, and creating one directly | [./admin/MerchantLifecycle.md](./admin/MerchantLifecycle.md) |
| Merchant lifecycle | Lifecycle tab on the merchant modal — suspend, delete, impersonate, internal notes | [./admin/MerchantLifecycle.md](./admin/MerchantLifecycle.md) |
| Plans | `/admin/plans` — the plan catalog: what the platform sells and what each plan grants | [./admin/Billing.md](./admin/Billing.md) |
| Subscriptions | `/admin/subscriptions` — which merchants are on which plan | [./admin/Billing.md](./admin/Billing.md) |
| Invoices | `/admin/invoices` — subscription charges, with admin-recorded payment | [./admin/Billing.md](./admin/Billing.md) |
| Coupons | `/admin/coupons` — subscription discounts (distinct from tenant promo codes) | [./admin/Billing.md](./admin/Billing.md) |
| Revenue | `/admin/revenue` — MRR/ARR per currency, plan mix, collection, churn | [./admin/Billing.md](./admin/Billing.md) |
| Admin map providers | `/admin/map-providers` | [./admin/MapProviders.md](./admin/MapProviders.md) |
| Platform settings | `/admin/settings` — maintenance mode, signups, approval, announcement banner | [./admin/PlatformConfiguration.md](./admin/PlatformConfiguration.md) |
| Feature flags | `/admin/feature-flags` — the switches the mobile apps read at startup | [./admin/PlatformConfiguration.md](./admin/PlatformConfiguration.md) |
| App releases | `/admin/releases` — publish, withdraw, and set the forced-update floor | [./admin/PlatformConfiguration.md](./admin/PlatformConfiguration.md) |
| Notification templates | `/admin/notification-templates` — override the copy per event and channel | [./admin/PlatformConfiguration.md](./admin/PlatformConfiguration.md) |
| Admin payouts | `/admin/payouts` | [./admin/Payouts.md](./admin/Payouts.md) |
| Escalations | `/admin/escalations` — cross-merchant refunds and driver verification queues | [./admin/TrustAndSafety.md](./admin/TrustAndSafety.md) |
| Blocklist | `/admin/blocklist` — identifiers refused on every signup path | [./admin/TrustAndSafety.md](./admin/TrustAndSafety.md) |
| Data requests | `/admin/data-requests` — access, export, deletion, and correction requests | [./admin/TrustAndSafety.md](./admin/TrustAndSafety.md) |
| Help center | `/admin/help-center` — CMS for the public help center (incl. how to update it) | [./admin/HelpCenter.md](./admin/HelpCenter.md) |
| Blog | `/admin/blog` — posts for the public blog, with drafts and scheduling | [./admin/MarketingContent.md](./admin/MarketingContent.md) |
| Legal documents | `/admin/legal` — versioned terms and policies with acceptance tracking | [./admin/MarketingContent.md](./admin/MarketingContent.md) |
| Support tickets | `/admin/support-tickets` — inbox for merchant/visitor requests sent from the public Help Center | [./admin/SupportTickets.md](./admin/SupportTickets.md) |
| Admin team | `/admin/team` — who can sign in to the console, their role, and what each role grants | [./admin/AdminTeam.md](./admin/AdminTeam.md) |
| Audit log | `/admin/audit` — append-only record of every state-changing action taken from the console | [./admin/AuditLog.md](./admin/AuditLog.md) |
| Progress report | `/admin/progress` (file lives in views/landing/ but is an admin-only page) | [./admin/ProgressReport.md](./admin/ProgressReport.md) |

## tracking

The public, no-login order tracking surface. Folder index: [./tracking/README.md](./tracking/README.md).

| Page | Route(s) | Doc |
| --- | --- | --- |
| Public order tracking | `/track/:token` (public, no auth; mounted on both apex and tenant subdomain) | [./tracking/PublicTrack.md](./tracking/PublicTrack.md) |

## shared

Embedded cross-surface components with no route of their own. Folder index: [./shared/README.md](./shared/README.md).

| Page | Route(s) | Doc |
| --- | --- | --- |
| Chat panel | Embedded component (no route); also covers `CallAndChatActions.tsx`. Used by driver deliveries + public tracking. | [./shared/ChatPanel.md](./shared/ChatPanel.md) |
| Calls (WebRTC) | Embedded components (no route); covers `CallModal.tsx` + `IncomingCallListener.tsx`. Mounted in tenant layouts. | [./shared/Calls.md](./shared/Calls.md) |

---

## Unrouted / dead code (not documented)

These view files exist in the codebase but are not wired to any live route (orphaned or superseded), so they were deliberately skipped. They are listed here only so readers know they exist:

- `views/auth/TenantLoginView.tsx`
- `views/auth/TenantRegisterView.tsx`
- `views/auth/AuthView.tsx`
- `views/auth/TenantAuthView.tsx`
- `views/auth/TenantUserWelcomeView.tsx`
- `views/tenant/RoleProfileView.tsx`

In addition, the entire `views/landing/` marketing surface is out of scope (see the note at the top): Home, Pricing, Features, Blog, Contact, Terms, About us, Careers, Our team, the press-release pages, Earn detail, How it works detail, and Get started. (The one admin-only file in that folder, `ProgressReportView.tsx`, is documented under [admin](#admin).)
