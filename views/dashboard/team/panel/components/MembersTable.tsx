import React from 'react';
import { canAny, type TeamMember } from '../../../../../services/team';
import { colorFor } from '../helpers';
import { OWNER_ROLE } from '../constants';
import InlineLoader from '../../../../../components/common/InlineLoader';
import EmptyState from '../../../../../components/common/EmptyState';
import { formatMerchantDate } from '../../../../../utils/date';

interface MembersTableProps {
  members: TeamMember[];
  isLoading: boolean;
  /** Current member-search query (controlled by the parent panel). */
  search: string;
  onSearchChange: (value: string) => void;
  onEdit: (member: TeamMember) => void;
  onRemove: (member: TeamMember) => void;
}

const MembersTable: React.FC<MembersTableProps> = ({ members, isLoading, search, onSearchChange, onEdit, onRemove }) => {
  const trimmed = search.trim();
  const searching = trimmed.length > 0;
  const subtitle = isLoading
    ? 'Loading…'
    : searching
      ? `${members.length} ${members.length === 1 ? 'result' : 'results'} for “${trimmed}”`
      : `${members.length} member${members.length === 1 ? '' : 's'} with dashboard access`;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-[14px] font-bold text-gray-900">Team members</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">{subtitle}</p>
        </div>
        <div className="relative">
          <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search anyone by name, email or phone…"
            aria-label="Search members"
            className="pl-8 pr-7 py-[7px] text-[12px] border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] w-72 max-w-full transition-all placeholder:text-gray-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>
      {isLoading ? (
        <InlineLoader message="Loading team…" className="min-h-[140px]" />
      ) : members.length === 0 ? (
        searching ? (
          <EmptyState
            message="No one matches your search"
            hint="Try a different name, email, or phone number."
            className="min-h-[140px]"
          />
        ) : (
          <EmptyState
            message="No staff members yet"
            hint="Invite your first teammate above, or search to find a customer or driver."
            className="min-h-[140px]"
          />
        )
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Member</th>
                <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Role</th>
                <th className="px-6 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Joined</th>
                <th className="px-6 py-3 text-right text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {members.map((member) => {
                const isOwner = member.role === OWNER_ROLE;
                // Only actual staff rows get management actions. Customer /
                // driver rows surface here via search but stay view-only —
                // their role dropdown could otherwise promote them to staff.
                // The VIEWER's own permission set gates each action besides
                // that (owner/legacy sessions pass everything) — the server
                // re-checks the same permissions on the endpoints.
                const canManage = !isOwner && member.role !== 'customer' && member.role !== 'driver';
                const viewerCanEdit = canAny(['team.manage', 'team.edit_member', 'team.suspend_member']);
                const viewerCanRemove = canAny(['team.manage', 'team.remove_member']);
                const isDisabled = member.is_disabled;
                const initials = (member.name || member.email).split(/\s+/).map((p) => p.charAt(0)).slice(0, 2).join('').toUpperCase();
                return (
                  <tr
                    key={member.id}
                    className={`hover:bg-gray-50 ${isDisabled ? 'opacity-60' : ''}`}
                  >
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold ${colorFor(member.role || 'default')} ${isDisabled ? 'grayscale' : ''}`}>
                          {initials || '?'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-gray-900 truncate flex items-center gap-1.5">
                            {member.name}
                            {isDisabled && (
                              <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                                Disabled
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate">{member.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${colorFor(member.role)}`}>
                        {member.role_label}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-[11px] text-gray-500">
                      {member.created_at ? formatMerchantDate(member.created_at) : '-'}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="flex items-center justify-end gap-3">
                        {canManage && viewerCanEdit && (
                          <button
                            onClick={() => onEdit(member)}
                            className="text-[11px] font-semibold text-[#2548AB] hover:text-[#1e3d8f]"
                          >
                            Edit
                          </button>
                        )}
                        {canManage && viewerCanRemove && (
                          <button
                            onClick={() => { void onRemove(member); }}
                            className="text-[11px] font-semibold text-rose-600 hover:text-rose-800"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default MembersTable;
