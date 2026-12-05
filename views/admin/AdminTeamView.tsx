import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import AdminPageHeader from './components/AdminPageHeader';
import { formatAdminDateTime } from './formatters';
import InviteAdminModal from './team/InviteAdminModal';
import AdminRoleMatrix from './team/AdminRoleMatrix';
import { getAuthSession } from '../../services/auth';
import {
  adminCan,
  fetchAdminTeam,
  revokeAdminAccess,
  revokeAdminSessions,
  updateAdmin,
  type AdminPermissionDefinition,
  type AdminRoleDefinition,
  type AdminTeamMember,
} from '../../services/platformAdmin';

type PendingAction =
  | { kind: 'revoke'; admin: AdminTeamMember }
  | { kind: 'suspend'; admin: AdminTeamMember }
  | { kind: 'sessions'; admin: AdminTeamMember };

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

const AdminTeamView: React.FC = () => {
  const [admins, setAdmins] = useState<AdminTeamMember[]>([]);
  const [roles, setRoles] = useState<AdminRoleDefinition[]>([]);
  const [permissions, setPermissions] = useState<AdminPermissionDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');

  const canManage = adminCan('platform.team.manage');
  const currentUserId = getAuthSession()?.user?.id ?? null;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAdminTeam();
      setAdmins(data.admins);
      setRoles(data.roles);
      setPermissions(data.permissions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the admin team.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const roleLabel = useMemo(() => {
    const map = new Map(roles.map((role) => [role.name, role.label]));
    return (name: string | null) => (name ? map.get(name) ?? name : 'No role');
  }, [roles]);

  const replaceAdmin = (updated: AdminTeamMember) => {
    setAdmins((prev) => prev.map((admin) => (admin.id === updated.id ? updated : admin)));
  };

  const handleRoleChange = async (admin: AdminTeamMember, role: string) => {
    if (role === admin.role) return;
    setBusyId(admin.id);
    setActionError('');
    try {
      replaceAdmin(await updateAdmin(admin.id, { role }));
      setNotice(`${admin.name} is now ${roleLabel(role).toLowerCase()}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not change the role.');
    } finally {
      setBusyId(null);
    }
  };

  const runPendingAction = async () => {
    if (!pending) return;
    const { kind, admin } = pending;
    setBusyId(admin.id);
    setActionError('');

    try {
      if (kind === 'revoke') {
        await revokeAdminAccess(admin.id);
        setAdmins((prev) => prev.filter((row) => row.id !== admin.id));
        setNotice(`${admin.name} no longer has console access.`);
      } else if (kind === 'suspend') {
        const updated = await updateAdmin(admin.id, { is_suspended: !admin.is_suspended });
        replaceAdmin(updated);
        setNotice(`${admin.name} was ${updated.is_suspended ? 'suspended' : 'reinstated'}.`);
      } else {
        replaceAdmin(await revokeAdminSessions(admin.id));
        setNotice(`${admin.name} was signed out everywhere.`);
      }
      setPending(null);
    } catch (err) {
      // Keep the dialog open so the reason is readable and retryable — the
      // API refuses to strand the console without a super admin, and that
      // message is the whole explanation.
      setActionError(err instanceof Error ? err.message : 'That did not work.');
    } finally {
      setBusyId(null);
    }
  };

  const confirmCopy = (): { title: string; message: string; confirmLabel: string; variant: 'danger' | 'primary' } => {
    if (!pending) return { title: '', message: '', confirmLabel: 'Confirm', variant: 'primary' };
    const { kind, admin } = pending;

    if (kind === 'revoke') {
      return {
        title: `Revoke access for ${admin.name}?`,
        message:
          'They lose the admin console immediately and are signed out everywhere. Their user account stays, so any merchant or customer access they hold is unaffected.',
        confirmLabel: 'Revoke access',
        variant: 'danger',
      };
    }

    if (kind === 'suspend') {
      return admin.is_suspended
        ? {
            title: `Reinstate ${admin.name}?`,
            message: 'They can sign in again with the role they had before.',
            confirmLabel: 'Reinstate',
            variant: 'primary',
          }
        : {
            title: `Suspend ${admin.name}?`,
            message: 'They are signed out everywhere and cannot sign back in until reinstated. Their role is kept.',
            confirmLabel: 'Suspend',
            variant: 'danger',
          };
    }

    return {
      title: `Sign ${admin.name} out everywhere?`,
      message: 'Every device they are signed in on ends its session. They can sign back in straight away.',
      confirmLabel: 'End sessions',
      variant: 'primary',
    };
  };

  const copy = confirmCopy();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Platform"
        title="Admin team"
        description="Who can sign in to this console, and what each of them is allowed to do. Every change here is written to the audit log."
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
            >
              Invite admin
            </button>
          ) : undefined
        }
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-[12px] font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8">
            <InlineLoader message="Loading the admin team…" />
          </div>
        ) : admins.length === 0 ? (
          <div className="p-8">
            <EmptyState message="No platform admins yet." hint="Invite someone to give them console access." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Admin</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Role</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Sessions</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Added</th>
                  {canManage && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody>
                {admins.map((admin) => {
                  const isSelf = admin.id === currentUserId;
                  const isBusy = busyId === admin.id;

                  return (
                    <tr key={admin.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {admin.name}
                          {isSelf && <span className="ml-2 text-[11px] font-medium text-slate-400">You</span>}
                        </div>
                        <div className="text-[12px] text-slate-500">{admin.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        {canManage && !isSelf ? (
                          <select
                            aria-label={`Role for ${admin.name}`}
                            value={admin.role ?? ''}
                            disabled={isBusy}
                            onChange={(e) => void handleRoleChange(admin, e.target.value)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] font-medium text-slate-800 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:opacity-50"
                          >
                            {!admin.role && <option value="">No role</option>}
                            {roles.map((role) => (
                              <option key={role.name} value={role.name}>
                                {role.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[13px] font-medium text-slate-700">{roleLabel(admin.role)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {admin.is_suspended ? (
                          <span className="rounded-md bg-rose-50 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-700">
                            Suspended
                          </span>
                        ) : (
                          <span className="rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                            Active
                          </span>
                        )}
                        {admin.must_change_password && (
                          <div className="mt-1 text-[11px] text-amber-600">Invite not yet accepted</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-slate-600">{admin.active_sessions ?? '-'}</td>
                      <td className="px-4 py-3 text-[13px] text-slate-600">{formatDate(admin.created_at)}</td>
                      {canManage && (
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              disabled={isBusy || (admin.active_sessions ?? 0) === 0}
                              onClick={() => setPending({ kind: 'sessions', admin })}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              End sessions
                            </button>
                            {!isSelf && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setPending({ kind: 'suspend', admin })}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
                                >
                                  {admin.is_suspended ? 'Reinstate' : 'Suspend'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setPending({ kind: 'revoke', admin })}
                                  className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 transition hover:border-rose-400 hover:text-rose-700 disabled:opacity-40"
                                >
                                  Revoke
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {roles.length > 0 && <AdminRoleMatrix roles={roles} permissions={permissions} />}

      <InviteAdminModal
        open={inviteOpen}
        roles={roles}
        onClose={() => setInviteOpen(false)}
        onInvited={(admin) => {
          setAdmins((prev) => [admin, ...prev]);
          setInviteOpen(false);
          setNotice(`Invitation sent to ${admin.email}.`);
        }}
      />

      <ConfirmDialog
        open={pending !== null}
        title={copy.title}
        message={copy.message}
        error={actionError || undefined}
        confirmLabel={copy.confirmLabel}
        variant={copy.variant}
        isBusy={busyId !== null}
        onConfirm={() => void runPendingAction()}
        onCancel={() => {
          setPending(null);
          setActionError('');
        }}
      />
    </div>
  );
};

export default AdminTeamView;
