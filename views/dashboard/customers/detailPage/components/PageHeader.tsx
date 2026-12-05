import React from 'react';
import type { PageHeaderProps } from '../types';

const PageHeader: React.FC<PageHeaderProps> = ({
  customer,
  displayName,
  onToggleBlockRequest,
  onEdit,
  onBack,
}) => {
  return (
    <div className="flex items-center justify-between mb-3">
      <nav className="flex items-center gap-1.5 text-[12px] text-gray-500">
        <button
          onClick={onBack}
          className="hover:text-[#2548AB] transition-colors"
        >
          Customers
        </button>
        <svg className="w-3 h-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
        <span className="font-semibold text-gray-900">{displayName}</span>
      </nav>
      <div className="flex items-center gap-2">
        {onToggleBlockRequest && (
        <button
          onClick={() => onToggleBlockRequest(customer.status === 'blocked' ? 'unblock' : 'block')}
          className={`px-3 py-1.5 text-[12px] font-medium rounded-lg transition-colors flex items-center gap-1.5 border ${
            customer.status === 'blocked'
              ? 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
              : 'text-rose-600 bg-rose-50 border-rose-200 hover:bg-rose-100'
          }`}
        >
          {customer.status === 'blocked' ? (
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
          Edit customer
        </button>
        )}
      </div>
    </div>
  );
};

export default PageHeader;
