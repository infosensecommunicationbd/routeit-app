import React from 'react';
import type { DriverSettingsTab } from '../types';

interface TabDescriptor {
  id: DriverSettingsTab;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: React.ReactNode;
  /** One-line description shown under the label in the sidebar nav. */
  description?: string;
}

interface Props {
  tabs: TabDescriptor[];
  activeTab: DriverSettingsTab;
  onChange: (tab: DriverSettingsTab) => void;
}

/**
 * Vertical settings nav. Driver settings has eight sections, which overflowed a
 * horizontal pill bar; a vertical sidebar nav scales cleanly, fits per-item
 * descriptions, and stacks above the content on mobile.
 */
const SettingsTabBar: React.FC<Props> = ({ tabs, activeTab, onChange }) => (
  <nav className="rounded-2xl border border-gray-200 bg-white p-2 shadow-sm" aria-label="Driver settings sections">
    {tabs.map((tab) => {
      const Icon = tab.icon;
      const isActive = activeTab === tab.id;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          aria-current={isActive ? 'page' : undefined}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2548AB]/30 ${
            isActive ? 'bg-[#2548AB]/10 text-[#2548AB]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#2548AB]' : 'text-gray-400'}`} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center text-[12px] font-semibold leading-tight">
              {tab.label}
              {tab.badge}
            </span>
            {tab.description && (
              <span className={`mt-0.5 block text-[11px] leading-tight ${isActive ? 'text-[#2548AB]/70 dark:text-[#93b4ff]/80' : 'text-gray-400'}`}>
                {tab.description}
              </span>
            )}
          </span>
        </button>
      );
    })}
  </nav>
);

export default SettingsTabBar;
