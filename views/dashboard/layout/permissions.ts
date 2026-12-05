/*
 * Merchant-dashboard permission gating — the single map from dashboard
 * surfaces (sidebar sections, routes, settings tabs) to the tenant
 * permission names that unlock them (see the backend TenantPermission
 * catalog). Consumed by DashboardLayout (sidebar locks + route guard)
 * and SettingsView (tab visibility).
 *
 * Owners and legacy sessions carry no restriction (`canAny` is permissive
 * when the session has no permission list) — only staff members signed in
 * with a limited role see locks. The server independently enforces the
 * team/roles endpoints, so this layer is about honest navigation, not
 * security.
 */

import { useEffect, useState } from 'react';
import { AUTH_SESSION_UPDATED_EVENT } from '../../../services/auth';
import { canAny } from '../../../services/team';

/**
 * Re-render trigger for permission-gated UI. `can()`/`canAny()` read the
 * session synchronously, so components using them only reflect a
 * permissions refresh (see `refreshTenantSessionPermissions`) if something
 * re-renders them — this hook bumps on every AUTH_SESSION_UPDATED_EVENT.
 * Reference the returned counter in memo deps (or just call the hook for
 * its subscription) wherever gating must stay live.
 */
export function usePermissionsVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(AUTH_SESSION_UPDATED_EVENT, bump);
    return () => window.removeEventListener(AUTH_SESSION_UPDATED_EVENT, bump);
  }, []);
  return version;
}

/** Settings tab → permissions that unlock it (any one suffices). */
export const SETTINGS_TAB_PERMISSIONS: Record<string, string[]> = {
  profile: ['org.settings', 'branding.manage'],
  locations: ['locations.manage'],
  delivery: ['org.settings'],
  banners: ['branding.manage'],
  // Portal look and the merchant's own domain. Same permission as the other
  // branding surfaces — whoever may change how customers see the business may
  // change this too.
  branding: ['branding.manage'],
  rewards: ['org.settings'],
  integrations: ['integrations.manage'],
  notifications: ['notifications.manage'],
  users: [
    'team.manage',
    'team.invite',
    'team.edit_member',
    'team.suspend_member',
    'team.remove_member',
    'roles.manage',
  ],
  authentication: ['auth_settings.manage', 'security.manage'],
  // The merchant's plan, usage and platform invoices. Same scope as the
  // Payments page: whoever may see what the business is billed.
  billing: ['billing.view', 'billing.manage'],
};

/** Any settings permission at all → the Settings nav entry is usable. */
const ANY_SETTINGS_PERMISSION = Array.from(
  new Set(Object.values(SETTINGS_TAB_PERMISSIONS).flat()),
);

/**
 * Dashboard route prefix → permissions that unlock it (any one suffices).
 * Paths absent from this map (own profile, notifications) are always
 * accessible. Longest-prefix match — see `canAccessDashboardPath`.
 */
export const NAV_PATH_PERMISSIONS: Record<string, string[]> = {
  '/dashboard': ['dashboard.view'],
  '/dashboard/orders': ['orders.view'],
  '/dashboard/deliveries': ['deliveries.view'],
  '/dashboard/drivers': ['drivers.view'],
  '/dashboard/driver-payouts': ['billing.view', 'billing.manage'],
  '/dashboard/customers': ['customers.view'],
  '/dashboard/inventory': ['inventory.view'],
  '/dashboard/print': ['labels.view'],
  '/dashboard/labels': ['labels.view'],
  '/dashboard/payments': ['billing.view', 'billing.manage'],
  '/dashboard/analytics': ['analytics.view'],
  '/dashboard/support': ['support.view'],
  '/dashboard/settings': ANY_SETTINGS_PERMISSION,
};

/** Sidebar lock hint shown on entries the member's role doesn't include. */
export const NAV_LOCKED_HINT = 'Not available for your role';

/** Whether the signed-in member's role unlocks a dashboard nav path. */
export function canAccessNavPath(path: string): boolean {
  const perms = NAV_PATH_PERMISSIONS[path];
  return !perms || canAny(perms);
}

/**
 * Route-guard check for an arbitrary dashboard pathname. Matches the
 * longest configured prefix so `/dashboard/orders/trash` follows the
 * `/dashboard/orders` rule; `/dashboard` itself only matches exactly
 * (every dashboard route starts with it).
 */
