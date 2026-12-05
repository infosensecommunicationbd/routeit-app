import React, { useState } from 'react';
import type { PermissionCatalogEntry, RoleSummary } from '../../../../../services/team';
import { colorFor } from '../helpers';
import { OWNER_ROLE } from '../constants';
import PermissionGrid from './PermissionGrid';
import RoleEditor from './RoleEditor';

interface RoleCardProps {
  role: RoleSummary;
  catalog: PermissionCatalogEntry[];
  isEditing: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSave: (input: { description: string; permissions: string[] }) => void;
  onDelete: () => void;
}

const RoleCard: React.FC<RoleCardProps> = ({ role, catalog, isEditing, onStartEdit, onCancelEdit, onSave, onDelete }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  if (isEditing) {
    return (
      <RoleEditor
        mode="edit"
        catalog={catalog}
        role={role}
        initial={{ name: role.name, description: role.description ?? '', permissions: role.permissions }}
        onCancel={onCancelEdit}
        onSave={(form) => onSave({ description: form.description, permissions: form.permissions })}
      />
    );
  }

  const grantedCount = role.permissions.length;
  const totalCount = catalog.length;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-md hover:border-gray-300 transition-all overflow-hidden">
      <div
        className={`w-full px-6 py-4 flex items-start justify-between gap-3 text-left hover:bg-gray-50/60 dark:hover:bg-slate-800/60 transition-colors ${isExpanded ? 'border-b border-gray-100' : ''}`}
      >
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="flex items-start gap-3 min-w-0 flex-1 text-left bg-transparent border-0 p-0 m-0 cursor-pointer"
        >
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-[14px] font-bold shrink-0 border ${colorFor(role.name)}`}>
            {role.label.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-[14px] font-bold text-gray-900">{role.label}</h4>
              {role.is_system ? (
                <span
                  title="Built-in role — can be edited (except Owner) but not deleted"
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200"
                >
                  System
                </span>
              ) : (
                <span
                  title="Custom role you created — can be edited or deleted"
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#2548AB]/10 text-[#2548AB] border border-[#2548AB]/20"
                >
                  Custom
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-500 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-full">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                </svg>
                {role.member_count} member{role.member_count === 1 ? '' : 's'}
              </span>
              {totalCount > 0 && (
                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                  grantedCount === totalCount ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                  grantedCount === 0 ? 'bg-gray-50 text-gray-500 border-gray-200' :
                  'bg-amber-50 text-amber-700 border-amber-200'
                }`}>
                  {grantedCount}/{totalCount} permissions
                </span>
              )}
            </div>
            {role.description && (
              <p className="text-[12px] text-gray-600 mt-1.5">
                {role.description.replace(/\s+—\s+/g, ', ')}
              </p>
            )}
          </div>
        </button>
        <div className="flex items-center gap-1 shrink-0">
          {role.name !== OWNER_ROLE && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onStartEdit(); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] hover:bg-[#2548AB]/5 rounded-lg transition-colors cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" />
              </svg>
              Edit
            </button>
          )}
          {!role.is_system && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
              </svg>
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Collapse permissions' : 'Expand permissions'}
            className="ml-1 w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          >
            <svg className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m19 9-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>
      {isExpanded && <PermissionGrid catalog={catalog} granted={role.permissions} />}
    </div>
  );
};

export default RoleCard;
