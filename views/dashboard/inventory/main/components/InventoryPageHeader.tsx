import React from 'react';
import InventoryTabs from './InventoryTabs';

interface InventoryPageHeaderProps {
  title: string;
  /** One line saying what the page is for. */
  description?: React.ReactNode;
  /** Page-level actions, shown at the right of the title row. */
  children?: React.ReactNode;
}

/**
 * The top of every inventory sub-page: the section tabs, then the page's own
 * title, one line saying what it is for, and its actions. The tabs are how a
 * merchant moves between the pages, so no page carries a "back" button.
 */
const InventoryPageHeader: React.FC<InventoryPageHeaderProps> = ({ title, description, children }) => (
  <>
    <InventoryTabs />
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <div className="min-w-[220px] flex-1">
        <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
        {description && <p className="text-xs text-gray-500">{description}</p>}
      </div>
      {children}
    </div>
  </>
);

export default InventoryPageHeader;
