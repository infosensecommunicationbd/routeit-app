# Help center

> Module: `admin` · Source: [views/admin/AdminHelpCenterView.tsx](../../../views/admin/AdminHelpCenterView.tsx) · Route `/admin/help-center` · Documented from current code

## Route(s)
- `/admin/help-center` — apex domain (routeit.live). Mounted in [App.tsx](../../../App.tsx) inside the `<ActorGuard allowedActors={['platform_admin']} loginPath="/admin/login" />` block, nested under `<AdminLayout />` (`<Route path="help-center" element={<AdminHelpCenterView />} />`). Guard: **platform_admin only**.
- Public counterpart: `/help-center` ([views/landing/HelpCenterView.tsx](../../../views/landing/HelpCenterView.tsx)) gallery + `/help-center/:slug` ([views/landing/HelpArticleView.tsx](../../../views/landing/HelpArticleView.tsx)) article page, both unauthenticated.

## Purpose
The admin Help Center is the CMS for the public `/help-center` knowledge base. Every article is a row in the `help_center_documents` table (platform-wide, not tenant-scoped). Admins create, edit, publish/unpublish, reorder, and delete articles here; the public page reads the published rows live, so **a save in the admin shows up on the public page immediately — no code change or deploy**.

Initial content is generated once from our developer `docs/**/*.md` files (see *How to update* below). After that, the admin/DB is the source of truth.

## Layout & on-screen sections
- **List view** — header with **View public page** (opens `/help-center`) and **New document**; a table of every doc (incl. drafts) showing title + `/slug`, category, a **Published / Draft** status pill, and per-row **Edit** / **Delete**.
- **Editor view** — a back arrow + **Save document**; a two-pane form: a large markdown body editor with **Write / Preview** tabs (Preview renders through the shared [Markdown](../../../components/common/Markdown.tsx) component), and a meta panel for `Title`, `Slug` (auto from title if blank), `Category` (free text + datalist of existing categories), `Summary` (the gallery-card blurb), `Sort order`, and a `Published` toggle.

## Data & API
Service: [services/helpCenter.ts](../../../services/helpCenter.ts). Backend: `HelpCenterController` (Platform domain, routeit-api), table `help_center_documents`, seeder `HelpCenterDocumentsSeeder`.

- Public (no auth): `GET /platform/help-center/documents` (list, no body), `GET /platform/help-center/documents/{slug}` (full article).
- Admin (`auth:sanctum` + `actor:platform_admin`): `GET /platform/admin/help-center/documents`, `POST /documents`, `PATCH /documents/{id}`, `DELETE /documents/{id}`.

Fields per row: `slug` (unique), `title`, `category`, `summary`, `body` (markdown), `source_path` (provenance — the `docs/` file it came from, null for admin-authored), `sort_order`, `is_published`, `updated_by`.

## How to update the Help Center

There are two ways to change what appears on `/help-center`:

### A. Edit content (the normal way — no deploy)
Use the admin UI at `/admin/help-center`:
1. Sign in as a platform admin → **Help center** in the sidebar.
2. **New document**, or **Edit** an existing one.
3. Fill in title / category / summary / body (markdown). Use the **Preview** tab to check rendering.
4. Toggle **Published** on to make it live (off = draft, hidden from the public page).
5. **Save document** — the change is live on `/help-center` (and `/help-center/:slug`) on the next page load. Unpublishing or deleting removes it from the public list immediately (`:slug` then returns 404).

`sort_order` orders articles within a category (lower first); `category` drives the public gallery's filter sidebar.

### B. Bulk (re)generate from the docs/*.md files
The first-time corpus comes from our module docs. To refresh or add to it from `docs/`:

1. Edit the relevant `docs/modules/{auth,dashboard,customer,driver,tracking}/*.md` files (the user-facing modules — `admin` and the top-level architecture/mobile docs are intentionally excluded).
2. Regenerate the seed JSON (frontend repo):
   ```
   node scripts/buildHelpCenterSeed.mjs
   ```
   This writes `../routeit-api/database/seed-data/help-center.json`, deriving title/category/summary/slug and **sanitizing** the body (see below).
3. Seed (routeit-api repo):
   ```
   php artisan db:seed --class=HelpCenterDocumentsSeeder
   ```

**One-time-seed semantics:** the seeder is `firstOrCreate` keyed by `slug`, so re-running only **inserts new** docs — it never overwrites an article you've edited in the admin. To force existing rows to match the regenerated md (e.g. a content refresh that should clobber the seed rows), truncate the table first (`HelpCenterDocument::truncate()`), then reseed — but only do this while the rows are still untouched seed data, never after real admin edits exist.

To add a whole new category from a new module, add it to the `MODULES` map in `scripts/buildHelpCenterSeed.mjs`.

## Security — published content must stay sanitized
The `docs/` files are developer docs; the help center is **public**. `scripts/buildHelpCenterSeed.mjs` strips the disclosure-heavy sections (`Route(s)`, `Components used`, `Data & API`, `State & interactions`, `Notes`, `File map`) and redacts any stray API endpoints, source-file paths, env vars, internal hostnames, and auth/session mechanics. Keep that intact, and apply the same rule by hand when authoring in the admin UI. Full rule + invariant grep: see the **"Help Center content — must stay security-sanitized"** section in [docs/DEVELOPMENT_RULES.md](../DEVELOPMENT_RULES.md).

## File map
- [views/admin/AdminHelpCenterView.tsx](../../../views/admin/AdminHelpCenterView.tsx) — admin list + editor.
- [views/landing/HelpCenterView.tsx](../../../views/landing/HelpCenterView.tsx) — public gallery; [views/landing/HelpArticleView.tsx](../../../views/landing/HelpArticleView.tsx) — public article.
- [components/common/Markdown.tsx](../../../components/common/Markdown.tsx) — shared renderer (article + admin preview).
- [services/helpCenter.ts](../../../services/helpCenter.ts) — public + admin API client.
- [scripts/buildHelpCenterSeed.mjs](../../../scripts/buildHelpCenterSeed.mjs) — md → sanitized seed JSON generator.
- routeit-api: `HelpCenterController`, `HelpCenterDocument` model, `help_center_documents` migration, `HelpCenterDocumentsSeeder`, `database/seed-data/help-center.json`.
