# Routeit — Production Deployment

End-to-end deploy story for both halves of the stack: the React/Vite frontend (Vercel) and the Laravel API backend.

> Backend specifics (server provisioning, queue workers, cron, log rotation, migration runner) live in the **routeit-api** repo at `routeit-api/DEPLOYMENT.md` (TBD). This document covers the frontend in full and gives the operator-facing summary of the backend deploy plus everything that crosses the FE↔BE boundary (CORS, SSL, secrets, OSRM, rollback).

---

## 1. Architecture summary

| Layer | Tech | Where it runs | Source repo |
|-------|------|---------------|-------------|
| Frontend | React 19 + TypeScript + Vite + Tailwind v4 | Vercel | `routeit` |
| Backend | Laravel 12 (modular monolith) | <!-- TODO: confirm with ops --> (likely AWS EC2 / DigitalOcean / Render) | `routeit-api` |
| Database | <!-- TODO: confirm with ops --> (Postgres or MySQL — pick one and stick with it) | Managed instance preferred | `routeit-api` |
| Routing engine | Self-hosted OSRM (see section 8) | <!-- TODO: confirm with ops --> | separate infra |
| DNS / CDN | <!-- TODO: confirm with ops --> (Cloudflare recommended for `*.routeit.live` certs and proxying) | — | — |

> Note for ops: a `.github/workflows/deploy.yml` currently exists that uploads `dist/` to an EC2 host (`54.153.112.190`) over SCP and reloads nginx. That workflow predates the Vercel cutover described in `docs/WHATS_BUILT.md`. Either retire that workflow or document why both paths exist. <!-- TODO: confirm with ops which path is canonical and remove the other -->

---

## 2. Frontend deploy (Vercel)

### 2.1 Project setup

| Setting | Value |
|---------|-------|
| Framework preset | **Vite** |
| Node version | **20.x** (matches `.github/workflows/deploy.yml`) |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Root directory | repo root |
| SPA rewrite | already declared in `vercel.json` (all paths fall through to `/index.html`) |

`vercel.json` at the repo root:

```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

This is required because the app uses `HashRouter`. The rewrite ensures any direct URL (or refresh) returns `index.html` so React Router can resolve `/#/path` client-side.

### 2.2 Environments

Vercel exposes three environment scopes. Set every variable in each scope you intend to deploy to.

| Scope | Branch / trigger | Domain |
|-------|------------------|--------|
| Production | `main` | `routeit.live`, `www.routeit.live`, `*.routeit.live` |
| Preview | every other branch + PRs | `<branch>-routeit.vercel.app` |
| Development | `vercel dev` locally | `localhost:3000` |

The frontend already treats the following preview hosts as the **main domain** (see `services/tenant.ts` → `PLATFORM_DOMAINS`):

```
routeit-main.vercel.app
routeit-staging.vercel.app
routeit-two.vercel.app
```

If you add new preview domains that should behave as the platform (not as a tenant), append them to `PLATFORM_DOMAINS` in `services/tenant.ts` **before** deploying.

### 2.3 Environment variables

Source of truth: `.env.example` at the repo root.

| Variable | Required | Production value | Preview value | Notes |
|----------|----------|------------------|---------------|-------|
| `VITE_ROUTEIT_API_BASE_URL` | yes | `https://backend.routeit.live/api` | `https://staging-backend.routeit.live/api` <!-- TODO: confirm with ops --> | Root of the Laravel API. No trailing slash. |
| `VITE_GOOGLE_MAPS_API_KEY` | optional | <production key, HTTP-referrer restricted to `*.routeit.live`> | <preview key or shared> | Used when a tenant selects Google Maps as their map provider. |
| `VITE_OSRM_BASE_URL` | **yes for prod** | `https://osrm.routeit.live` <!-- TODO: confirm with ops --> | self-hosted preview OSRM or shared prod | **Must NOT be the public demo in production** — see section 8. |
| `GEMINI_API_KEY` | optional | <production Gemini key> | <preview key> | Read by `vite.config.ts` and inlined as `process.env.GEMINI_API_KEY` / `process.env.API_KEY` at build time. |

> Anything prefixed `VITE_` is **public** — it is bundled into the client JS. Never put server-side secrets behind a `VITE_` name. The `GEMINI_API_KEY` defined in `vite.config.ts` is also inlined into the bundle; treat it as public-facing and gate the upstream key with referrer / origin restrictions.

### 2.4 Custom domain config

Apex + wildcard, both must be added in Vercel's **Domains** panel:

