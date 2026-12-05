import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Section navigation for Inventory. The inventory area grew from one
 * page (products) into a small suite — the catalogue, then the stock
 * side (history, low stock, stocktakes), then purchasing (purchase
 * orders, suppliers), then scan mode. A row of toolbar buttons on the
 * products page alone didn't read as navigation and vanished on the
 * other pages; these tabs sit at the top of every inventory page so
 * the section feels like one place.
 *
 * Only routes that exist are listed — extend TABS as new inventory
 * pages land rather than linking to placeholders.
 */
const under = (path: string) => (pathname: string) => pathname === path || pathname.startsWith(`${path}/`);

const TABS: Array<{ label: string; path: string; match: (pathname: string) => boolean }> = [
  {
    label: 'Products',
    path: '/dashboard/inventory',
    match: (p) => p === '/dashboard/inventory' || p === '/dashboard/inventory/trash',
  },
  { label: 'Categories', path: '/dashboard/inventory/categories', match: under('/dashboard/inventory/categories') },
  { label: 'Attributes', path: '/dashboard/inventory/attributes', match: under('/dashboard/inventory/attributes') },
  { label: 'Stock history', path: '/dashboard/inventory/history', match: under('/dashboard/inventory/history') },
  { label: 'Low stock', path: '/dashboard/inventory/low-stock', match: under('/dashboard/inventory/low-stock') },
  { label: 'Stocktakes', path: '/dashboard/inventory/stocktakes', match: under('/dashboard/inventory/stocktakes') },
  { label: 'Purchase orders', path: '/dashboard/inventory/purchase-orders', match: under('/dashboard/inventory/purchase-orders') },
  { label: 'Suppliers', path: '/dashboard/inventory/suppliers', match: under('/dashboard/inventory/suppliers') },
  { label: 'Scan mode', path: '/dashboard/inventory/scan', match: under('/dashboard/inventory/scan') },
];

const InventoryTabs: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <nav aria-label="Inventory sections" className="mb-3 flex flex-wrap items-center gap-1 border-b border-gray-200">
      {TABS.map((tab) => {
        const active = tab.match(pathname);
        return (
          <button
            key={tab.path}
            type="button"
            onClick={() => navigate(tab.path)}
            aria-current={active ? 'page' : undefined}
            className={`relative rounded-t-lg px-3.5 py-2 text-[13px] font-medium transition-colors ${
              active
                ? 'text-[#2548AB] after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-[#2548AB]'
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
      <span className="ml-auto hidden pb-1 text-[11px] text-gray-400 2xl:block">
        Tip: press Ctrl/⌘ K anywhere to jump to a product
      </span>
    </nav>
  );
};

export default InventoryTabs;
