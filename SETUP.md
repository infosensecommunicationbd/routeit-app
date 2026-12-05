# SETUP

Get the Routeit frontend running locally in under 15 minutes. This document covers the React/Vite SPA only; the Laravel API lives in a private sibling repo (`routeit-api`).

---

## Required tooling

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | 20 LTS or newer | `package.json` has no `engines` field; pin to the active Node LTS. Node 22 also works. |
| npm | 10+ (ships with Node 20) | Yarn/pnpm are not used; the lockfile is `package-lock.json`. |
| Git | any recent | For cloning. |
| A local backend | Laravel 12, PHP 8.3+ | Optional for landing pages and mock data, **required** for auth, orders, drivers, dispatch, etc. See `routeit-api`. |

The frontend is pure Vite — no global CLIs to install.

---

## Quick start

```bash
git clone https://github.com/infosensecommunicationbd/routeit-app.git
cd routeit-app
npm install
cp .env.example .env
# edit .env (see "Environment variables" below)
npm run dev
```

The dev server binds to `http://localhost:3000` (host `0.0.0.0`, port set in `vite.config.ts`).

Other scripts:

```bash
npm run build     # production build → dist/
npm run preview   # serve the dist/ build locally
```

---

## Environment variables

All variables are read via `import.meta.env.*`. Vite only exposes vars prefixed with `VITE_` to client code. Edit `.env` (gitignored) — never commit secrets.

### In `.env.example`