| Domain | Record type | Value |
|--------|-------------|-------|
| `routeit.live` | A | `76.76.21.21` (Vercel's anycast IP) |
| `www.routeit.live` | CNAME | `cname.vercel-dns.com` |
| `*.routeit.live` | CNAME | `cname.vercel-dns.com` |

**Wildcard certificate requirement.** Vercel's free auto-managed Let's Encrypt covers a single hostname per cert. To get a real wildcard `*.routeit.live` certificate you must either:

- Use Vercel's wildcard cert flow, which requires DNS-01 challenge records (Vercel will display the `_acme-challenge.routeit.live` TXT record to add at the registrar), **or**
- Front the apex + wildcard with Cloudflare (or another CDN) that issues a wildcard cert and origin-pulls from Vercel.

Recommended: Cloudflare in front, with Vercel as origin. This also gives you DDoS protection and the wildcard cert issuance is automatic. <!-- TODO: confirm with ops which option is in place -->

After issuing, verify:

```bash
openssl s_client -connect anytenant.routeit.live:443 -servername anytenant.routeit.live </dev/null \
  | openssl x509 -noout -subject -dates
```

The `subject` should include `*.routeit.live` (or list the SAN explicitly).

### 2.5 Triggering a deploy

Pushing to `main` triggers a Production deploy automatically via Vercel's GitHub integration. Pushing to any other branch (or opening a PR) triggers a Preview deploy.

Manual deploy:

```bash
npm i -g vercel
vercel login
vercel --prod
```

---

## 3. Backend deploy (Laravel API)

> Full procedure lives in `routeit-api/DEPLOYMENT.md` (TBD — create alongside this doc). Below is the operator-facing summary.

### 3.1 Where it runs

<!-- TODO: confirm with ops — current target is unclear. The existing deploy.yml uploads to ubuntu@54.153.112.190 (an AWS EC2 instance), but no API host is documented. Likely options: -->

- AWS EC2 (current scaffold suggests this), behind nginx + PHP-FPM
- DigitalOcean App Platform
- Render / Fly.io / Railway

Production hostname target: **`backend.routeit.live`** (matches `.env.example`'s `VITE_ROUTEIT_API_BASE_URL`).

### 3.2 Queue workers

<!-- TODO: confirm with ops — pick one and document it in routeit-api/DEPLOYMENT.md -->

Options:

- **Laravel Horizon** + Supervisord (recommended — gives a dashboard for queue health, retry counts, throughput)
- Plain `php artisan queue:work` under Supervisord with auto-restart
- `systemd` unit (acceptable on a single-host EC2 box)

The verification send path (`OtpService` → WhatsApp Cloud API / Telegram Gateway) and the auto-dispatch service both push to the queue, so a working worker is **not optional** for production.

### 3.3 Cron

The Laravel scheduler must be wired to system cron:

```cron
* * * * * cd /var/www/routeit-api && php artisan schedule:run >> /dev/null 2>&1
```

This drives any scheduled jobs (cleanup, OTP rate-limit pruning, polling reconciliation, etc. — see `routeit-api/app/Console/Kernel.php`).

### 3.4 Log rotation

<!-- TODO: confirm with ops -->

Expectations:

- `storage/logs/laravel.log` rotates daily (`'daily'` channel in `config/logging.php`) and keeps **14 days** by default
- Nginx access/error logs rotated by the OS `logrotate` (default Ubuntu config rotates weekly, keeps 14)
- Horizon logs (if used) rotate via the Horizon config

If disk is constrained, drop the retention to 7 days and ship logs off-box (CloudWatch / Loki / Papertrail).

---

## 4. Database

### 4.1 Migrations in CI/CD

Migrations run as part of the backend deploy, **not** the frontend deploy. The recommended ordering is:

```bash
php artisan down --render="errors::503" --retry=15
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan up
```

`--force` is mandatory in non-interactive deploys; without it Laravel will refuse to migrate in production.

### 4.2 Backup policy

<!-- TODO: confirm with ops — must be documented before launch -->

Minimum acceptable:

- **Daily logical dump** (`pg_dump` / `mysqldump`) to S3-equivalent object storage
- **30-day retention** of daily dumps
- **Weekly full snapshot** retained 90 days
- Backups encrypted at rest and write-protected

If using a managed database (RDS / Cloud SQL / Render Postgres), enable the provider's automated backups + point-in-time recovery.

### 4.3 Restore drill checklist

Run **at least quarterly**. The restore is what you're actually buying with backups; an untested backup is no backup.

- [ ] Pick the most recent daily dump from object storage
- [ ] Provision a fresh empty database in a non-prod environment
- [ ] Restore the dump (`pg_restore` / `mysql < dump.sql`)
- [ ] Run `php artisan migrate:status` and confirm every migration is `Ran`
- [ ] Boot a worker against the restored DB and run a smoke test (login, create order, list orders)
- [ ] Compare row counts on the 5 largest tables against prod (`tenants`, `orders`, `users`, `drivers`, `customers`)
- [ ] Tear down the restored instance
- [ ] File the drill result (date, dump tested, time-to-restore, issues found)

---

## 5. SSL and CORS

### 5.1 SSL

- Apex `routeit.live` and `www.routeit.live` — single-host certs auto-issued by Vercel (or Cloudflare if fronted)
- Wildcard `*.routeit.live` — **required** for tenant subdomains. See section 2.4 for issuance flow.
- Backend host `backend.routeit.live` — single-host cert. <!-- TODO: confirm with ops which issuer (Let's Encrypt via certbot, AWS ACM, Cloudflare origin cert) -->
- Renewal: cert provider's automatic renewal must be enabled. Add a calendar reminder 30 days before any non-auto-renewing cert expires.

### 5.2 CORS

CORS is enforced by the backend in `routeit-api/app/Http/Middleware/ApiCors.php`. The allow-list is documented in detail in `docs/DOMAIN-ARCHITECTURE.md` (section "CORS Configuration"). For production, confirm the following are allowed:

```
https://routeit.live
https://www.routeit.live
https://*.routeit.live           # via dynamic regex match
```

Any custom enterprise domain (e.g. `orders.acme.com`) must be added to the `CORS_ALLOWED_ORIGINS` env var on the backend, comma-separated. Adding a tenant subdomain does **not** require a CORS change — the dynamic `*.routeit.live` regex covers it automatically.

---

## 6. Secrets management

| Secret | Lives in | How it's set |
|--------|----------|--------------|
| Frontend env vars (`VITE_*`, `GEMINI_API_KEY`) | Vercel project settings → Environment Variables | Per-environment scope (Production / Preview / Development) |
| Backend `.env` | Backend host filesystem (`/var/www/routeit-api/.env`, mode `0640`, owner `www-data`) | Provisioned by deploy pipeline; never committed |
| Database credentials | Backend `.env` (`DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`) | Rotated via the managed DB provider; update `.env` and restart PHP-FPM |
| Verification credentials (WhatsApp Cloud API / Telegram Gateway) | Database, encrypted column `platform_settings.verification_config` (Laravel `encrypted:array` cast) | Set platform-wide by the super-admin at `/admin/verification` |
| Sanctum app key | `APP_KEY` in backend `.env` | Generated once with `php artisan key:generate`; never rotate without invalidating all tokens |
| Stripe / other platform-level keys | Backend `.env` | <!-- TODO: confirm with ops which secrets manager (AWS SSM, Doppler, 1Password, plain .env) --> |

**Hard rules:**

- Nothing prefixed `VITE_` is secret. It ships in the client bundle.
- Never commit `.env` (only `.env.example`). The repo's `.gitignore` should already enforce this — verify.
- Rotate `APP_KEY` only as part of a planned full reauth; doing it casually nukes every active session.

---

## 7. The OSRM blocker (production-blocking)

`.env.example` defaults `VITE_OSRM_BASE_URL` to `https://router.project-osrm.org` — this is the **public demo** instance and is rate-limited, has no SLA, and is explicitly not for production use. Every map polyline in the dashboard (deliveries map, order route preview, driver tracking) routes through it as a fallback when Google Directions isn't available.

**Production must NOT ship with `VITE_OSRM_BASE_URL` unset or pointing at `router.project-osrm.org`.**

Self-hosting steps live in `docs/SELF_HOSTED_OSRM.md` (TBD — create before launch). High-level options:

- Docker-deployed `osrm-backend` container fed pre-processed OSM extracts for the launch regions
- Commercial provider with an OSRM-compatible API shim (Mapbox Directions, GraphHopper, Stadia, etc.)

Validation: from a production-like environment, hit `${VITE_OSRM_BASE_URL}/route/v1/driving/-117.16,32.71;-117.15,32.72?overview=full` and confirm it returns geometry within the 8s timeout the client enforces (see `services/routing.ts`).

---

## 8. Rollback procedure

### 8.1 Frontend (Vercel — instant rollback)

Vercel keeps every deployment immutable. To roll back:

1. Open the Vercel dashboard → **Deployments**
2. Find the last known-good production deployment
3. Click the three-dot menu → **Promote to Production**

Promotion is atomic and propagates within seconds via Vercel's edge. No rebuild required.

CLI equivalent:

```bash
vercel rollback <deployment-url> --token=$VERCEL_TOKEN
```

### 8.2 Backend (tag + redeploy)

Backend rollback is **not** instant — it requires a redeploy of the previous tag.

1. Identify the bad release: `git -C routeit-api log --oneline -20`
2. Confirm the previous green tag: `git -C routeit-api tag --sort=-creatordate | head`
3. Trigger the deploy pipeline against that tag (CI input field, or manual: `git checkout <tag> && deploy script`)
4. **If the bad release ran a destructive migration**, rolling back the code is not enough. Either:
   - Run the down-migration (only safe if the migration is reversible and no production data depends on the new schema)
   - Restore from backup (see section 4.3)
5. Run smoke tests (login, create order, list orders, OTP send)
6. Watch logs for 15 min before stepping away

Tag every deploy. The backend's deploy pipeline should refuse to deploy a commit that isn't tagged.

---

## 9. Pre-launch checklist

Run through this before flipping production traffic. Every box must be checked.

### Frontend

- [ ] `VITE_ROUTEIT_API_BASE_URL` set in Vercel Production scope and points at `https://backend.routeit.live/api`
- [ ] `VITE_OSRM_BASE_URL` set in Production scope and points at the self-hosted OSRM (NOT `router.project-osrm.org`)
- [ ] `VITE_GOOGLE_MAPS_API_KEY` set in Production scope, restricted to `*.routeit.live` HTTP referrers
- [ ] `GEMINI_API_KEY` set in Production scope (if AI chat is launching)
- [ ] Sentry SDK installed and DSN configured <!-- TODO: confirm with ops if Sentry is in scope for launch — currently no `@sentry/*` dep in package.json -->
- [ ] Custom domains added in Vercel: `routeit.live`, `www.routeit.live`, `*.routeit.live`
- [ ] Wildcard cert verified (`openssl s_client` against any subdomain shows `*.routeit.live` SAN)
- [ ] `vercel.json` SPA rewrite present
- [ ] A production build runs locally without errors: `npm ci && npm run build`
- [ ] No dev-only `console.log` leaking secrets in the bundle (`grep -r "console.log" dist/` → nothing actionable)

### Backend

- [ ] `APP_ENV=production`, `APP_DEBUG=false`
- [ ] `APP_URL=https://backend.routeit.live`
- [ ] `APP_KEY` generated and stored
- [ ] Database credentials configured and connection verified
- [ ] All migrations have run on the production DB (`php artisan migrate:status` is clean)
- [ ] Queue worker(s) running and supervised (Horizon dashboard or `systemctl status routeit-worker`)
- [ ] Scheduler cron entry installed (`crontab -l | grep schedule:run`)
- [ ] CORS allow-list verified against `docs/DOMAIN-ARCHITECTURE.md`
- [ ] `CORS_ALLOWED_ORIGINS` env populated for any enterprise custom domains
- [ ] Sanctum token expiry policy set per environment requirements
- [ ] Log rotation confirmed working (force a rotate, confirm a `.gz` lands in `storage/logs/`)

### Infrastructure

- [ ] DNS records propagated (apex A, www CNAME, wildcard CNAME, backend A/CNAME)
- [ ] SSL certs all valid, expiry > 30 days for any non-auto-renewing certs
- [ ] OSRM endpoint reachable from a production-like environment, returns geometry within 8 s
- [ ] Backup job ran in the last 24 h and the artifact exists in object storage
- [ ] Restore drill performed within the last 90 days
- [ ] Rollback procedure dry-run completed for both FE and BE
- [ ] On-call rotation defined and paging configured <!-- TODO: confirm with ops -->
- [ ] Status page configured <!-- TODO: confirm with ops -->

---

## 10. Open TODOs for ops

Items left intentionally blank because the answer is an ops decision, not a code question:

1. Backend hosting target (EC2 / DigitalOcean / Render / Fly.io)
2. Database engine (Postgres or MySQL) and managed-vs-self-hosted choice
3. CDN choice (direct Vercel vs. Cloudflare in front)
4. Wildcard cert issuance path (Vercel-managed vs. Cloudflare)
5. Queue worker supervisor (Horizon + Supervisord vs. plain `queue:work` under systemd)
6. Backup destination, retention policy, and restore-drill cadence
7. Secrets manager (AWS SSM / Doppler / 1Password / plain `.env`)
8. Self-hosted OSRM deployment target and capacity sizing
9. Whether to retire `.github/workflows/deploy.yml` (EC2/nginx path) or keep it as a fallback
10. Sentry / error-tracking provider and DSN
11. On-call rotation and paging
12. Status page provider
