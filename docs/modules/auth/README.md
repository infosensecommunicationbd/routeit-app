# auth

Sign-in, signup, password-recovery, and portal-entry surfaces across the apex domain and tenant subdomains.

| Page | Route(s) | Doc |
| --- | --- | --- |
| Login | `/login` (apex, merchant), `/admin/login` (apex, admin mode) | [./Login.md](./Login.md) |
| Signup | `/signup` (apex, merchant register) | [./Signup.md](./Signup.md) |
| Forgot password | `/forgot-password` (apex + tenant subdomain) | [./ForgotPassword.md](./ForgotPassword.md) |
| Reset password | `/reset-password` (apex + tenant subdomain) | [./ResetPassword.md](./ResetPassword.md) |
| Verify email | `/verify-email` (apex + tenant subdomain) | [./VerifyEmail.md](./VerifyEmail.md) |
| Tenant login (customer/driver) | `/customer/login` (role=customer), `/driver/login` (role=driver) — tenant subdomain | [./TenantLogin.md](./TenantLogin.md) |
| Tenant signup (customer/driver) | `/customer/register`, `/driver/register` — tenant subdomain | [./TenantSignup.md](./TenantSignup.md) |
| Merchant login (tenant) | `/login` on a tenant subdomain (merchant/owner) | [./MerchantLogin.md](./MerchantLogin.md) |
| Tenant portal home | `/` on a tenant subdomain (role chooser) | [./TenantPortalHome.md](./TenantPortalHome.md) |
