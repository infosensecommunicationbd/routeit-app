import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createRole,
  deleteRole,
  fetchTeam,
  inviteTeamMember,
  removeTeamMember,
  revokeInvitation,
  updateRole,
  updateTeamMember,
  can,
  canAny,
  type InviteTeamMemberInput,
  type RoleSummary,
  type StaffRole,
  type TeamInvitation,
  type TeamMember,
  type TeamPayload,
  type UpdateTeamMemberInput,
} from '../../../services/team';
import { fetchCountries, type WorldCountry } from '../../../services/world';
import { getAuthSession } from '../../../services/auth';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import InlineLoader from '../../../components/common/InlineLoader';
import EditMemberModal from './EditMemberModal';
import SectionNav from './panel/components/SectionNav';
import StatusBanners from './panel/components/StatusBanners';
import InviteForm from './panel/components/InviteForm';
import PendingInvitations from './panel/components/PendingInvitations';
import MembersTable from './panel/components/MembersTable';
import RolesHeader from './panel/components/RolesHeader';
import RoleCard from './panel/components/RoleCard';
import RoleEditor from './panel/components/RoleEditor';
import type { TabDef } from './panel/types';
import { OWNER_ROLE } from './panel/constants';
import { usePermissionsVersion } from '../layout/permissions';

