# admin

The platform (SaaS) admin console at `/admin/*` on the apex domain (ActorGuard platform_admin).

| Page | Route(s) | Doc |
| --- | --- | --- |
| Admin dashboard | `/admin` (index) — apex, ActorGuard platform_admin | [./Dashboard.md](./Dashboard.md) |
| Merchant analytics | `/admin/analytics` — per-merchant order volume, success, and value across the estate | [./Analytics.md](./Analytics.md) |
| System health | `/admin/health` — merchant databases, schema drift, background jobs, and cache | [./SystemHealth.md](./SystemHealth.md) |
| Admin merchants | `/admin/merchants` | [./Merchants.md](./Merchants.md) |
| Approval queue | `/admin/approvals` — new merchants awaiting review, and creating one directly | [./MerchantLifecycle.md](./MerchantLifecycle.md) |
| Merchant lifecycle | Lifecycle tab on the merchant modal — suspend, delete, impersonate, internal notes | [./MerchantLifecycle.md](./MerchantLifecycle.md) |
| Plans | `/admin/plans` — the plan catalog: what the platform sells and what each plan grants | [./Billing.md](./Billing.md) |
| Subscriptions | `/admin/subscriptions` — which merchants are on which plan | [./Billing.md](./Billing.md) |
| Invoices | `/admin/invoices` — subscription charges, with admin-recorded payment | [./Billing.md](./Billing.md) |
| Coupons | `/admin/coupons` — subscription discounts (distinct from tenant promo codes) | [./Billing.md](./Billing.md) |
| Revenue | `/admin/revenue` — MRR/ARR per currency, plan mix, collection, churn | [./Billing.md](./Billing.md) |
| Admin map providers | `/admin/map-providers` | [./MapProviders.md](./MapProviders.md) |
| Platform settings | `/admin/settings` — maintenance mode, signups, approval, announcement banner | [./PlatformConfiguration.md](./PlatformConfiguration.md) |
| Feature flags | `/admin/feature-flags` — the switches the mobile apps read at startup | [./PlatformConfiguration.md](./PlatformConfiguration.md) |
| App releases | `/admin/releases` — publish, withdraw, and set the forced-update floor | [./PlatformConfiguration.md](./PlatformConfiguration.md) |
| Notification templates | `/admin/notification-templates` — override the copy per event and channel | [./PlatformConfiguration.md](./PlatformConfiguration.md) |
| Delivery pricing | `/admin/delivery-pricing` — platform defaults for delivery rates/tiers that all merchants inherit and can override | [./DeliveryPricing.md](./DeliveryPricing.md) |
| Admin payouts | `/admin/payouts` | [./Payouts.md](./Payouts.md) |
| Escalations | `/admin/escalations` — cross-merchant refunds and driver verification queues | [./TrustAndSafety.md](./TrustAndSafety.md) |
| Blocklist | `/admin/blocklist` — identifiers refused on every signup path | [./TrustAndSafety.md](./TrustAndSafety.md) |
| Data requests | `/admin/data-requests` — access, export, deletion, and correction requests | [./TrustAndSafety.md](./TrustAndSafety.md) |
| Help center | `/admin/help-center` — CMS for the public `/help-center` knowledge base (incl. how to update it) | [./HelpCenter.md](./HelpCenter.md) |
| Blog | `/admin/blog` — posts for the public blog, with drafts and scheduling | [./MarketingContent.md](./MarketingContent.md) |
| Legal documents | `/admin/legal` — versioned terms and policies with acceptance tracking | [./MarketingContent.md](./MarketingContent.md) |
| Support tickets | `/admin/support-tickets` — inbox for merchant/visitor requests sent from the public Help Center | [./SupportTickets.md](./SupportTickets.md) |
| Admin team | `/admin/team` — who can sign in to the console, their role, and what each role grants | [./AdminTeam.md](./AdminTeam.md) |
| Audit log | `/admin/audit` — append-only record of every state-changing action taken from the console | [./AuditLog.md](./AuditLog.md) |
| Progress report | `/admin/progress` (file lives in views/landing/ but is an admin-only page) | [./ProgressReport.md](./ProgressReport.md) |
