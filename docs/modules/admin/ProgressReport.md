# Progress report

> Module: `admin` · Source: [views/landing/ProgressReportView.tsx](../../../views/landing/ProgressReportView.tsx) · Route `/admin/progress` · Documented from current code

## Route(s)
- `/admin/progress` — apex domain (routeit.live). Mounted in [App.tsx](../../../App.tsx) inside the `<Route element={<ActorGuard allowedActors={['platform_admin']} loginPath="/admin/login" />}>` block, nested under `<AdminLayout />` (`<Route path="progress" element={<ProgressReportView />} />`). Guard: **platform_admin only** — unauthenticated/non-admin actors are bounced to `/admin/login`.

## Purpose
An internal, admin-only build tracker. It renders a hand-maintained, module-by-module checklist of every feature in the platform (public site, merchant/customer/driver/admin panels, backend domains, infrastructure) and marks each line item as `Todo`, `Partial`, or `Done`. It is a living document: the default status of each item is baked into the source file (`MODULES` array), and any admin can click to flip a status, add a free-text note, or reset to default. Overrides + notes persist server-side (shared with all admins) and mirror to `localStorage` for offline use.

Despite living in `views/landing/`, this is not a marketing page — it is the platform team's internal progress dashboard, gated behind the platform-admin guard.

## Layout & on-screen sections
Top to bottom inside a `max-w-6xl` container (page is `pt-24` to clear the fixed landing nav):

1. **Header** — two pill badges (`Internal · Living document`, plus a live sync-status badge that reads `Loading…` / `Synced` / `Saving…` / `Saved` / `Offline` / `Sync error`), the `RouteIT Progress Report` title, an instructional paragraph, and a small italic `syncMessage` line describing the last sync result.
2. **Overall progress card** — a big computed completion percentage (`done + partial*0.5 / total`), a `done · partial · todo · total` count line, three action buttons (**Expand all**, **Collapse all**, **Reset all**), a green progress bar, and a 3-up grid of `Done` / `Partial` / `Todo` count tiles.
3. **Panel tabs** — `All`, `Public site`, `Merchant panel`, `Customer panel`, `Driver panel`, `Admin panel`, `Backend / API`, `Infrastructure`, each with an item count. Selecting one filters the module list to that panel.
4. **Search + status filter row** — a free-text search input (matches item label or detail text) plus four status filter buttons (`All`, `Todo`, `Partial`, `Done`) with live counts.
5. **Module list** — one collapsible card per module. The card header shows module name, a panel badge, a category badge, the module blurb, a per-module progress bar/percentage, and per-status dot counts. Expanding a module reveals its checklist items.
6. **Item rows** — each item shows a status dot, a label (strikethrough when `done`), an optional truncated note, and a clickable status pill. Clicking the pill cycles `Todo → Partial → Done`. Clicking the row expands an inline panel with the full `details` text, a note `textarea` (saved on blur), three explicit status buttons, a `Reset` button (only if an override exists), and the raw item `id`.
7. **Footer help box** — a slate panel explaining how persistence works, naming the API endpoint and `localStorage`, and pointing at `TEMP_FILES.md`.

## Components used
- [SEO](../../../components/common/SEO.tsx) — sets the page `title` / `description` (`RouteIT - Internal Progress Report`).
- No shared `DataTable` / `MapContainer` / `EmptyState` / `InlineLoader` — the entire UI (cards, progress bars, pills, collapsible rows, inline note editor) is built inline with Tailwind in this single file. There are no child components imported from sibling folders; the page is self-contained.

## Data & API
Consumes [services/progressReport.ts](../../../services/progressReport.ts), which talks to the Laravel API at `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`). All requests go through `fetchWithDiagnostics` + `parseApiEnvelope` from [services/http.ts](../../../services/http.ts).

| Function | Method + path | When called |
| --- | --- | --- |
| `fetchProgressOverrides()` | `GET /platform/progress-report/items` | once on mount (`useEffect`) to hydrate overrides |
| `upsertProgressOverride(itemId, status, note)` | `PUT /platform/progress-report/items/{id}` | on every status flip and note blur |
| `deleteProgressOverride(itemId)` | `DELETE /platform/progress-report/items/{id}` | on per-item `Reset`, and once per override on `Reset all` |

