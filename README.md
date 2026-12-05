# Routeit

A multi-tenant delivery and dispatch SaaS. Merchants plan and assign deliveries, drivers complete them, and customers track orders live.

**Live site:** [https://routeit.live](https://routeit.live)

This repository is the web app (React / Vite / TypeScript). The Laravel REST API that powers it is kept in a private repo.

## Features

- **Multi-tenant platform** — the marketing site and merchant dashboard live on `routeit.live`; each merchant’s customers and drivers use a tenant subdomain (`*.routeit.live`) or a custom domain.
- **Merchant dashboard** — orders (including an add-order wizard), drivers, dispatch, customers, analytics, payments, support tickets, and settings. Most of these screens talk to the Laravel API.
- **Customer and driver portals** — tenant-scoped login, deliveries, referrals, and related flows.
- **Public order tracking** — a shareable `/track/:token` page with a live map, status timeline, ETA, and proof of delivery.
- **Maps and routing** — Google Maps or OpenStreetMap / Leaflet, with road-snapped polylines via OSRM.
- **Payments** — Stripe Payment Element for customer wallet top-ups. Secret and webhook keys stay on the API.
- **Landing-page AI chatbot** — Gemini-powered text (and voice) chat, enabled only when a Gemini key is provided.
- **Tests** — Vitest (with Testing Library) for unit and component tests.

## Stack

| Layer | What’s used |
| --- | --- |
| Frontend | React 19, Vite 6, TypeScript, Tailwind CSS v4, React Router |
| Backend | A Laravel REST API (private repo), Laravel Sanctum auth |
| Maps | Google Maps JavaScript API, OpenStreetMap / Leaflet, OSRM |
| Payments | Stripe (`@stripe/stripe-js`) |
| AI | Google Gemini (`@google/genai`) |
| Tests | Vitest, Testing Library |

The frontend is deployed on Vercel. API calls go through `services/http.ts` and use `VITE_ROUTEIT_API_BASE_URL`.

## Run it locally

You need **Node.js 20+** (Node 22 works) and npm 10+.

```bash
git clone https://github.com/infosensecommunicationbd/routeit-app.git
cd routeit-app
cp .env.example .env
# edit .env — see below
npm install
npm run dev
```

The dev server listens on [http://localhost:3000](http://localhost:3000).

Other scripts:

```bash
npm run build     # production build → dist/
npm run preview   # serve the dist/ build locally
npm test          # Vitest
```

### Environment variables

Secrets and keys are supplied by environment variables. Copy `.env.example` to `.env` and fill in only what you need. Never commit `.env`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_ROUTEIT_API_BASE_URL` | Yes, for live data | Laravel API root. Landing pages and mock data work without it. Auth, orders, drivers, and dispatch need a running API. Local examples: `http://routeit-api.test/api` or `http://localhost:8000/api`. |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional | Google Maps JS key. Leave the placeholder to use OpenStreetMap. |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Optional | Stripe publishable key (`pk_test_…` locally). Secret keys belong on the API, not here. |
| `VITE_GEMINI_API_KEY` (or `GEMINI_API_KEY`) | Optional | Enables the landing-page chatbot. Leave blank to disable it. |
| `VITE_OSRM_BASE_URL` | Optional | OSRM host for road-snapped routes. Defaults to the public demo, which is rate-limited. |
| `VITE_ROUTEIT_ROOT_DOMAIN` | Optional | Apex domain for tenant subdomains. Defaults to `routeit.live`. |
| `VITE_API_TIMEOUT_MS` | Optional | HTTP timeout in milliseconds. Defaults to `15000`. |
| `VITE_API_DEBUG` | Optional | Set to `true` for verbose API logging. |

Vite only exposes names prefixed with `VITE_` to client code, and those values are baked into the browser bundle. Do not put server-side secrets in a `VITE_` variable. Restart `npm run dev` after editing `.env`.

A local API is optional for browsing the landing pages. For sign-in and live data, run the private `routeit-api` Laravel app and point `VITE_ROUTEIT_API_BASE_URL` at it. After changing `.env`, restart the dev server — Vite reads env vars at startup.

More detail is in [SETUP.md](SETUP.md) and [DEPLOYMENT.md](DEPLOYMENT.md).