export function canAccessDashboardPath(pathname: string): boolean {
  if (pathname === '/dashboard') return canAccessNavPath('/dashboard');
  let bestPrefix: string | null = null;
  for (const prefix of Object.keys(NAV_PATH_PERMISSIONS)) {
    if (prefix === '/dashboard') continue;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      if (!bestPrefix || prefix.length > bestPrefix.length) bestPrefix = prefix;
    }
  }
  return bestPrefix ? canAccessNavPath(bestPrefix) : true;
}

/**
 * Where to land a member whose role can't open the requested page. Walks
 * the nav in sidebar order and returns the first unlocked section; falls
 * back to the member's own profile page, which is never gated.
 */
export function firstAllowedDashboardPath(): string {
  const ordered = [
    '/dashboard',
    '/dashboard/orders',
    '/dashboard/deliveries',
    '/dashboard/drivers',
    '/dashboard/driver-payouts',
    '/dashboard/customers',
    '/dashboard/inventory',
    '/dashboard/print',
    '/dashboard/analytics',
    '/dashboard/support',
    '/dashboard/settings',
  ];
  for (const path of ordered) {
    if (canAccessNavPath(path)) return path;
  }
  return '/dashboard/profile';
}

/**
 * In-page actions → the permissions the API requires for them (any one
 * suffices). The same names the backend controllers check per action, kept
 * here once so buttons a role cannot use are hidden rather than offered and
 * refused.
 */
export type DashboardAction =
  | 'createOrder'
  | 'editOrder'
  | 'importOrders'
  | 'dispatchOrder'
  | 'archiveOrder'
  | 'manageAutoDispatch'
  | 'printLabel'
  | 'viewDriverRoster'
  | 'createCustomer'
  | 'editCustomer'
  | 'archiveCustomer'
  | 'createDriver'
  | 'editDriver'
  | 'reviewDriver'
  | 'archiveDriver'
  | 'manageInventory'
  | 'adjustStock'
  | 'assignDelivery'
  | 'createRefund'
  | 'decideRefund';

export const ACTION_PERMISSIONS: Record<DashboardAction, string[]> = {
  createOrder: ['orders.manage'],
  editOrder: ['orders.manage'],
  importOrders: ['orders.manage'],
  /** Assign / reassign a driver, status changes, cancel, reattempt, mark failed. */
  dispatchOrder: ['orders.manage', 'dispatch.manage'],
  /** Archive and restore. */
  archiveOrder: ['orders.delete'],
  /** The tenant-wide auto-assign switch and its rules. */
  manageAutoDispatch: ['dispatch.manage'],
  printLabel: ['labels.manage'],
  /** The driver list behind assignment pickers and the deliveries board. */
  viewDriverRoster: [
    'drivers.view', 'drivers.manage', 'drivers.delete', 'driver_documents.review',
    'orders.manage', 'dispatch.manage', 'deliveries.view', 'deliveries.manage',
  ],
  createCustomer: ['customers.manage'],
  editCustomer: ['customers.manage'],
  archiveCustomer: ['customers.delete'],
  createDriver: ['drivers.manage'],
  editDriver: ['drivers.manage'],
  /** Verify / unverify, suspend / reinstate, document review. */
  reviewDriver: ['drivers.manage', 'driver_documents.review'],
  archiveDriver: ['drivers.delete'],
  /** Add, edit, archive and restore products and categories. */
  manageInventory: ['inventory.manage'],
  adjustStock: ['stock.adjust'],
  /** Assigning from the deliveries board goes through the order status endpoint. */
  assignDelivery: ['orders.manage', 'dispatch.manage'],
  /** Raise a refund request (it lands as pending). */
  createRefund: ['refunds.manage', 'refunds.create'],
  /** Review, approve, reject or mark a refund paid. */
  decideRefund: ['refunds.manage'],
};

/** Whether the signed-in member's role may perform an in-page action. */
export function canDo(action: DashboardAction): boolean {
  return canAny(ACTION_PERMISSIONS[action]);
}

/** Settings tabs the signed-in member's role unlocks, in caller order. */
export function allowedSettingsTabs<T extends string>(tabs: T[]): T[] {
  return tabs.filter((tab) => {
    const perms = SETTINGS_TAB_PERMISSIONS[tab];
    return !perms || canAny(perms);
  });
}