- **No polling.** Data is fetched exactly once on mount; there is no interval refresh. Writes are fire-and-forget per interaction.
- **Live API** for the override layer (status/note persistence is real and shared across admins).
- The **default checklist itself is local/static** — the `MODULES` array (and each item's default `status` / `defaultNote`) is hard-coded in `ProgressReportView.tsx`. The API only stores per-item *overrides*; resolved status = override ?? baked-in default.
- The API response shape (`ProgressOverride`) includes `item_id`, `status`, `note`, `updated_by`, `updated_at` (envelope: `{ items: [...] }` for list, `{ item: {...} }` for single).

## State & interactions
Key local state in `ProgressReportView`:
- `overrides` (`Record<itemId, { status, note }>`) — initialized from `localStorage` (`STORAGE_KEY = 'routeit_progress_report_v2'`), replaced by server data on successful fetch.
- `syncStatus` / `syncMessage` — drive the header sync badge and italic status line.
- `activePanel` — selected panel tab (`'all'` default).
- `filter` — status filter (`'all' | 'todo' | 'partial' | 'done'`).
- `search` — free-text query (matches `label` + `details`).
- `collapsedModules` / `expandedItems` — per-id open/close maps.
- `draftNotes` — in-flight textarea values keyed by item id.

Interactions:
- **Cycle status** — clicking a row's status pill calls `setItemStatus(id, nextStatus(current), note)`; optimistically updates state + `localStorage`, then `PUT`s. `STATUS_ORDER = ['todo','partial','done']`.
- **Set explicit status** — the three buttons in the expanded panel set status directly (active one gets a colored ring).
- **Edit note** — typing updates `draftNotes`; on `blur`, if changed, `setItemNote` persists it (empty string is normalized to `null`).
- **Reset item** — `resetItem(id)` deletes the override (server + local) and reverts to the baked-in default. Only shown when an override exists.
- **Reset all** — `confirm()` prompt, then deletes every override via `Promise.all`. Warns it "Affects everyone."
- **Expand all / Collapse all** — bulk toggle module collapse state.
- **Edit-mode (amber):** there is no separate amber edit mode here; the `Partial` status uses the amber palette (`STATUS_STYLES.partial`), which is the only amber treatment on the page.
- No deep-links / URL-synced filters — all filter/search/panel state is in-memory only.
- The whole page is wrapped in `data-no-sentence-case="true"`, so it is an intentional opt-out from the repo's sentence-case lint (titles like `RouteIT Progress Report` and status labels `Done` / `Partial` / `Todo` are kept as-is).

## Dialogs & modals
No modal components. The only modal-like interaction is the native `confirm()` dialog fired by **Reset all**. Item details and the note editor expand inline within the row, not in an overlay.

## Empty, loading & error states
- **Loading** — on mount the sync badge shows `Loading…`; the checklist still renders immediately from `localStorage` defaults, so there is no blocking spinner.
- **Server unavailable / offline** — fetch failure sets `syncStatus='offline'`, badge turns amber, message reads `Server unavailable - using local overrides. (…)`. The page keeps working against `localStorage`.
- **Write error** — a failed `PUT`/`DELETE` sets `syncStatus='error'` (rose badge) with a message like `Saved locally only - …` / `Reset locally only - …`; the optimistic local change is retained.
- **No data** — there is no true empty state for the checklist itself (modules are always present from the static array). When a search/filter excludes every item in a module, that module card is hidden (`if (visibleItems.length === 0 && (search || filter !== 'all')) return null`); if everything is filtered out, the module list simply renders empty.

## File map
This page is a single self-contained file — it has no `components/`, `dialogs/`, `filters/`, `main/`, or `tabs/` subfolders.
- [views/landing/ProgressReportView.tsx](../../../views/landing/ProgressReportView.tsx) — the whole page: `MODULES` static checklist data, `STATUS_STYLES` / `PANELS` style maps, `localStorage` helpers, and the `ProgressReportView` component.
- [services/progressReport.ts](../../../services/progressReport.ts) — the three API calls (fetch / upsert / delete overrides).
- [components/common/SEO.tsx](../../../components/common/SEO.tsx) — head tags.

(The sibling files in `views/landing/` — `HomeView`, `PricingView`, `FAQView`, etc. — are unrelated public marketing pages and are not composed by this view.)

## Notes
- **Lives in `views/landing/` but is an admin page.** The folder is a historical artifact; routing in [App.tsx](../../../App.tsx) places it under the platform-admin guard and `AdminLayout`, not the public landing layout.
- **Resolved status is a merge:** `override.status ?? item.status` (default) and `override.note ?? item.defaultNote ?? null`. The percentage math weights `partial` as half (`(done + partial*0.5)/total`).
- **Shared, not per-user:** writes have no auth-scoping in the service call — the in-app copy explicitly says changes are "visible to everyone" and Reset all "Affects everyone." `updated_by` is accepted by the service but the UI passes no value (always `null`).
- **No polling / realtime** — single fetch on mount; refresh requires a page reload.
- The footer references `TEMP_FILES.md` as the pre-launch cleanup list — this whole view is intended to be an internal tool, not a launched surface.
