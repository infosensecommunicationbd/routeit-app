import React, { useEffect, useState } from 'react';
import ModalShell from '../../../components/common/ModalShell';
import RequiredMark from '../../../components/common/RequiredMark';
import { isValidEmail } from '../../../utils/validation';
import { inviteAdmin, type AdminRoleDefinition, type AdminTeamMember } from '../../../services/platformAdmin';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

/**
 * Invite someone to the platform console.
 *
 * The invitee gets a set-password link by email; no password is chosen here,
 * so an invitation that is never opened never becomes a usable account.
 */
const InviteAdminModal: React.FC<{
  open: boolean;
  roles: AdminRoleDefinition[];
  onClose: () => void;
  onInvited: (admin: AdminTeamMember) => void;
}> = ({ open, roles, onClose, onInvited }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Reset on each open so a cancelled invite never pre-fills the next one.
  useEffect(() => {
    if (!open) return;
    setName('');
    setEmail('');
    setRole(roles[0]?.name ?? '');
    setError('');
    setBusy(false);
  }, [open, roles]);

  const selectedRole = roles.find((candidate) => candidate.name === role);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!name.trim()) {
      setError('Enter their name.');
      return;
    }
    if (!isValidEmail(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (!role) {
      setError('Choose a role.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      onInvited(await inviteAdmin({ name: name.trim(), email: email.trim(), role }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the invitation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      title="Invite an admin"
      subtitle="They receive an email with a link to set their password."
      isBusy={busy}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="invite-admin-form"
            disabled={busy}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
          >
            {busy ? 'Sending…' : 'Send invitation'}
          </button>
        </div>
      }
    >
      <form id="invite-admin-form" onSubmit={submit} className="space-y-4">
        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
            {error}
          </p>
        )}

        <div>
          <label htmlFor="invite-name" className={labelClass}>
            Full name<RequiredMark />
          </label>
          <input
            id="invite-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Sarah Chen"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="invite-email" className={labelClass}>
            Email address<RequiredMark />
          </label>
          <input
            id="invite-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="sarah@routeit.live"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="invite-role" className={labelClass}>
            Role<RequiredMark />
          </label>
          <select
            id="invite-role"
            required
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className={inputClass}
          >
            {roles.map((candidate) => (
              <option key={candidate.name} value={candidate.name}>
                {candidate.label}
              </option>
            ))}
          </select>
          {selectedRole && (
            <p className="mt-2 text-[12px] text-slate-500">
              {selectedRole.description} Grants {selectedRole.permissions.length} permission
              {selectedRole.permissions.length === 1 ? '' : 's'}.
            </p>
          )}
        </div>
      </form>
    </ModalShell>
  );
};

export default InviteAdminModal;
