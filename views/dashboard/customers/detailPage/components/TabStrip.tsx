import React from 'react';
import type { TabStripProps } from '../types';

const TabStrip: React.FC<TabStripProps> = ({ activeTab, setActiveTab, totalOrders, ratingsCount, feedbackCount }) => {
  return (
    <div className="border-b border-gray-100 px-5 flex items-center">
      {([
        { key: 'profile' as const, label: 'Profile' },
        { key: 'orders' as const, label: 'Orders', count: totalOrders },
        { key: 'activity' as const, label: 'Activity' },
        { key: 'ratings' as const, label: 'Ratings', count: ratingsCount },
        { key: 'feedback' as const, label: 'Feedback', count: feedbackCount },
        { key: 'rewards' as const, label: 'Rewards' },
        { key: 'wallet' as const, label: 'Wallet' },
      ]).map((tab) => (
        <button
          key={tab.key}
          onClick={() => setActiveTab(tab.key)}
          className={`px-4 py-3 text-[12px] font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === tab.key
              ? 'border-[#2548AB] text-[#2548AB]'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          {tab.label}
          {tab.count != null && (
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
              activeTab === tab.key ? 'bg-[#2548AB]/10 text-[#2548AB]' : 'bg-gray-100 text-gray-500'
            }`}>
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
};

export default TabStrip;
