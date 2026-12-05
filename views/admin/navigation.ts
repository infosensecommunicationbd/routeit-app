/**
 * The platform console's navigation, as data.
 *
 * Every entry used to be a hand-written `<Link>` in AdminLayout carrying its
 * own copy of the same className expression. That was tolerable at ten entries
 * and is not at thirty — which is roughly where the console lands once billing,
 * feature flags, releases, and the operations queues arrive. Describing the nav
 * once means a new page is one row here, and the permission filtering, the
 * active-state rule, and the badge wiring stay in one place.
 *
 * `permissions` is OR'd: an entry shows when the admin holds any of them. It
 * mirrors the `platform.can` middleware on the matching API routes, so what an
 * admin can see and what they can call stay in step. An entry with no
 * permissions is visible to every admin.
 */

export interface AdminNavItem {
  label: string;
  /** Absolute path. Also the key — keep unique. */
  to: string;
  /** Any one of these permissions reveals the entry. Empty means always. */
  permissions?: string[];
  /** Which badge count to render, when the layout has one for this entry. */
  badge?: 'openTickets' | 'pendingPlanRequests';
  /**
   * Match child routes too (e.g. `/admin/merchants/acme` keeps "Merchants"
   * lit). Off by default so `/admin` does not stay active everywhere.
   */
  matchNested?: boolean;
  /**
   * Integration visibility switch that must be on for this page to exist in
   * the menu and to open. Off means the page is hidden, not removed.
   */
  switchKey?: string;
}

export interface AdminNavGroup {
  /** Section heading in the sidebar. Null renders the group without one. */
  title: string | null;
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    title: null,
    items: [
      { label: 'Dashboard', to: '/admin', permissions: ['platform.dashboard.view'] },
      { label: 'Analytics', to: '/admin/analytics', permissions: ['platform.analytics.view'] },
      { label: 'System health', to: '/admin/health', permissions: ['platform.health.view'] },
      { label: 'Audit log', to: '/admin/audit', permissions: ['platform.audit.view'] },
    ],
  },
  {
    title: 'Merchants',
    items: [
      {
        label: 'Merchants list',
        to: '/admin/merchants',
        permissions: ['platform.merchants.view'],
        matchNested: true,
      },
      { label: 'Approval queue', to: '/admin/approvals', permissions: ['platform.merchants.view'] },
      { label: 'White-label', to: '/admin/whitelabel', permissions: ['platform.whitelabel.manage'] },
    ],
  },
  {
    title: 'Revenue',
    items: [
      { label: 'Plans', to: '/admin/plans', permissions: ['platform.billing.view'] },
      { label: 'Subscriptions', to: '/admin/subscriptions', permissions: ['platform.billing.view'] },
      {
        label: 'Plan requests',
        to: '/admin/plan-requests',
        permissions: ['platform.billing.view'],
        badge: 'pendingPlanRequests',
      },
      { label: 'Invoices', to: '/admin/invoices', permissions: ['platform.billing.view'] },
      { label: 'Coupons', to: '/admin/coupons', permissions: ['platform.billing.view'] },
      // Campaigns and the Stripe health panel share a page: both answer
      // "can merchants actually buy right now".
      { label: 'Campaigns', to: '/admin/campaigns', permissions: ['platform.billing.view'] },
      { label: 'Revenue', to: '/admin/revenue', permissions: ['platform.billing.view'] },
      // Its own permission, not billing.view: the keys page describes the
      // payment setup, and a finance or support role has no reason to see
      // it. Only super admin holds platform.billing.credentials, so the
      // link is hidden from everyone else rather than 403ing on click.
      { label: 'Stripe keys', to: '/admin/stripe-keys', permissions: ['platform.billing.credentials'] },
    ],
  },
  {
    title: 'Operations',
    items: [
      {
        label: 'Support tickets',
        to: '/admin/support-tickets',
        permissions: ['platform.support.view'],
        badge: 'openTickets',
        matchNested: true,
      },
      { label: 'Payout requests', to: '/admin/payouts', permissions: ['platform.payouts.view'] },
      { label: 'Escalations', to: '/admin/escalations', permissions: ['platform.merchants.view'] },
      { label: 'Data requests', to: '/admin/data-requests', permissions: ['platform.support.view'] },
      { label: 'Blocklist', to: '/admin/blocklist', permissions: ['platform.merchants.view'] },
    ],
  },
  {
    title: 'Platform',
    items: [
      { label: 'Settings', to: '/admin/settings', permissions: ['platform.settings.view'] },
      { label: 'Feature flags', to: '/admin/feature-flags', permissions: ['platform.flags.manage'] },
      { label: 'App releases', to: '/admin/releases', permissions: ['platform.releases.manage'] },
      { label: 'Notification templates', to: '/admin/notification-templates', permissions: ['platform.settings.view'], switchKey: 'admin_notification_templates' },
      { label: 'Map providers', to: '/admin/map-providers', permissions: ['platform.settings.view'] },
      { label: 'Integration visibility', to: '/admin/integration-visibility', permissions: ['platform.settings.view'] },
      { label: 'Delivery pricing', to: '/admin/delivery-pricing', permissions: ['platform.settings.view'] },
      { label: 'Phone verification', to: '/admin/verification', permissions: ['platform.settings.view'], switchKey: 'admin_verification' },
      { label: 'Admin team', to: '/admin/team', permissions: ['platform.team.view'] },
    ],
  },
  {
    title: 'Content',
    items: [
      { label: 'Help center', to: '/admin/help-center', permissions: ['platform.content.view'] },
      { label: 'Blog', to: '/admin/blog', permissions: ['platform.content.view'] },
      { label: 'Legal documents', to: '/admin/legal', permissions: ['platform.content.view'] },
      { label: 'Progress tracker', to: '/admin/progress', permissions: ['platform.settings.view'] },
    ],
  },
];

/**
 * The nav entry whose page `pathname` belongs to (exact, or a child route such
 * as `/admin/merchants/acme`). The route guard reads its `permissions`, so the
 * sidebar and the guard share one map. `/admin` itself only matches exactly.
 * Returns null for paths the nav does not list (they stay unguarded).
 */
export function findNavItemForPath(pathname: string): AdminNavItem | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  let best: AdminNavItem | null = null;
  for (const group of ADMIN_NAV) {
    for (const item of group.items) {
      const matches = clean === item.to || (item.to !== '/admin' && clean.startsWith(`${item.to}/`));
      if (matches && (!best || item.to.length > best.to.length)) best = item;
    }
  }
  return best;
}

/** True when `pathname` should light this entry up. */
export function isNavItemActive(item: AdminNavItem, pathname: string): boolean {
  if (pathname === item.to) return true;
  return Boolean(item.matchNested) && pathname.startsWith(`${item.to}/`);
}
