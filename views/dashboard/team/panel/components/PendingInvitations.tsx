import React from 'react';
import type { RoleSummary, TeamInvitation } from '../../../../../services/team';
import { formatMerchantDate } from '../../../../../utils/date';
import CopyInviteLinkButton from './CopyInviteLinkButton';

interface PendingInvitationsProps {
  invitations: TeamInvitation[];
  roles: RoleSummary[];
  onRevoke: (invite: TeamInvitation) => void;
}

const PendingInvitations: React.FC<PendingInvitationsProps> = ({ invitations, roles, onRevoke }) => {
  if (invitations.length === 0) return null;
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="text-[14px] font-bold text-gray-900">Pending invitations</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">{invitations.length} awaiting acceptance.</p>
      </div>
      <ul className="divide-y divide-gray-100">
        {invitations.map((invite) => {
          const meta = roles.find((r) => r.name === invite.role);
          return (
            <li key={invite.id} className="px-6 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-gray-900 truncate">{invite.email}</p>
                <p className="text-[11px] text-gray-500">
                  {meta?.label ?? invite.role} · Invited {formatMerchantDate(invite.created_at)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                {invite.invite_url && <CopyInviteLinkButton url={invite.invite_url} />}
                <button
                  onClick={() => { void onRevoke(invite); }}
                  className="text-[11px] font-semibold text-rose-600 hover:text-rose-800"
                >
                  Revoke
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default PendingInvitations;
