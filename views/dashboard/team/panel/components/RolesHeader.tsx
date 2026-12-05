import React from 'react';
import type { RoleSummary } from '../../../../../services/team';

interface RolesHeaderProps {
  onCreate: () => void;
  // Optional so the header still renders if a caller hasn't wired the list
  // through yet; when present it powers the "N roles · M custom" summary.
  roles?: RoleSummary[];
}

const RolesHeader: React.FC<RolesHeaderProps> = ({ onCreate, roles }) => {
  const total = roles?.length ?? 0;
  const customCount = roles ? roles.filter((r) => !r.is_system).length : 0;

  return (
  <div className="rounded-2xl border border-gray-200 bg-white px-5 py-4 flex items-center justify-between gap-4 shadow-sm">
    <div className="flex items-center gap-3.5 min-w-0">
      <div className="w-11 h-11 rounded-xl bg-[#2548AB]/10 flex items-center justify-center text-[#2548AB] shrink-0">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z" />
        </svg>
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-[14px] font-bold text-gray-900">Roles & permissions</h3>
          {total > 0 && (
            <span className="text-[11px] font-medium text-gray-500 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-full">
              {total} role{total === 1 ? '' : 's'}
              {customCount > 0 && ` · ${customCount} custom`}
            </span>
          )}
        </div>
        <p className="text-[11.5px] text-gray-500 mt-0.5">
          Define which actions each role can perform. System roles can be edited (except Owner) but not deleted.
        </p>
      </div>
    </div>
    <button
      onClick={onCreate}
      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2548AB] text-white text-[12px] font-semibold rounded-lg shadow-sm hover:bg-[#1e3d8f] transition-colors shrink-0"
    >
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
      </svg>
      New role
    </button>
  </div>
  );
};

export default RolesHeader;
