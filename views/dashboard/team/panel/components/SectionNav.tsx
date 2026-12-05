import React from 'react';
import { TABS } from '../constants';
import type { TabDef } from '../types';

interface SectionNavProps {
  activeSection: TabDef['id'];
  onChange: (id: TabDef['id']) => void;
  membersCount: number;
  rolesCount: number;
  /** Hides the Roles tab for staff whose role lacks `roles.manage` — the
   *  backend rejects the roles endpoints for them anyway. */
  showRoles?: boolean;
}

const SectionNav: React.FC<SectionNavProps> = ({ activeSection, onChange, membersCount, rolesCount, showRoles = true }) => (
  <div className="border-b border-gray-200">
    <nav className="-mb-px flex gap-6">
      {TABS.filter((t) => showRoles || t.id !== 'roles').map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`pb-3 text-[13px] font-semibold border-b-2 -mb-px transition-colors ${
            activeSection === t.id
              ? 'border-[#2548AB] text-[#2548AB]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          {t.label}
          {t.id === 'members' && (
            <span className="ml-1.5 text-[11px] font-medium text-gray-400">{membersCount}</span>
          )}
          {t.id === 'roles' && (
            <span className="ml-1.5 text-[11px] font-medium text-gray-400">{rolesCount}</span>
          )}
        </button>
      ))}
    </nav>
  </div>
);

export default SectionNav;