| Variable | Required | What it controls | Where to get it | Safe local default |
|----------|----------|------------------|-----------------|--------------------|
| `VITE_ROUTEIT_API_BASE_URL` | Yes (for any real data) | Base URL of the Laravel API. Every `services/*.ts` module reads this. Trailing slash is stripped automatically. | Run the `routeit-api` repo locally; the default expects a Laravel Herd / Valet host at `routeit-api.test`. | `http://routeit-api.test/api` (built-in fallback if the var is unset) — or `http://localhost:8000/api` if you run `php artisan serve`. |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional | Google Maps JS API key. Used when a tenant selects `google_maps` as their map provider, and as the fallback when the admin localStorage override is empty. | [Google Cloud Console](https://console.cloud.google.com/) → enable "Maps JavaScript API", restrict by HTTP referrer to `localhost`. | Leave blank — maps fall back to the OpenStreetMap/Leaflet provider. |
| `VITE_OSRM_BASE_URL` | Optional | OSRM routing host for road-snapped polylines on every map. | Default points at the public demo `https://router.project-osrm.org`, which is rate-limited (429s) and not production-grade. Self-host via [Project-OSRM/osrm-backend](https://github.com/Project-OSRM/osrm-backend) for production. | `https://router.project-osrm.org` — fine for local development; if you hit 429s, see "Common gotchas". |

### Used in code but not in `.env.example`

These are referenced by the codebase and worth knowing about. Add to your `.env` only if you need to override the defaults.

| Variable | Required | What it controls | Where to get it | Safe local default |
|----------|----------|------------------|-----------------|--------------------|
| `VITE_GEMINI_API_KEY` | Optional | Google Gemini key for the landing-page AI chatbot (`components/landing/AIChatBot.tsx`) and `services/gemini.ts`. Without it, the chatbot surfaces a configuration error. `GEMINI_API_KEY` (no prefix) is also accepted as a fallback. | [Google AI Studio](https://aistudio.google.com/app/apikey). | Leave blank — only the AI chatbot breaks. |
| `VITE_ROUTEIT_ROOT_DOMAIN` | Optional | Overrides the apex domain used by `utils/tenantHost.ts` for tenant subdomain resolution. | n/a | `routeit.live` (built-in fallback). |
| `VITE_API_TIMEOUT_MS` | Optional | Request timeout for `services/http.ts`. | n/a | `15000` (15 s). |
| `VITE_API_DEBUG` | Optional | Set to `'true'` to enable verbose API logging. Auto-on in `import.meta.env.DEV`. | n/a | unset. |

> Note: `VITE_API_BASE_URL` and `VITE_MAPBOX_TOKEN` are **not** used by this codebase. The actual API var is `VITE_ROUTEIT_API_BASE_URL`, and Mapbox is not currently a supported map provider — Google Maps and OSM/Leaflet are the two options.

---

## Pointing the frontend at a local backend

The backend (`routeit-api`) is a Laravel 12 service in a sibling repo. Clone it next to this one:

```
GitHub/
  routeit/        ← you are here
  routeit-api/    ← Laravel API
```

Once `routeit-api` is running locally, set `VITE_ROUTEIT_API_BASE_URL` in your `.env` to whatever host it serves on. Two common setups:

- **Laravel Herd / Valet**: `VITE_ROUTEIT_API_BASE_URL=http://routeit-api.test/api`
- **`php artisan serve`**: `VITE_ROUTEIT_API_BASE_URL=http://localhost:8000/api`

Restart `npm run dev` after changing `.env` — Vite reads env vars at startup, not at request time.

For backend bootstrap (PHP, Composer, database, migrations, seeders), follow the `routeit-api` `SETUP.md`.

### `X-Tenant-Domain` header

All tenant-scoped requests carry an `X-Tenant-Domain` header so the backend's `ResolveTenant` middleware can scope the request to one tenant. The frontend injects it automatically from the active session — see [`docs/DOMAIN-ARCHITECTURE.md`](docs/DOMAIN-ARCHITECTURE.md) for the full domain model and request flow.

---

## Common gotchas

- **CORS in dev** — the API's `ApiCors` middleware allows `http://localhost:3000`, `http://127.0.0.1:3000`, the `5173` equivalents, and any `*.routeit.live` subdomain. If you run the dev server on a non-standard port (e.g. `--port 5174`), you need to add that origin to the backend's CORS allow-list. Symptom: browser console shows `No 'Access-Control-Allow-Origin' header`.
- **OSRM rate limiting** — the public demo at `router.project-osrm.org` returns 429 under load. Routing degrades gracefully (distance-only haversine totals, no polyline geometry — no misleading straight pin-to-pin lines) but maps will look bare. Override `VITE_OSRM_BASE_URL` to a self-hosted instance for sustained use.
- **Dark mode** — the dashboard dark-mode toggle persists to `localStorage` under the key `routeit_dashboard_dark_mode` (driver app uses `routeit_driver_dark_mode`). To reset, run `localStorage.removeItem('routeit_dashboard_dark_mode')` in the browser console. Implementation lives in `utils/dashboardDarkMode.ts`.
- **Tenant subdomains locally** — `localhost` is detected as the main domain. To exercise tenant flows, add a host file entry like `127.0.0.1 testmerchant.routeit.live` and visit `http://testmerchant.routeit.live:3000`. Detail in `docs/DOMAIN-ARCHITECTURE.md` → "Testing Guide".
- **Vite env vars need restart** — editing `.env` does not hot-reload. Stop and restart `npm run dev`.

---

## What lives where

| Path | Contents |
|------|----------|
| `views/` | Page-level components grouped by surface: `landing/`, `auth/`, `dashboard/` (merchant), `admin/` (platform admin), `tenant/` (customer + driver), `tracking/` (public tracking). |
| `components/` | Reusable UI: `common/` shared widgets (including `common/maps/`), `landing/` marketing-site pieces, `notifications/` toast/banner system. |
| `services/` | API clients and stateful stores. One module per domain (`auth`, `orders`, `drivers`, `dispatch`, `routing`, `gemini`, `mapProviderStore`, etc.). All HTTP goes through `services/http.ts`. |
| `data/` | Static seed/mock data and the feature catalog used by landing pages (`featureCatalog.tsx`, `mockDashboardData.ts`, `landingAssetImages.ts`). |
| `styles/` | Global CSS — single `app.css` file consumed by `index.tsx`. Tailwind v4 is wired through `@tailwindcss/vite`. |
| `i18n/` | Translation dictionaries. `i18n/driverDictionary.ts` plus the much larger `translations.ts` at the repo root. |
| `utils/` | Cross-cutting helpers (formatting, hooks like `useRoute`, dark-mode persistence, phone validation, CSV export). |
| `layouts/` | Layout wrappers (currently `LandingLayout.tsx`). |
| `App.tsx` | Top-level router, domain detection, auth guard wiring. |
| `index.tsx` | Vite entry point. |
| `index.html` | HTML shell. |

---

## Further reading

- [`docs/DEVELOPMENT_RULES.md`](docs/DEVELOPMENT_RULES.md) — project-wide UI capitalization conventions (sentence case, proper-noun rules).
- [`docs/DEVELOPMENT_RULES.md`](docs/DEVELOPMENT_RULES.md) — coding rules and patterns.
- [`docs/DOMAIN-ARCHITECTURE.md`](docs/DOMAIN-ARCHITECTURE.md) — multi-tenant domain model, auth flows, `X-Tenant-Domain` header, OTP, CORS.
- [`docs/WHATS_BUILT.md`](docs/WHATS_BUILT.md) — current feature inventory.
- [`docs/WHATS_MISSING.md`](docs/WHATS_MISSING.md) — known gaps.
- [`docs/IMPROVEMENTS.md`](docs/IMPROVEMENTS.md) — improvement backlog.
