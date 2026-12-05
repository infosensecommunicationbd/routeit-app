import React from 'react';
import { TABS } from '../constants';
import type { TabKey } from '../types';

interface WalletTabsBarProps {
  activeTab: TabKey;
  onChange: (tab: TabKey) => void;
}

const WalletTabsBar: React.FC<WalletTabsBarProps> = ({ activeTab, onChange }) => (
  <div className="border-b border-gray-100 px-4 py-3">
    <div className="inline-flex flex-wrap rounded-xl bg-gray-100 p-1">
      {TABS.map((t) => {
        const isActive = activeTab === t.key;
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            className={`rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
              isActive ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  </div>
);

export default WalletTabsBar;
