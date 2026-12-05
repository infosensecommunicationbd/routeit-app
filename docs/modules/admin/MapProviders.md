# Admin map providers

> Module: `admin` · Source: [views/admin/AdminMapProvidersView.tsx](../../../views/admin/AdminMapProvidersView.tsx) · Route `/admin/map-providers` · Documented from current code

## Route(s)
- `/admin/map-providers` — admin apex (the `/admin/*` tree), rendered inside [AdminLayout.tsx](../../../views/admin/AdminLayout.tsx)'s `<Outlet />`. Guarded twice: an `ActorGuard allowedActors={['platform_admin']}` wraps the whole `/admin` route group in [App.tsx](../../../App.tsx) (redirect to `/admin/login`), and `AdminLayout` re-checks `actorType === 'platform_admin'` as defence in depth.

## Purpose
Platform-admin screen for curating which map services merchants may pick from. The admin pastes the platform-owned API credentials for each provider here; merchants never see or manage keys, they only choose from the providers the admin has **enabled**. Enabling/disabling a provider controls whether it shows up in merchant Settings; disabling hides it without deleting the stored config.

In practice the page is also the live editor for the Google Maps JS API key the rest of the app renders maps with — saving the Google Maps card writes through to the shared key store so any mounted Google map re-renders without a reload.

## Layout & on-screen sections
Top to bottom (single scroll column, `space-y-6`):

1. **Header card** — "Platform settings" eyebrow, `Map providers` heading, an explainer line, and an `Add provider` button (top-right) that opens the add modal.
2. **Provider card grid** (`sm:grid-cols-2 lg:grid-cols-3`) — one card per configured provider. Each card shows a colored monogram tile (G / MB / OS / H / BD), the provider name, the first sentence of its description, a status pill (`Available to merchants` green vs `Disabled` grey), the masked API key with a reveal/hide eye toggle (or a green `No API key required (free)` line), and an action row: `Disable`/`Enable`, `Edit key` (only when a key exists), and a red delete (X) button. Disabled cards render dashed-border + `opacity-60`.
3. **Empty state** (only when `providers.length === 0`) — a dashed full-width panel: "No map providers configured".
4. **Info box** — blue "How it works" callout explaining that keys are stored on the platform and only enabled providers reach merchants.
5. **Add provider modal**, **Edit key modal**, and a bottom-right **toast** render conditionally on top of the page.

## Components used
This view is fully self-contained — no shared DataTable / MapContainer / EmptyState / InlineLoader. The provider cards, both modals, the empty state, and the toast are all inline JSX in [AdminMapProvidersView.tsx](../../../views/admin/AdminMapProvidersView.tsx). Page chrome (sidebar, brand, "Logged in as", log out) comes from [AdminLayout.tsx](../../../views/admin/AdminLayout.tsx).

The provider catalog is a local constant `MAP_PROVIDER_OPTIONS` (Google Maps, Mapbox, OpenStreetMap (Leaflet), HERE Maps, Baidu Maps), each entry carrying a description and a `fields` list describing its credential inputs (`api_key` / `access_token` / `ak`; OpenStreetMap has none).

## Data & API
No REST API. The only import is [services/mapProviderStore.ts](../../../services/mapProviderStore.ts), and only two functions from it:

- `getGoogleMapsApiKey()` — read on mount inside `buildInitialProviders()` to seed the Google Maps card's key from the localStorage override (`routeit:google_maps_api_key`) or the `VITE_GOOGLE_MAPS_API_KEY` build-time env var.
- `setGoogleMapsApiKey(key | null)` — called on add (when slug is `google_maps`), on edit-save, and on delete (passes `null` to clear) so the shared key store and any mounted Google map stay in sync.

Everything else is **mock/local React state**. `buildInitialProviders()` seeds three dummy rows (Google Maps enabled with the persisted key, OpenStreetMap enabled, Mapbox disabled with a redacted placeholder token dated `2026-02-20`). Add / toggle / edit / delete mutate the in-memory `providers` array only — they do **not** persist to any backend, and there is no polling. The non-Google providers' keys live nowhere beyond component state and are lost on reload. Note `mapProviderStore.ts` itself does talk to `PUT /platform/merchant/map-settings` via `updateMapSettings`, but that path is the merchant-side provider selection and is **not** invoked from this admin view.