const TeamManagementPanel: React.FC = () => {
  const [payload, setPayload] = useState<TeamPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<TabDef['id']>('members');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRole>('');
  const [isInviting, setIsInviting] = useState(false);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);
  // Optional pre-fill fields. Hidden behind an "Add details" expander so
  // the default invite form stays compact, most invites won't need them.
  const [showInviteDetails, setShowInviteDetails] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteAddress, setInviteAddress] = useState('');
  const [inviteCity, setInviteCity] = useState('');
  const [invitePostal, setInvitePostal] = useState('');
  const [inviteCountryId, setInviteCountryId] = useState<number | ''>('');

  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [memberSearch, setMemberSearch] = useState('');

  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
  const [showCreateRole, setShowCreateRole] = useState(false);

  // Pending destructive action awaiting confirmation. Replaces window.confirm
  // for member-remove and role-delete so the prompt matches dashboard chrome.
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'removeMember'; member: TeamMember }
    | { kind: 'deleteRole'; role: RoleSummary }
    | { kind: 'revokeInvite'; invite: TeamInvitation }
    | null
  >(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  // Country list for the invite-form expander. The EditMemberModal fetches
  // its own copy on mount; world.ts caches the response so this is one
  // network call shared across both surfaces.
  const [countries, setCountries] = useState<WorldCountry[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetchCountries()
      .then((list) => { if (!cancelled) setCountries(list); })
      .catch(() => { /* leave empty if API down, just disables the dropdown */ });
    return () => { cancelled = true; };
  }, []);

  // Whether the current admin can flip the disable toggle. Resolved from the
  // signed-in member's own permission set on the fetched roster (the client
  // permission cache is never primed, so the old can() helper always returned
  // true). Owners carry team.manage; everyone else needs the granular
  // team.suspend_member or the legacy team.manage umbrella. Denies until the
  // roster loads, which is the safe default.
  const canSuspend = useMemo(() => {
    const currentUserId = getAuthSession()?.user?.id;
    const self = payload?.members.find((m) => m.id === currentUserId);
    const perms = self?.permissions ?? [];
    return self?.role === OWNER_ROLE || perms.includes('team.manage') || perms.includes('team.suspend_member');
  }, [payload]);

  // Session-level gates (owner sessions pass everything). The backend
  // enforces the same permissions on every endpoint — these only keep the
  // UI honest for staff signed in with a limited role. The version hook
  // re-renders this panel when the session permissions are refreshed from
  // the server, so the gates below stay live.
  usePermissionsVersion();
  const canManageRoles = can('roles.manage');
  const canInvite = canAny(['team.manage', 'team.invite']);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchTeam();
      setPayload(data);
      if (!data.assignable_roles.includes(inviteRole)) {
        setInviteRole(data.assignable_roles[0] ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load team');
    } finally {
      setIsLoading(false);
    }
  }, [inviteRole]);

  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const members = useMemo(() => payload?.members ?? [], [payload]);
  // The default roster shows only access-granted staff — customers and drivers
  // get a tenant membership too, but they belong in their own modules, not the
  // team list. Filter by excluding the two non-staff pivot roles rather than
  // relying on is_staff: that keeps the owner and any custom-role staffer
  // visible even if a Spatie role row is ever missing, while always hiding
  // customers and drivers. Searching widens the net to every membership so any
  // person can still be found on demand (the "only show up when I search"
  // behaviour).
  const staffMembers = useMemo(
    () => members.filter((m) => m.role !== 'customer' && m.role !== 'driver'),
    [members],
  );
  const visibleMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return staffMembers;
    return members.filter((m) =>
      [m.name, m.email, m.phone, m.role_label].some((f) => (f ?? '').toLowerCase().includes(q)),
    );
  }, [members, staffMembers, memberSearch]);
  const invitations = useMemo(() => (payload?.invitations ?? []).filter((i) => i.status === 'pending'), [payload]);
  const roles = useMemo(() => payload?.roles ?? [], [payload]);
  const assignableRoles = useMemo(() => payload?.assignable_roles ?? [], [payload]);
  const permissionCatalog = useMemo(() => payload?.permission_catalog ?? [], [payload]);

  const flashFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((prev) => (prev === msg ? null : prev)), 3000);
  };

  const resetInviteForm = () => {
    setInviteEmail('');
    setInviteName('');
    setInvitePhone('');
    setInviteAddress('');
    setInviteCity('');
    setInvitePostal('');
    setInviteCountryId('');
    setShowInviteDetails(false);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail || !inviteRole || isInviting) return;
    setIsInviting(true);
    setError(null);
    setLastInviteLink(null);
    try {
      const payload: InviteTeamMemberInput = {
        email: inviteEmail.trim(),
        role: inviteRole,
      };
      // Only include profile keys the admin actually filled in. Empty
      // strings collapse to `undefined` so the API's `nullable|string`
      // validators don't see whitespace-only values.
      if (inviteName.trim()) payload.name = inviteName.trim();
      if (invitePhone.trim()) payload.phone = invitePhone.trim();
      if (inviteAddress.trim()) payload.address = inviteAddress.trim();
      if (inviteCity.trim()) payload.city = inviteCity.trim();
      if (invitePostal.trim()) payload.postal_code = invitePostal.trim();
      if (inviteCountryId !== '') payload.country_id = Number(inviteCountryId);

      const invite = await inviteTeamMember(payload);
      resetInviteForm();
      if (invite.token) {
        const base = window.location.origin;
        // The accept page is /invite/:token — the address the invitation
        // email carries. This used to show /signup?invite=…, which is not an
        // accept page: an invitee given the link from the screen landed on the
        // portal home and could not join.
        setLastInviteLink(`${base}/invite/${encodeURIComponent(invite.token)}`);
      }
      flashFeedback('Invitation created');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create invite');
    } finally {
      setIsInviting(false);
    }
  };

  const handleSaveMember = async (member: TeamMember, updates: UpdateTeamMemberInput) => {
    if (Object.keys(updates).length === 0) return;
    setError(null);
    await updateTeamMember(member.id, updates);
    flashFeedback(`${member.name || member.email} updated`);
    await load();
  };

  const handleRemove = (member: TeamMember) => {
    setConfirmAction({ kind: 'removeMember', member });
  };

  const handleRevoke = (invite: TeamInvitation) => {
    setConfirmAction({ kind: 'revokeInvite', invite });
  };

  const handleSaveRole = async (
    role: RoleSummary,
    update: { description?: string | null; permissions?: string[] },
  ) => {
    setError(null);
    try {
      await updateRole(role.id, update);
      flashFeedback(`Role "${role.label}" updated`);
      await load();
      setEditingRoleId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update role');
    }
  };

  const handleCreateRole = async (input: { name: string; description: string; permissions: string[] }) => {
    setError(null);
    try {
      await createRole({ name: input.name, description: input.description || null, permissions: input.permissions });
      flashFeedback('Role created');
      await load();
      setShowCreateRole(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create role');
    }
  };

  const handleDeleteRole = (role: RoleSummary) => {
    setConfirmAction({ kind: 'deleteRole', role });
  };

  const handleConfirm = async () => {
    if (!confirmAction || isConfirmBusy) return;
    setError(null);
    setIsConfirmBusy(true);
    try {
      if (confirmAction.kind === 'removeMember') {
        const { member } = confirmAction;
        await removeTeamMember(member.id);
        flashFeedback(`${member.name || member.email} removed`);
      } else if (confirmAction.kind === 'revokeInvite') {
        const { invite } = confirmAction;
        await revokeInvitation(invite.id);
        flashFeedback('Invitation revoked');
      } else {
        const { role } = confirmAction;
        await deleteRole(role.id);
        flashFeedback(`Role "${role.label}" deleted`);
      }
      setConfirmAction(null);
      await load();
    } catch (err) {
      const fallback = confirmAction.kind === 'removeMember'
        ? 'Could not remove member'
        : confirmAction.kind === 'revokeInvite'
          ? 'Could not revoke invitation'
          : 'Could not delete role';
      setError(err instanceof Error ? err.message : fallback);
      setConfirmAction(null);
    } finally {
      setIsConfirmBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionNav
        activeSection={activeSection}
        onChange={setActiveSection}
        membersCount={staffMembers.length}
        rolesCount={roles.length}
        showRoles={canManageRoles}
      />

      <StatusBanners error={error} feedback={feedback} onDismissError={() => setError(null)} />

      {activeSection === 'members' && (
        <>
          {canInvite && <InviteForm
            inviteEmail={inviteEmail}
            setInviteEmail={setInviteEmail}
            inviteRole={inviteRole}
            setInviteRole={setInviteRole}
            isInviting={isInviting}
            assignableRoles={assignableRoles}
            roles={roles}
            showInviteDetails={showInviteDetails}
            setShowInviteDetails={setShowInviteDetails}
            inviteName={inviteName}
            setInviteName={setInviteName}
            invitePhone={invitePhone}
            setInvitePhone={setInvitePhone}
            inviteAddress={inviteAddress}
            setInviteAddress={setInviteAddress}
            inviteCity={inviteCity}
            setInviteCity={setInviteCity}
            invitePostal={invitePostal}
            setInvitePostal={setInvitePostal}
            inviteCountryId={inviteCountryId}
            setInviteCountryId={setInviteCountryId}
            countries={countries}
            lastInviteLink={lastInviteLink}
            onSubmit={handleInvite}
          />}

          {canInvite && <PendingInvitations invitations={invitations} roles={roles} onRevoke={handleRevoke} />}

          <MembersTable
            members={visibleMembers}
            isLoading={isLoading}
            search={memberSearch}
            onSearchChange={setMemberSearch}
            onEdit={setEditingMember}
            onRemove={handleRemove}
          />
        </>
      )}

      {editingMember && (
        <EditMemberModal
          member={editingMember}
          roles={roles}
          assignableRoles={assignableRoles}
          canSuspend={canSuspend}
          onClose={() => setEditingMember(null)}
          onSave={(updates) => handleSaveMember(editingMember, updates)}
        />
      )}

      {activeSection === 'roles' && canManageRoles && (
        <>
          <RolesHeader onCreate={() => setShowCreateRole(true)} roles={roles} />

          {showCreateRole && (
            <RoleEditor
              mode="create"
              catalog={permissionCatalog}
              initial={{ name: '', description: '', permissions: [] }}
              onCancel={() => setShowCreateRole(false)}
              onSave={(form) => handleCreateRole(form)}
            />
          )}

          <div className="grid grid-cols-1 gap-4">
            {isLoading && roles.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200">
                <InlineLoader message="Loading roles…" className="min-h-[140px]" />
              </div>
            ) : (
              roles.map((role) => (
                <RoleCard
                  key={role.id}
                  role={role}
                  catalog={permissionCatalog}
                  isEditing={editingRoleId === role.id}
                  onStartEdit={() => setEditingRoleId(role.id)}
                  onCancelEdit={() => setEditingRoleId(null)}
                  onSave={(form) => handleSaveRole(role, form)}
                  onDelete={() => handleDeleteRole(role)}
                />
              ))
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmAction !== null}
        title={
          confirmAction?.kind === 'deleteRole'
            ? 'Delete role'
            : confirmAction?.kind === 'revokeInvite'
              ? 'Revoke this invitation?'
              : 'Remove member'
        }
        message={
          confirmAction?.kind === 'deleteRole'
            ? `Delete role "${confirmAction.role.label}"? This cannot be undone.`
            : confirmAction?.kind === 'revokeInvite'
              ? `The invitation sent to "${confirmAction.invite.email}" stops working immediately — they will no longer be able to join with that link.`
              : confirmAction?.kind === 'removeMember'
                ? `Remove ${confirmAction.member.name || confirmAction.member.email} from this organization?`
                : undefined
        }
        confirmLabel={
          confirmAction?.kind === 'deleteRole'
            ? 'Delete'
            : confirmAction?.kind === 'revokeInvite'
              ? 'Revoke invite'
              : 'Remove'
        }
        variant="danger"
        isBusy={isConfirmBusy}
        onConfirm={() => { void handleConfirm(); }}
        onCancel={() => { if (!isConfirmBusy) setConfirmAction(null); }}
      />
    </div>
  );
};

export default TeamManagementPanel;
