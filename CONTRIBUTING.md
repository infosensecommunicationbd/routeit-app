# Contributing to Routeit

Thanks for working on Routeit. This document captures how we branch, commit, open pull requests, and the code-style references every change must respect. Skim it before your first PR; come back to it when something feels ambiguous.

---

## Branch strategy

We branch off `main` for every change. `main` is always deployable.

Use a short, kebab-cased descriptor with one of the following prefixes:

- `feat/` — new user-facing functionality (e.g. `feat/multi-stop-routes`)
- `fix/` — bug fixes (e.g. `fix/track-page-empty-url-guard`)
- `chore/` — tooling, dependency bumps, build config, internal cleanup (e.g. `chore/bump-vite-6`)
- `docs/` — documentation-only changes (e.g. `docs/contributing-guide`)

Keep branch names short. Reference an issue or ticket number after the prefix when one exists (e.g. `fix/1234-driver-zone-picker`). Delete the branch after the PR merges.

---

## Commit message conventions

Commits use a short, imperative summary on a single line. The dominant pattern in our history is:

```
<Scope>: <imperative summary>
```

`<Scope>` is the area, view, or component touched (`PublicTrackView`, `Labels`, `MapShell`, `Tracking`, `Maps`, `Print`, `Team roles`, etc.). The summary starts with a verb and reads as a command. Keep the whole line under ~72 characters when you can.

Real examples from the log:

- `PublicTrackView: pin footer to bottom on short pages`
- `Labels: drop the ITEMS cell, leave just WEIGHT and TOTAL`
- `MapShell: move Map layers to the top of the right-edge column`

A scope is not mandatory for cross-cutting work. When you skip it, still lead with an imperative verb (`Restore proper-noun capitalization missed by sentence-case sweep`). Avoid `edit`, `fix`, `update`, `WIP`, or other empty summaries — the log already has enough of those and we are trying to do better.

If a commit needs explanation beyond the summary, leave a blank line and add a short body that focuses on the why, not the diff.

---

## Pull request process

1. Push your branch and open a PR against `main`. The PR template will pre-fill the body — fill in every section.
2. Keep PRs focused. Smaller diffs review faster and revert cleanly.
3. CI must be green before review. Don't merge with red checks.
4. Resolve every review conversation before merging. Ask the reviewer to resolve if you disagree; don't dismiss silently.
5. UI changes require screenshots (light + dark mode where the surface supports it). Animated GIFs or short screen recordings are welcome for interaction changes.
6. The author merges after approval. Prefer "Squash and merge" so the resulting commit on `main` follows the message conventions above. Edit the squash subject to match before clicking merge.
7. Don't force-push to shared branches. Force-push only your own feature branch, never `main` or `staging`.

Reviewers: a repo maintainer reviews. Tag a domain owner if your change touches an area you don't normally work in (maps, dispatch, billing, multi-tenant routing).

---

## Code style

`docs/DEVELOPMENT_RULES.md` is the authoritative code-style reference. Read it once end-to-end and follow it. Highlights:

- Reuse existing components (`DataTable`, `SharedUI`, layout templates) before building new ones.
- Keep files small. Decompose views the way `views/dashboard/orders/` and `views/dashboard/home/` do (`constants.ts`, `types.ts`, `data.ts`, `components/`, `dialogs/`, slim main view under ~400 lines).
- TypeScript strict mode is on. Tailwind v4 utilities only (`bg-linear-to-br`, not `bg-gradient-to-br`).
- Multi-tenant: every API request needs `X-Tenant-Domain`. Use `detectDomain()` from `services/tenant.ts`.
- Dark mode: stick to standard Tailwind gray/color classes covered by the overrides in `styles/app.css`.

### UI text capitalization

All user-visible UI text is **sentence case**, with proper nouns and known acronyms preserved. The full rule lives in [`docs/DEVELOPMENT_RULES.md`](./docs/DEVELOPMENT_RULES.md) — read it before authoring or editing any string the user will see (including `aria-label`, `alt`, `title`, `placeholder`, tooltip, and printable surfaces). Write strings in sentence case at authoring time so no follow-up sweep is needed.

---

## Finishing work

If your task touches both `routeit` (this repo) and `routeit-api`, push commits to **both** repos when you finish. Don't force-push, and don't fabricate empty commits to match — only push real work. The two repos move together; leaving one half-pushed breaks the next person's local checkout.

---

## Open punch list

Before starting new feature work, check the open backlog so you don't duplicate something already planned:

- `docs/WHATS_MISSING.md` — gap analysis vs competitors, prioritized feature list, status per item
- `C:\Users\Administrator\.claude\plans\check-the-full-app-bright-lighthouse.md` — current full-app audit plan and remaining items

When you close out an item from either list, update the source so the next contributor sees the new state.
