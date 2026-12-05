import type { DashboardSearchShortcut } from './types';

export const COMPANY_LOGO_STORAGE_KEY = 'routeit_company_logo_url';
export const COMPANY_NAME_STORAGE_KEY = 'routeit_company_name';

export const readCompanyBrand = () => {
  if (typeof window === 'undefined') {
    return { logoUrl: '', companyName: '' };
  }

  // Only the logo + name are consumed by the sidebar; the brand-color keys
  // live in settings/constants.ts and are applied via the theme system, not
  // through this brand object — keeping the shape to {logoUrl, companyName}
  // matches the Sidebar prop type so nothing is silently dropped.
  return {
    logoUrl: localStorage.getItem(COMPANY_LOGO_STORAGE_KEY) || '',
    companyName: localStorage.getItem(COMPANY_NAME_STORAGE_KEY) || '',
  };
};

export const PAGE_TITLE_MAP: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/orders': 'Orders',
  '/dashboard/orders/trash': 'Orders trash',
  '/dashboard/deliveries': 'Deliveries',
  '/dashboard/drivers': 'Drivers',
  '/dashboard/drivers/trash': 'Drivers trash',
  '/dashboard/driver-payouts': 'Driver payouts',
  '/dashboard/customers': 'Customers',
  '/dashboard/customers/trash': 'Customers trash',
  '/dashboard/inventory': 'Inventory',
  '/dashboard/inventory/trash': 'Inventory trash',
  '/dashboard/inventory/categories': 'Categories',
  '/dashboard/inventory/categories/trash': 'Categories trash',
  '/dashboard/inventory/attributes': 'Attributes',
  '/dashboard/inventory/attributes/trash': 'Attributes trash',
  '/dashboard/inventory/history': 'Stock history',
  '/dashboard/inventory/low-stock': 'Low stock',
  '/dashboard/inventory/stocktakes': 'Stocktakes',
  '/dashboard/inventory/purchase-orders': 'Purchase orders',
  '/dashboard/inventory/suppliers': 'Suppliers',
  '/dashboard/inventory/scan': 'Scan mode',
  '/dashboard/payments': 'Payments',
  '/dashboard/labels': 'Labels',
  '/dashboard/print': 'Print',
  '/dashboard/analytics': 'Analytics',
  '/dashboard/settings': 'Settings',
  '/dashboard/notifications': 'Notifications',
  '/dashboard/profile': 'My profile',
  '/dashboard/support': 'Support',
};

/** Parameterised routes (`:id` segments), checked after the exact map. */
const PAGE_TITLE_PATTERNS: Array<[RegExp, string]> = [
  [/^\/dashboard\/orders\/[^/]+\/edit$/, 'Edit order'],
  [/^\/dashboard\/orders\/[^/]+$/, 'Order details'],
  [/^\/dashboard\/drivers\/[^/]+\/edit$/, 'Edit driver'],
  [/^\/dashboard\/drivers\/[^/]+$/, 'Driver details'],
  [/^\/dashboard\/customers\/[^/]+\/edit$/, 'Edit customer'],
  [/^\/dashboard\/customers\/[^/]+$/, 'Customer details'],
];

/** The header title for a dashboard path — never a raw URL segment like an id. */
export const getDashboardPageTitle = (pathname: string): string => {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const fromMap = PAGE_TITLE_MAP[path];
  if (fromMap) return fromMap;
  const hit = PAGE_TITLE_PATTERNS.find(([re]) => re.test(path));
  if (hit) return hit[1];
  const segment = path.split('/').filter((s) => s && !/^\d+$/.test(s)).pop();
  if (!segment || segment === 'dashboard') return 'Dashboard';
  const words = segment.replace(/[-_]+/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * Navigation shortcuts powering the header search. Mirrors the customer/driver
 * modules (see `customerSearchShortcuts` / `driverSearchShortcuts`) — the search
 * only jumps to real dashboard pages, never fabricated order/customer records.
 * Keep paths in sync with `PAGE_TITLE_MAP` and the sidebar `navSections`.
 */
export const merchantSearchShortcuts: DashboardSearchShortcut[] = [
  { path: '/dashboard', label: 'Dashboard', description: 'Overview with deliveries, revenue, and activity', keywords: 'home dashboard overview summary command center widgets stats revenue' },
  { path: '/dashboard/orders', label: 'Orders', description: 'View, create, and manage orders', keywords: 'orders order create new manage list history' },
  { path: '/dashboard/deliveries', label: 'Deliveries', description: 'Live delivery board and route map', keywords: 'deliveries delivery board map routes active tracking dispatch' },
  { path: '/dashboard/drivers', label: 'Drivers', description: 'Manage drivers and their status', keywords: 'drivers driver fleet team riders couriers manage online' },
  { path: '/dashboard/driver-payouts', label: 'Driver payouts', description: 'Review and approve driver payouts', keywords: 'driver payouts pay earnings money approve payments wages' },
  { path: '/dashboard/customers', label: 'Customers', description: 'Customer directory and details', keywords: 'customers customer clients directory contacts people' },
  { path: '/dashboard/inventory', label: 'Inventory', description: 'Products, stock, and catalog items', keywords: 'inventory stock products items catalog goods sku' },
  { path: '/dashboard/inventory/history', label: 'Stock history', description: 'Every stock movement, newest first', keywords: 'stock history movements ledger adjustments received sold returned' },
  { path: '/dashboard/inventory/low-stock', label: 'Low stock', description: 'Products to reorder, grouped by supplier', keywords: 'low stock reorder alert running out replenish' },
  { path: '/dashboard/inventory/stocktakes', label: 'Stocktakes', description: 'Count a branch and correct the stock', keywords: 'stocktake count cycle count physical inventory audit' },
  { path: '/dashboard/inventory/purchase-orders', label: 'Purchase orders', description: 'Order stock and receive deliveries', keywords: 'purchase orders buying receiving goods supplier order' },
  { path: '/dashboard/inventory/suppliers', label: 'Suppliers', description: 'Who you buy stock from', keywords: 'suppliers vendors wholesalers contacts' },
  { path: '/dashboard/inventory/scan', label: 'Scan mode', description: 'Look up a product by barcode or SKU', keywords: 'scan barcode scanner lookup sku warehouse' },
  { path: '/dashboard/print', label: 'Print', description: 'Labels, invoices, and printable documents', keywords: 'print labels invoices documents shipping barcode receipts' },
  { path: '/dashboard/analytics', label: 'Analytics', description: 'Performance metrics and reports', keywords: 'analytics reports metrics insights charts stats performance revenue' },
  { path: '/dashboard/support', label: 'Support', description: 'Manage support tickets', keywords: 'support help tickets issues contact problem' },
  { path: '/dashboard/settings', label: 'Settings', description: 'Business profile, delivery, branding, notifications', keywords: 'settings profile account preferences delivery branding notifications security payment integrations' },
  { path: '/dashboard/notifications', label: 'Notifications', description: 'All your notifications and alerts', keywords: 'notifications alerts updates inbox bell' },
];

/**
 * Status values that count as an "open" support ticket for the sidebar
 * badge. The badge itself is computed in DashboardLayout from the real
 * tickets API (see fetchMerchantTickets) — this list keeps the definition
 * of "needs attention" in one place.
 */
export const OPEN_SUPPORT_TICKET_STATUSES = ['open', 'in_progress', 'waiting_customer'];
