# Admin team

> Module: `admin` · Source: [views/admin/AdminTeamView.tsx](../../../views/admin/AdminTeamView.tsx) · Route `/admin/team` · Documented from current code

## Route(s)
- `/admin/team` — apex routeit.live admin panel (rendered inside [AdminLayout](../../../views/admin/AdminLayout.tsx) via `<Outlet/>`); guarded by `ActorGuard allowedActors={['platform_admin']}` in [App.tsx](../../../App.tsx). Server-side the endpoints additionally require the `platform.team.view` permission to read and `platform.team.manage` to write.

## Purpose
Manage who can sign in to the platform console and what each of them is allowed to do.

Before this page a platform admin was a single boolean on the user row: everyone who could reach `/admin` could do everything there, there was no way to add an admin without a database edit, and nothing recorded who changed what. This page is the front end of the platform role model — four fixed roles (super admin, finance, support agent, content editor) whose grants the API enforces on every route.

Only super admin holds `platform.team.manage`, so no other role can widen its own access.

## Layout & on-screen sections
Top to bottom:
1. **Page header** — shared [AdminPageHeader](../../../views/admin/components/AdminPageHeader.tsx) with eyebrow `Platform`, title `Admin team`, and an `Invite admin` button on the right (rendered only when the viewer holds `platform.team.manage`).
2. **Notice banner** (conditional) — green confirmation after a successful change, dismissible.
3. **Error banner** (conditional) — rose banner with a `Retry` action when the roster fails to load.
4. **Roster table** — one row per platform admin: name + email, role, status, active sessions, added date, and the row actions.
5. **Role matrix** — collapsed-by-default grid of which role grants which permission, grouped by console area.
6. **Invite modal** and **confirm dialog** — see below.

### Table columns
`Admin` (name, `You` marker on your own row, email) · `Role` (a select for other admins when you can manage, plain text for yourself and for read-only viewers) · `Status` (`Active` / `Suspended` pill, plus an `Invite not yet accepted` note while `must_change_password` is set) · `Sessions` (live token count) · `Added` (locale date) · row actions.

### Row actions
- **End sessions** — signs that admin out of every device without changing their access. Disabled when they hold no sessions.
- **Suspend / Reinstate** — suspending signs them out and blocks sign-in while keeping their role. Hidden on your own row.
- **Revoke** — removes console access entirely. Hidden on your own row.

Two refusals come from the API rather than the UI, so they hold regardless of client state: you cannot suspend or revoke your own account, and you cannot demote, suspend, or revoke the last remaining super admin.

## Components used
- [AdminPageHeader](../../../views/admin/components/AdminPageHeader.tsx) — shared console page header.
- [InviteAdminModal](../../../views/admin/team/InviteAdminModal.tsx) — built on the shared [ModalShell](../../../components/common/ModalShell.tsx) and [RequiredMark](../../../components/common/RequiredMark.tsx).
- [AdminRoleMatrix](../../../views/admin/team/AdminRoleMatrix.tsx) — the collapsible role/permission grid.
- [ConfirmDialog](../../../components/common/ConfirmDialog.tsx) — suspend / revoke / end-sessions confirmation, with the API's refusal message surfaced inside the dialog so it stays readable and retryable.
- [EmptyState](../../../components/common/EmptyState.tsx), [InlineLoader](../../../components/common/InlineLoader.tsx).

## Data & API
Service: [services/platformAdmin.ts](../../../services/platformAdmin.ts).

- `GET /platform/admin/team` — `fetchAdminTeam`. Returns `{ admins, roles, permissions }`; the role and permission catalogs come from the server so the matrix cannot drift from what the API enforces.
- `POST /platform/admin/team` — `inviteAdmin` (body `{ name, email, role }`). Creates the user with a random password nobody knows and mails a set-password link, so an invitation that is never opened never becomes a usable account.
- `PATCH /platform/admin/team/{id}` — `updateAdmin` (body `{ role? , is_suspended? }`).
- `POST /platform/admin/team/{id}/revoke-sessions` — `revokeAdminSessions`.
- `DELETE /platform/admin/team/{id}` — `revokeAdminAccess`. Drops the admin flag, the role, and every token; the user row itself survives, because the same person may be a merchant owner or a customer elsewhere.

Every write records a [platform audit log](./AuditLog.md) entry.

**No polling** — the roster loads on mount and is patched in place from each mutation's response.

## State & interactions
- `admins` / `roles` / `permissions` / `loading` / `error` — roster and catalogs.
- `busyId` — the admin whose mutation is in flight; disables that row's controls.
- `pending` — the action awaiting confirmation (`revoke` | `suspend` | `sessions`), which also selects the dialog's copy.
- `actionError` — a failed mutation, rendered inside the confirm dialog rather than replacing it, so the reason survives long enough to read.
- `notice` — dismissible success message.
- Changing a role fires immediately from the select; it is a reversible action, so it does not go through a confirmation step.

## Dialogs & modals
- **Invite admin** — name, email address, and role, each required. The selected role's description and permission count render under the select, so the grant is visible before it is made. Fields reset on every open so a cancelled invite never pre-fills the next one.
- **Confirm dialog** — copy is specific to the action and states its consequence: revoking notes that the user's non-admin access is unaffected; suspending notes that the role is kept.

## Empty, loading & error states
- **Loading** — `InlineLoader` inside the table card.
- **Empty** — `EmptyState` reading "No platform admins yet." (in practice unreachable, since you must be an admin to load the page).
- **Error** — rose banner with `Retry`; mutation errors surface inside the confirm dialog or as an inline banner for role changes.

## Notes
- Roles are fixed in code ([PlatformRoleSeeder](../../../../routeit-api/app/Domains/Platform/Support/PlatformRoleSeeder.php)), so the matrix documents the model rather than editing it. Custom platform roles would be a later addition.
- Adding a permission to the catalog needs `php artisan platform:sync-roles` to create its row before any role can be granted it.
