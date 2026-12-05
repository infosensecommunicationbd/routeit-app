import React from 'react';
import ToggleSwitch from '../../../../../components/common/ToggleSwitch';

interface OrdersToolbarProps {
  activeTab: 'all' | 'draft' | 'batch';
  onChangeTab: (tab: 'all' | 'draft' | 'batch') => void;
  statusCountAll: number;
  /** Label of the first tab. "Active orders" in the live list; "Archived
   *  orders" in the archive view, where the number counts archived rows. */
  allTabLabel?: string;
  /** Hides the count pills (e.g. while the orders request has failed, when a
   *  "0" would read as "no orders"). */
  hideCounts?: boolean;
  /** Number of draft orders — badge on the Draft tab. */
  draftCount: number;
  /** While the first fetch is in flight the count is 0; show a skeleton pill
   *  instead of flashing "0" before the real total lands. */
  loading?: boolean;
  viewMode: 'table' | 'cards';
  onSwitchViewMode: (mode: 'table' | 'cards') => void;
  /** Omitted when the role cannot create orders — the button is hidden. */
  onAddOrder?: () => void;
  /** False hides the Import orders tab (creating orders in bulk). */
  showImportTab?: boolean;
  /** Tenant-wide auto-dispatch controls — the backend AutoDispatchService reads
   *  these same flags when it ranks drivers at order creation. */
  autoDispatch: boolean;
  /** Both omitted when the role cannot manage dispatch — the controls are hidden. */
  onAutoDispatchToggle?: () => void;
  onAutoDispatchRulesClick?: () => void;
}

export const OrdersToolbar: React.FC<OrdersToolbarProps> = ({
  activeTab,
  onChangeTab,
  statusCountAll,
  allTabLabel = 'Active orders',
  hideCounts = false,
  draftCount,
  loading = false,
  viewMode,
  onSwitchViewMode,
  onAddOrder,
  showImportTab = true,
  autoDispatch,
  onAutoDispatchToggle,
  onAutoDispatchRulesClick,
}) => (
  <div className="mb-3 flex items-center gap-3 flex-wrap">
    {onAddOrder && (<>
    <button onClick={onAddOrder} data-setup-anchor="add-order" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#2548AB] text-white text-[11px] font-medium rounded-lg hover:bg-[#1e3d8f] transition-all shadow-sm">
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
      Add order
    </button>
    <div className="hidden lg:block w-px h-7 bg-gray-200" />
    </>)}
    <div className="bg-white rounded-xl border border-gray-200/80 p-1 inline-flex gap-0.5">
      {([{ key: 'all' as const, label: allTabLabel, count: hideCounts ? undefined : statusCountAll }, { key: 'draft' as const, label: 'Draft', count: hideCounts ? undefined : draftCount }, { key: 'batch' as const, label: 'Import orders' }]).filter(tab => showImportTab || tab.key !== 'batch').map(tab => (
        <button key={tab.key} onClick={() => onChangeTab(tab.key)}
          className={`px-3.5 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-200 ${activeTab === tab.key ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
          {tab.label}
          {tab.count !== undefined && (
            loading
              ? <span className={`ml-1.5 inline-block w-5 h-4 align-middle rounded-full animate-pulse ${activeTab === tab.key ? 'bg-white/20' : 'bg-gray-200'}`} aria-hidden="true" />
              : <span className={`ml-1.5 text-[11px] px-1.5 py-0.5 rounded-full ${activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'}`}>{tab.count}</span>
          )}
        </button>
      ))}
    </div>
    <div className="ml-auto flex items-center gap-2">
      {/* Auto-assign — tenant-wide dispatch toggle. Persists to the same
          dispatch_settings the backend reads when auto-assigning drivers at
          order creation, so this is authoritative, not cosmetic. */}
      {onAutoDispatchToggle && onAutoDispatchRulesClick && (<>
      <div className="flex items-center gap-2 bg-white rounded-lg border border-gray-200 px-3 py-1.5 shadow-sm">
        <span className="text-[11px] font-semibold text-gray-500">Auto-assign</span>
        <ToggleSwitch
          checked={autoDispatch}
          onChange={() => onAutoDispatchToggle()}
          tone="success"
          label="Auto-assign"
        />
      </div>
      <button
        onClick={onAutoDispatchRulesClick}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-[11px] font-semibold text-gray-600 shadow-sm transition-colors hover:bg-gray-50 hover:text-gray-800"
      >
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        Rules
      </button>
      </>)}
      {activeTab !== 'batch' && (
        <div className="flex items-center overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => onSwitchViewMode('table')}
            title="Table view"
            aria-label="Table view"
            aria-pressed={viewMode === 'table'}
            className={`p-1.5 transition-all ${viewMode === 'table' ? 'bg-[#2548AB] text-white' : 'text-gray-400 hover:text-gray-600'}`}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onSwitchViewMode('cards')}
            title="Card view"
            aria-label="Card view"
            aria-pressed={viewMode === 'cards'}
            className={`p-1.5 transition-all ${viewMode === 'cards' ? 'bg-[#2548AB] text-white' : 'text-gray-400 hover:text-gray-600'}`}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
            </svg>
          </button>
        </div>
      )}
    </div>
  </div>
);
