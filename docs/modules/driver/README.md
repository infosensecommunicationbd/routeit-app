# driver

The tenant driver app at `/driver/dashboard/*` on a tenant subdomain (ActorGuard tenant_driver). Until the merchant verifies the account the driver only sees the verification flow at `/driver/verify/*`; every dashboard URL redirects there, and the flow redirects back once verified.

| Page | Route(s) | Doc |
| --- | --- | --- |
| Driver verification | `/driver/verify` (+ `details`, `vehicle`, `payout`, `review`, `support`) — the only surface before merchant verification | [./Verification.md](./Verification.md) |
| Driver home | `/driver/dashboard` (index) — tenant subdomain, ActorGuard tenant_driver | [./Home.md](./Home.md) |
| Driver deliveries | `/driver/dashboard/deliveries` | [./Deliveries.md](./Deliveries.md) |
| Driver messages | `/driver/dashboard/dispatch` | [./Dispatch.md](./Dispatch.md) |
| Driver earnings | `/driver/dashboard/earnings` | [./Earnings.md](./Earnings.md) |
| Driver reviews | `/driver/dashboard/reviews` | [./Reviews.md](./Reviews.md) |
| Driver policy | `/driver/dashboard/policy` | [./Policy.md](./Policy.md) |
| Driver settings | `/driver/dashboard/settings` (tabs via `?tab=`) | [./Settings.md](./Settings.md) |
| Driver notifications | `/driver/dashboard/notifications` (wraps shared NotificationsPage) | [./Notifications.md](./Notifications.md) |
| Driver activity log | `/driver/dashboard/activity` | [./ActivityLog.md](./ActivityLog.md) |
| Driver referrals | `/driver/dashboard/referrals` | [./Referrals.md](./Referrals.md) |
| Driver support | `/driver/dashboard/support` (`?new` opens create modal) | [./Support.md](./Support.md) |
