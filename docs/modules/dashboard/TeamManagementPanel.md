# Team management panel

> Module: `dashboard` · Source: [views/dashboard/team/TeamManagementPanel.tsx](../../../views/dashboard/team/TeamManagementPanel.tsx) · Embedded as the Settings → "Users & roles" tab · Documented from current code

## Route(s)
- `settings` (full path `/dashboard/settings`) — tenant subdomain, under the authenticated dashboard layout (`App.tsx` → `<Route path="settings" element={<SettingsView />} />`). Not its own route: [SettingsView.tsx](../../../views/dashboard/SettingsView.tsx) renders `<TeamManagementPanel />` when `activeTab === 'users'` (the sidebar item labelled **Users & roles**). Other surfaces deep-link to it via `navigate('/dashboard/settings', { state: { tab: 'users' } })` (e.g. [TicketSidebar.tsx](../../../views/dashboard/support/components/TicketSidebar.tsx)).

## Purpose
A merchant/tenant admin uses this panel to manage who can act inside their organization: inviting staff, editing or removing existing members, suspending access, and defining the roles + permissions those members hold. It is the front end of the tenant's RBAC (spatie/laravel-permission backed) — the permission catalog and role list are server-driven, not hard-coded.

The panel is gated only by visibility of the Settings → "Users & roles" tab; individual destructive actions (suspend toggle) additionally check client-side permissions via `can()`, with the server remaining the source of truth.

## Layout & on-screen sections
Single scrolling column (`space-y-6`) with a two-tab header. Top to bottom:

1. **`SectionNav`** — underline tab bar with two tabs: **Members** and **Roles & permissions**, each showing a live count badge (`members.length`, `roles.length`).
2. **`StatusBanners`** — rose error banner (dismissible) and a transient emerald feedback banner (auto-clears after 3 s).
3. **Members tab** (`activeSection === 'members'`):
   - **`InviteForm`** — card with email + role selects and a "Send invite" button, a role-description hint, an "Add details (optional)" expander (name, phone, street, city, postal, country), and a one-time invite-link callout after a successful invite.
   - **`PendingInvitations`** — card listing pending invites with email, role label, invited-date, and a per-row "Revoke" button. Renders nothing when there are no pending invites.
   - **`MembersTable`** — table of members (avatar initials with stable role colour, name + "Disabled" badge, email, role pill, joined date, Edit/Remove actions). Owners show no Edit/Remove actions; disabled rows render at `opacity-60` with grayscaled avatar.
4. **Roles tab** (`activeSection === 'roles'`):
   - **`RolesHeader`** — banner + "New role" button.
   - Optional **`RoleEditor`** (create mode) when "New role" is clicked.
   - A vertical stack of **`RoleCard`** items, one per role (collapsible, expanding to a `PermissionGrid`).
5. **`EditMemberModal`** — overlay launched from any member's Edit action (rendered regardless of active tab while `editingMember` is set).

There is no map, no stats-card strip, and no shared `DataTable`/`EmptyState`/`InlineLoader` on this surface — it uses bespoke cards and a hand-rolled `<table>`.

## Components used
All children live under [views/dashboard/team](../../../views/dashboard/team):

- [EditMemberModal.tsx](../../../views/dashboard/team/EditMemberModal.tsx) — edit-member overlay (top-level in the folder).
- [panel/components/SectionNav.tsx](../../../views/dashboard/team/panel/components/SectionNav.tsx) — Members / Roles tab switcher with counts.
- [panel/components/StatusBanners.tsx](../../../views/dashboard/team/panel/components/StatusBanners.tsx) — error + feedback banners.
- [panel/components/InviteForm.tsx](../../../views/dashboard/team/panel/components/InviteForm.tsx) — invite card with optional pre-fill expander.
- [panel/components/PendingInvitations.tsx](../../../views/dashboard/team/panel/components/PendingInvitations.tsx) — pending-invite list with revoke.
- [panel/components/MembersTable.tsx](../../../views/dashboard/team/panel/components/MembersTable.tsx) — members table.
- [panel/components/RolesHeader.tsx](../../../views/dashboard/team/panel/components/RolesHeader.tsx) — roles banner + "New role".
- [panel/components/RoleCard.tsx](../../../views/dashboard/team/panel/components/RoleCard.tsx) — collapsible role card (swaps to `RoleEditor` when editing).
- [panel/components/RoleEditor.tsx](../../../views/dashboard/team/panel/components/RoleEditor.tsx) — create/edit role form (amber-tinted ring), embeds `PermissionEditor`.
- [panel/components/PermissionEditor.tsx](../../../views/dashboard/team/panel/components/PermissionEditor.tsx) — grouped permission checkboxes with per-group "Select all"/"Clear".
- [panel/components/PermissionGrid.tsx](../../../views/dashboard/team/panel/components/PermissionGrid.tsx) — read-only granted/denied permission grid shown when a `RoleCard` expands.

