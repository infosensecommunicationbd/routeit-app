import React from 'react';

export const QuickActions: React.FC<{
  onNewOrder: () => void;
  onAddDriver: () => void;
  onAddCustomer: () => void;
  onNewTicket: () => void;
}> = ({ onNewOrder, onAddDriver, onAddCustomer, onNewTicket }) => {
  const plusIcon = (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
  );

  const actions = [
    { label: 'Add order', onClick: onNewOrder, icon: plusIcon },
    { label: 'Add driver', onClick: onAddDriver, icon: plusIcon },
    { label: 'Add customer', onClick: onAddCustomer, icon: plusIcon },
    { label: 'Add support ticket', onClick: onNewTicket, icon: plusIcon },
  ];

  return (
    <div className="mb-3 flex items-center gap-1.5 flex-wrap">
      {actions.map((action) => (
        <button
          key={action.label}
          onClick={action.onClick}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900 hover:border-gray-300 transition-colors shadow-sm"
        >
          <span className="w-5 h-5 flex items-center justify-center text-gray-400">{action.icon}</span>
          <span className="text-[11px] font-medium">{action.label}</span>
        </button>
      ))}
    </div>
  );
};