## State & interactions
Local `useState`:
- `providers: MapProvider[]` — the card list (seeded once via lazy initializer).
- `showAddModal`, `editProvider`, `addSlug`, `addCredentials` — add/edit modal state.
- `showKeys: Record<id, boolean>` — per-card reveal/hide of the masked key.
- `toast` — transient confirmation string, auto-cleared after 3000ms by `flash()`.

Actions:
- **Add** (`handleAdd`) — derives a single `apiKey` from `api_key || access_token || ak`, appends a new provider (`enabled: true`), and on `google_maps` writes the key to the store. The modal's confirm button is disabled until a slug is chosen and (for keyed providers) at least one credential is non-empty.
- **Toggle** (`handleToggle`) — flips `enabled`; flashes enabled/disabled toast.
- **Edit key** (`handleSaveEdit`) — saves the edited key back into the row; on `google_maps` writes through to the store (empty string clears it via `null`).
- **Delete** (`handleDelete`) — `window.confirm()` guard, removes the row, and on `google_maps` clears the stored key.
- **Reveal/hide** — eye button toggles `showKeys[provider.id]` between the real key and a dot mask.

There is no edit-mode (amber) banner, no filters, no view-mode toggle, no bulk actions, and no deep-linking on this page.

## Dialogs & modals
- **Add map provider modal** — fixed overlay (`bg-black/40 backdrop-blur-sm`). A `<select>` lists only providers not `alreadyAdded` (dedup by slug); choosing one shows its full description, renders the matching credential `<input type="password">` field(s), and for OpenStreetMap shows a green "no API key required" notice instead. Footer: `Cancel` / `Add provider`.
- **Edit API key modal** — narrower overlay titled `Edit API key - {name}`, a single text input bound to `editProvider.apiKey`, footer `Cancel` / `Save`.
- **Confirm dialog** — native `window.confirm` on delete (not a custom modal).
- **Toast** — bottom-right slate pill for add/toggle/edit/delete confirmations.

## Empty, loading & error states
- **Empty** — when no providers remain, a dashed-border panel ("No map providers configured" / "Add at least one map provider for merchants to use") spans the grid.
- **Loading** — none; data is synchronous local state, nothing is fetched.
- **Error** — none surfaced; mutations are in-memory and cannot fail. The only failure-capable path (`setGoogleMapsApiKey`) writes to localStorage with internal try/catch and never throws to the view.

## File map
The page is a single file. Sibling admin views in the same folder:
- [views/admin/AdminMapProvidersView.tsx](../../../views/admin/AdminMapProvidersView.tsx) — this page (cards, modals, toast all inline).
- [views/admin/AdminLayout.tsx](../../../views/admin/AdminLayout.tsx) — sidebar shell + `platform_admin` guard.
- [views/admin/AdminDashboardView.tsx](../../../views/admin/AdminDashboardView.tsx), [views/admin/AdminMerchantsView.tsx](../../../views/admin/AdminMerchantsView.tsx), [views/admin/AdminPayoutsView.tsx](../../../views/admin/AdminPayoutsView.tsx) — other `/admin/*` pages.
- [services/mapProviderStore.ts](../../../services/mapProviderStore.ts) — shared provider/key store this view reads and writes for Google Maps.

## Notes
- **Provider propagation is now consistent across every surface.** The tenant's chosen provider (`tenants.map_provider`, set from merchant Settings → Map and cached via [services/mapProviderStore.ts](../../../services/mapProviderStore.ts)) is exposed on the customer (`/auth/me`), driver (`/driver/me`), and public-tracking payloads. The customer and driver layouts call `hydrateMerchantMapProvider()` on mount, and the public tracking page passes the provider straight to `DeliveryMap` — so the merchant, customer, driver, and public maps all render the same provider instead of silently falling back to OpenStreetMap on the non-merchant surfaces.
- **Mock-backed, except Google Maps.** Despite older summaries describing full "CRUD management", only the Google Maps key is actually persisted (to localStorage via `mapProviderStore`). All other provider rows, their keys, and the enable/disable state live in component state and reset on reload. TODO(api): there is no admin endpoint to persist the provider catalog or non-Google keys.
- The add-modal confirm `disabled` expression returns a truthy `length` value rather than a strict boolean, so for keyed providers with no credentials entered the button is disabled (works), but the typing is loose — worth tightening if touched.
- "How it works" copy promises keys are "stored securely on the platform"; that is aspirational for everything except the Google Maps key, which is stored client-side in localStorage, not server-side.
- All visible strings follow sentence case per project convention; brand names (Google Maps, Mapbox, OpenStreetMap, HERE Maps, Baidu Maps) keep their canonical casing.
