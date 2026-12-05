# Audit log

> Module: `admin` · Source: [views/admin/AdminAuditLogView.tsx](../../../views/admin/AdminAuditLogView.tsx) · Route `/admin/audit` · Documented from current code

## Route(s)
- `/admin/audit` — apex routeit.live admin panel (rendered inside [AdminLayout](../../../views/admin/AdminLayout.tsx) via `<Outlet/>`); guarded by `ActorGuard allowedActors={['platform_admin']}` in [App.tsx](../../../App.tsx). The endpoint additionally requires the `platform.audit.view` permission.

## Purpose
Every state-changing action taken from the platform console, in one filterable list: who did it, what they did it to, what changed, and when.

This is distinct from the per-merchant activity log on the merchant detail modal. That one answers "what has happened to this merchant"; this one answers "what has this admin done", across every merchant, and it stays readable when a tenant database is suspended, migrated, or dropped — which is exactly when the record matters most.

The log is append-only. There is no edit or delete endpoint, and there should never be one.

## Layout & on-screen sections
Top to bottom:
1. **Page header** — shared [AdminPageHeader](../../../views/admin/components/AdminPageHeader.tsx), eyebrow `Overview`.
2. **Filter bar** — search box, action select, admin select, merchant select, from/to date inputs, and a `Clear filters` button that appears only once a filter is set.
3. **Entry list** — one row per entry, newest first, each with a category colour stripe down its left edge.
4. **Pagination** — page position, total count, and previous/next, rendered only when there is more than one page.

### Entry row
Each row shows the action label as a chip, the merchant id when the action concerns one, a one-line summary, the acting admin's name and email, and a timestamp. A `Details` toggle expands a before/after diff plus the target, the acting admin's role at the time, and the request IP.

Category colour is semantic rather than decorative — an operator scanning the log is usually hunting one kind of action, and the stripe answers "which kind" before the text is read: merchants (blue), payouts (emerald), settings (amber), content (violet), support (cyan), team (rose).

## Components used
- [AdminPageHeader](../../../views/admin/components/AdminPageHeader.tsx).
- [AuditEntryRow](../../../views/admin/audit/AuditEntryRow.tsx) — the row, its category styling, and the expandable diff.
- [EmptyState](../../../components/common/EmptyState.tsx), [InlineLoader](../../../components/common/InlineLoader.tsx).

## Data & API
Service: [services/platformAdmin.ts](../../../services/platformAdmin.ts).

- `GET /platform/admin/audit-log` — `fetchAuditLog`. Query params `action`, `category`, `actor_id`, `tenant_id`, `search`, `from`, `to`, `page`, `per_page` (50 per page here). `to` is inclusive of the whole end day.
- `GET /platform/admin/audit-log/filters` — `fetchAuditLogFilters`. Returns the full action catalog plus only the admins and merchants that actually appear in the log.

The action catalog comes from a server-side enum rather than a `SELECT DISTINCT` over the log, deliberately: a filter that only lists actions somebody already performed hides exactly the thing an auditor is looking for.

### What gets recorded
Merchant status changes, profile edits, driver and customer edits, and per-merchant pricing changes; white-label grants and custom-domain verify/activate; payout approve, reject, and confirm-paid; platform map-provider, delivery-pricing, and verification-credential changes; help-article create, edit, and delete; ticket status changes and deletions; and every admin-team action.

Credentials are never written to the log. A map API key or verification token change records that it changed, not what it changed to — the audit trail must not become a second place a secret lives. Help-article bodies are excluded from diffs for a different reason: a full markdown document on both sides of every save would bury the change that actually matters.

**No polling** — the list loads on mount and on any filter or page change.

## State & interactions
- `entries` / `meta` / `options` / `loading` / `error`.
- Filter state (`action`, `actorId`, `tenantId`, `search`, `from`, `to`, `page`) composes into one memoised query object; the effect that loads depends on it, so a filter change is the fetch trigger.
- `debouncedSearch` — the search box settles for 350 ms before firing, so typing does not issue a request per keystroke. The selects settle immediately.
- Any filter change resets to page 1 — staying on page 7 of a narrower result set shows an empty page and reads as "no entries".
- The filter catalog request fails silently: it is a convenience, and the log itself still lists without it.

## Empty, loading & error states
- **Loading** — `InlineLoader` inside the list card.
- **Empty** — the message distinguishes the two cases: "No entries match these filters" (with a hint to widen the range) versus "No admin actions recorded yet".
- **Error** — rose banner with `Retry`.

## Notes
- Audit writes never break the action they describe. A failed insert is reported to the application log and swallowed — refusing to approve a payout because an audit insert deadlocked would be the worse outcome, and the application log preserves the evidence either way.
- Actor name and email are denormalised onto each row alongside the foreign key, so an entry stays meaningful after the admin's user row is deleted.