Shared helpers/types: [panel/constants.ts](../../../views/dashboard/team/panel/constants.ts) (`TABS`, `INPUT_CLASS`, `LABEL_CLASS`, `ROLE_BADGE_PALETTE`), [panel/helpers.ts](../../../views/dashboard/team/panel/helpers.ts) (`colorFor` stable role colour, `groupCatalog`), [panel/types.ts](../../../views/dashboard/team/panel/types.ts) (`TabDef`).

## Data & API
Live API only — no mock data. All calls go through [services/team.ts](../../../services/team.ts), which targets `VITE_ROUTEIT_API_BASE_URL` (default `http://routeit-api.test/api`) and attaches `Authorization: Bearer`, `X-Tenant-Domain`, `X-Tenant-Id` headers (plus `tenant_id` injected into GET query / mutation bodies for platform tokens).

| Action | Function | Method + path |
| --- | --- | --- |
| Load panel (members, invitations, roles, assignable roles, permission catalog) | `fetchTeam` | `GET /platform/merchant/team` |
| Send invite | `inviteTeamMember` | `POST /platform/merchant/team/invitations` |
| Revoke invite | `revokeInvitation` | `DELETE /platform/merchant/team/invitations/{id}` |
| Update member | `updateTeamMember` | `PATCH /platform/merchant/team/members/{userId}` |
| Remove member (soft delete) | `removeTeamMember` | `DELETE /platform/merchant/team/members/{userId}` |
| Create role | `createRole` | `POST /platform/merchant/roles` |
| Update role | `updateRole` | `PATCH /platform/merchant/roles/{roleId}` |
| Delete role | `deleteRole` | `DELETE /platform/merchant/roles/{roleId}` |

`can(permission)` is a local check against `cachedPermissions` (seeded elsewhere via `setCachedPermissions`); it returns `true` when the cache is empty, so the server still enforces authorization. `services/team.ts` also exports `fetchRoles` (`GET /platform/merchant/roles`), but this panel loads roles from `fetchTeam` and does not call `fetchRoles`.

Country reference data for the invite/edit address fields comes from [services/world.ts](../../../services/world.ts) → `fetchCountries()` (anonymous, `GET {VITE_ROUTEIT_API_BASE_URL}/countries?fields=id,iso2,iso3,name,phone_code,emoji`, sorted by name, cached 24 h in localStorage). The panel fetches it once on mount and the `EditMemberModal` fetches its own copy on open; the localStorage cache means it is effectively one network call shared across both.

**Polling:** none. Data is loaded once on mount and re-fetched (`load()`) after each successful mutation.

## State & interactions
Key state in `TeamManagementPanel`:
- `payload` (`TeamPayload`), `isLoading`, `error`, `feedback`, `activeSection` (`'members' | 'roles'`).
- Derived memos: `members`, `invitations` (filtered to `status === 'pending'`), `roles`, `assignableRoles`, `permissionCatalog`.
- Invite form: `inviteEmail`, `inviteRole`, `isInviting`, `lastInviteLink`, `showInviteDetails`, and pre-fill fields `inviteName`/`invitePhone`/`inviteAddress`/`inviteCity`/`invitePostal`/`inviteCountryId`. `inviteRole` self-corrects to the first `assignable_roles` entry after load if the current value isn't assignable.
- `editingMember` (drives the modal), `editingRoleId` (inline role edit), `showCreateRole` (create form), `countries`.
- `canSuspend = can('team.manage') || can('team.suspend_member')` — passed to the edit modal to gate the disable toggle.

