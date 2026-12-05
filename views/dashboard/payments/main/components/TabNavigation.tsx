import React from 'react';
import { tabs } from '../../constants';

export type PaymentsTabId = 'overview' | 'invoices' | 'methods' | 'refunds';

interface TabNavigationProps {
  activeTab: PaymentsTabId;
  setActiveTab: (id: PaymentsTabId) => void;
}

export const TabNavigation: React.FC<TabNavigationProps> = ({ activeTab, setActiveTab }) => {
  return (
    <div className="mb-6">
      <div className="inline-flex items-center gap-1 bg-gray-100 rounded-xl p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-[12px] font-medium rounded-lg transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <span className={activeTab === tab.id ? 'text-[#2548AB]' : 'text-gray-400'}>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
};
