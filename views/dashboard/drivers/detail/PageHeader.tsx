import React from 'react';

interface PageHeaderProps {
  displayName: string;
  isBlocked: boolean;
  /** True while the driver is still on a merchant-issued temporary
   *  password — renders the "Temporary password" badge by the name. */
  isTempPassword?: boolean;
  onBack: () => void;
  /* Omitted when the role cannot perform them — the buttons are hidden. */
  onAssignOrder?: () => void;
  onMessage: () => void;
  onToggleStatus?: () => void;
  onEdit?: () => void;
}

const PageHeader: React.FC<PageHeaderProps> = ({ displayName, isBlocked, isTempPassword = false, onBack, onAssignOrder, onMessage, onToggleStatus, onEdit }) => (
  <div className="flex flex-wrap items-center justify-between gap-y-2 mb-3">
    <nav className="flex items-center gap-1.5 text-[12px] text-gray-500">
      <button onClick={onBack} className="hover:text-[#2548AB] transition-colors">Drivers</button>
      <svg className="w-3 h-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
      <span className="font-semibold text-gray-900">{displayName}</span>
      {isTempPassword && (
        <span className="ml-1 inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
          Temporary password
        </span>
      )}
    </nav>
    <div className="flex items-center gap-2">
      {onAssignOrder && (
      <button
        onClick={onAssignOrder}
        className="px-3 py-1.5 text-[12px] font-medium text-gray-700 border border-gray-200 bg-white rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-1.5"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
        Assign order
      </button>
      )}
      <button
        onClick={onMessage}
        className="px-3 py-1.5 text-[12px] font-medium text-gray-700 border border-gray-200 bg-white rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-1.5"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.87 9.87 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
        Message driver
      </button>
      {onToggleStatus && (
      <button
        onClick={onToggleStatus}
        className={`px-3 py-1.5 text-[12px] font-medium rounded-lg transition-colors flex items-center gap-1.5 border ${
          isBlocked
            ? 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
            : 'text-rose-600 bg-rose-50 border-rose-200 hover:bg-rose-100'
        }`}
      >
        {isBlocked ? (
          <>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
            Unblock
          </>
        ) : (
          <>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>
            Block
          </>
        )}
      </button>
      )}
      {onEdit && (
      <button
        onClick={onEdit}
        className="px-4 py-1.5 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] transition-colors flex items-center gap-1.5 shadow-sm"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
        </svg>
        Edit driver
      </button>
      )}
    </div>
  </div>
);

export default PageHeader;
