import React from 'react';
import type { Tab } from '../types';

interface TabCounts {
  all: number;
  pending: number;
  paid: number;
  requests: number;
}

const EarningsToolbar: React.FC<{
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  tabCounts: TabCounts;
  onRequestPayout: () => void;
}> = ({ activeTab, onTabChange, tabCounts, onRequestPayout }) => {
  return (
    /* Toolbar */
    <div className="mb-3 flex items-center gap-3 flex-wrap">
      <button
        onClick={onRequestPayout}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#2548AB] text-white text-[11px] font-medium rounded-lg hover:bg-[#1e3d8f] transition-all shadow-sm"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Request payout
      </button>

      <div className="hidden lg:block w-px h-7 bg-gray-200" />

      <div className="bg-white rounded-xl border border-gray-200/80 p-1 inline-flex gap-0.5">
        {(
          [
            { key: 'all' as const,      label: 'All payouts',     count: tabCounts.all },
            // No "Pending" payouts tab: payouts are only ever created in 'Paid'
            // status (markRequestPaid), so it was permanently empty. In-flight
            // state lives on the "Payout requests" tab instead.
            { key: 'paid' as const,     label: 'Paid',            count: tabCounts.paid },
            { key: 'requests' as const, label: 'Payout requests', count: tabCounts.requests },
          ]
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => onTabChange(tab.key)}
            className={`px-3.5 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-200 ${
              activeTab === tab.key
                ? 'bg-[#2548AB] text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            {tab.label}
            <span
              className={`ml-1.5 text-[11px] px-1.5 py-0.5 rounded-full ${
                activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default EarningsToolbar;
