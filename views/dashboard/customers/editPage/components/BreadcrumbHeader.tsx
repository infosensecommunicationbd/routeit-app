import React from 'react';

interface BreadcrumbHeaderProps {
  displayName: string;
  customerId: number;
  isSavingProfile: boolean;
  isProfileDirty: boolean;
  onNavigateCustomers: () => void;
  onNavigateDetail: () => void;
  onCancel: () => void;
  onSave: () => void;
}

const BreadcrumbHeader: React.FC<BreadcrumbHeaderProps> = ({
  displayName,
  isSavingProfile,
  isProfileDirty,
  onNavigateCustomers,
  onNavigateDetail,
  onCancel,
  onSave,
}) => (
  <div className="flex items-center justify-between mb-3">
    <nav className="flex items-center gap-1.5 text-[12px] text-gray-500">
      <button onClick={onNavigateCustomers} className="hover:text-[#2548AB] transition-colors">
        Customers
      </button>
      <svg className="w-3 h-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
      <button onClick={onNavigateDetail} className="hover:text-[#2548AB] transition-colors">
        {displayName}
      </button>
      <svg className="w-3 h-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
      <span className="font-semibold text-gray-900">Edit</span>
    </nav>
    <div className="flex items-center gap-2">
      <button
        onClick={onCancel}
        disabled={isSavingProfile}
        className="px-3 py-1.5 text-[12px] font-medium text-gray-700 border border-gray-200 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
      >
        Cancel
      </button>
      <button
        onClick={onSave}
        disabled={isSavingProfile || !isProfileDirty}
        title={!isProfileDirty ? 'No changes to save' : undefined}
        className="px-4 py-1.5 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isSavingProfile ? (
          <>
            <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
            </svg>
            Saving…
          </>
        ) : (
          <>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
            Save changes
          </>
        )}
      </button>
    </div>
  </div>
);

export default BreadcrumbHeader;