Interactions:
- **Invite** — `handleInvite` only sends non-empty profile keys (empties collapse to `undefined`); on success it resets the form, builds a `${origin}/signup?invite={token}` link from the returned `token` (shown once), flashes "Invitation sent", and reloads.
- **Edit member** — opens `EditMemberModal`; only the changed-field diff is sent.
- **Remove member** — `window.confirm` guard, then `removeTeamMember` (soft delete).
- **Revoke invitation** — `revokeInvitation`, then reload.
- **Create / save / delete role** — `handleCreateRole` / `handleSaveRole` / `handleDeleteRole`; delete is `window.confirm`-guarded.
- Owners can't be edited/removed from the table, can't be role-changed in the modal, and can't be suspended.
- `flashFeedback` shows a 3-second emerald toast banner.

**Edit-mode (amber) styling:** the active `RoleEditor` form uses an amber-tinted ring (`border-[#2548AB]/30 ring-2 ring-[#2548AB]/10`) and `RoleCard`'s permission badge turns amber when a role has a partial (some-but-not-all) permission set; full = emerald, none = gray.

## Dialogs & modals
- **`EditMemberModal`** — full-screen overlay (backdrop click closes). Sections: Identity (name, phone), Role (select of `assignableRoles`; owners see a locked amber notice instead), Address (street, city, postal, country select), and an Access section (the "Disable this member's access" checkbox) that renders only when `canSuspend && !isOwner`. Computes a diff so Save only sends touched fields; the Save button is disabled until something changes.
- **Native confirms** — member removal and role deletion use `window.confirm` rather than a custom dialog.
- **Inline `RoleEditor`** — not an overlay; a create form rendered above the role list (when "New role" is clicked) and an in-place editor that replaces a `RoleCard` body when that role is being edited.

## Empty, loading & error states
- **Loading (members)** — `MembersTable` shows "Loading team…" while `isLoading`; the subtitle shows "Loading…".
- **Empty (members)** — "No staff members yet. Invite your first teammate above." when `members.length === 0` and not loading.
- **Loading (roles)** — when `isLoading && roles.length === 0`, the roles grid shows a "Loading roles…" card.
- **No pending invites** — `PendingInvitations` returns `null` (nothing renders).
- **Empty permission catalog** — `PermissionEditor` shows "No permission catalog available."; `PermissionGrid` shows "No permission catalog loaded."
- **Errors** — any failed call sets `error`, surfaced in the rose `StatusBanners` banner (dismissible); the `EditMemberModal` shows its own inline rose error on save failure. If `fetchCountries` fails, the dropdowns are simply left empty.

## File map
```
views/dashboard/team/
├─ TeamManagementPanel.tsx        # this panel (orchestrator)
├─ EditMemberModal.tsx            # edit-member overlay
└─ panel/
   ├─ constants.ts                # TABS, INPUT/LABEL classes, ROLE_BADGE_PALETTE
   ├─ helpers.ts                  # colorFor(), groupCatalog()
   ├─ types.ts                    # TabDef
   └─ components/
      ├─ SectionNav.tsx           # Members / Roles tab bar + counts
      ├─ StatusBanners.tsx        # error + feedback banners
      ├─ InviteForm.tsx           # invite card + optional pre-fill expander
      ├─ PendingInvitations.tsx   # pending-invite list w/ revoke
      ├─ MembersTable.tsx         # members table
      ├─ RolesHeader.tsx          # roles banner + "New role"
      ├─ RoleCard.tsx             # collapsible role card
      ├─ RoleEditor.tsx           # create/edit role form
      ├─ PermissionEditor.tsx     # grouped permission checkboxes (editable)
      └─ PermissionGrid.tsx       # read-only granted/denied grid
```

## Notes
- Roles are spatie/laravel-permission backed: the permission catalog and role list are server-supplied via `fetchTeam`. Role `name` is editable only in create mode; in edit mode the name input is locked (system roles especially). The display `label` auto-generates server-side.
- System roles can be edited (description + permissions) but not deleted; the **owner** role can be neither edited nor deleted from the role cards, and owners can't be suspended or demoted.
- Member removal is a soft delete (pivot row keeps a `deleted_at` so audit references survive); the member drops out of the next `fetchTeam` response.
- This is the canonical, current implementation of the team surface. [docs/modules/dashboard/Settings.md](./Settings.md) references it from the Settings overview ("Users & roles" tab) — that note is consistent with this code.
