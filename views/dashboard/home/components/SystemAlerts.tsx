import React from 'react';
import { Link } from 'react-router-dom';
import type { ApiDriver, ApiDriverStats } from '../../../../services/drivers';
import type { Order } from '../../../../services/orders';
import type { SecuritySummary } from '../../../../services/securityAlerts';
import { formatRelativeTime } from '../../../../utils/relativeTime';
import { isDriverOnline } from '../../../../services/driverStatus';

interface Alert {
  id: string;
  type: 'warning' | 'info' | 'success' | 'critical';
  title: string;
  message: string;
  /** Optional deep-link — renders the row as a clickable Link. */
  link?: string;
}

const typeStyles: Record<Alert['type'], { icon: string; bg: string; border: string; iconBg: string }> = {
  critical: { icon: '!', bg: 'bg-rose-500/10',    border: 'border-l-rose-500',    iconBg: 'bg-rose-100 text-rose-600' },
  warning:  { icon: '!', bg: 'bg-amber-400/15',   border: 'border-l-amber-500',   iconBg: 'bg-amber-100 text-amber-600' },
  info:     { icon: 'i', bg: 'bg-blue-500/10',    border: 'border-l-blue-500',    iconBg: 'bg-blue-100 text-blue-600' },
  success:  { icon: '✓', bg: 'bg-emerald-500/10', border: 'border-l-emerald-500', iconBg: 'bg-emerald-100 text-emerald-600' },
};

const typeLabel: Record<Alert['type'], { text: string; badge: string }> = {
  critical: { text: 'Critical', badge: 'bg-rose-100 text-rose-700' },
  warning:  { text: 'Warning', badge: 'bg-amber-100 text-amber-700' },
  info:     { text: 'Insight', badge: 'bg-blue-100 text-blue-700' },
  success:  { text: 'Resolved', badge: 'bg-emerald-100 text-emerald-700' },
};

/** Where every security alert sends the operator to act — the profile
 *  Security tab houses 2FA, sessions/devices, the activity log, and the
 *  password change form. */
const SECURITY_LINK = '/dashboard/profile';

interface Props {
  /** Operational data — feeds the right-hand "Operational insights" panel. */
  orders: Order[];
  drivers: ApiDriver[];
  driverStats: ApiDriverStats | null;
  /** Account-security snapshot — feeds the left-hand "System alerts" panel.
   *  Null while loading / before the first fetch resolves. */
  security: SecuritySummary | null;
  /** True when the security snapshot failed to load, so the panel can say so
   *  instead of falsely reading as "No active alerts". */
  securityError?: boolean;
}

/**
 * The left "System alerts" panel surfaces genuine account-SECURITY events
 * (sign-ins from new devices, 2FA gaps, failed sign-in bursts, recent
 * password changes) — not operational signals, which live in the dashboard
 * cards, the notification bell, and the "Operational insights" panel on the
 * right. Each branch only fires when the underlying signal is real, so the
 * panel stays quiet ("No active alerts") when the account is healthy.
 */
function buildSecurityAlerts(security: SecuritySummary | null, securityError?: boolean): Alert[] {
  const alerts: Alert[] = [];

  if (securityError) {
    alerts.push({
      id: 'security-unavailable',
      type: 'warning',
      title: "Couldn't load security status",
      message: 'We could not check your account security just now. Refresh to try again.',
    });
    return alerts;
  }

  // No data yet (still loading) — keep the panel quiet rather than guessing.
  if (!security) return alerts;

  const login = security.latest_login;

  // Failed sign-in burst — the most urgent signal: someone may be trying to
  // get in. Critical past a clear brute-force threshold, warning otherwise.
  const failed = security.failed_login_attempts_since_last_login;
  if (failed >= 3) {
    alerts.push({
      id: 'failed-logins',
      type: failed >= 10 ? 'critical' : 'warning',
      title: `${failed} failed sign-in attempts on your account`,
      message: 'These happened before your most recent sign-in. If this was not you, change your password now.',
      link: SECURITY_LINK,
    });
  }

  // New device sign-in — review-worthy. Falls back to a low-key "recent
  // sign-in" info row for a known device so the latest sign-in is always
  // visible to review.
  if (login) {
    const device = login.user_agent_short || 'an unrecognized device';
    const when = login.created_at ? formatRelativeTime(login.created_at) : 'recently';
    const ipPart = login.ip_address ? ` · ${login.ip_address}` : '';
    if (login.is_new_device) {
      alerts.push({
        id: 'new-device-login',
        type: 'warning',
        title: 'New device signed in to your account',
        message: `${device}${ipPart} · ${when}. If this was not you, review your sessions and change your password.`,
        link: SECURITY_LINK,
      });
    } else {
      alerts.push({
        id: 'recent-login',
        type: 'info',
        title: 'Recent sign-in',
        message: `${device}${ipPart} · ${when}.`,
        link: SECURITY_LINK,
      });
    }
  }

  // Two-factor authentication gaps. 2FA-off is the single most important
  // account-security nudge; once it's on, warn when recovery codes run low.
  if (!security.two_factor_enabled) {
    alerts.push({
      id: '2fa-off',
      type: 'warning',
      title: 'Two-factor authentication is off',
      message: 'Add an authenticator app so a verification code is required at sign-in.',
      link: SECURITY_LINK,
    });
  } else if (security.recovery_codes_remaining <= 3) {
    const n = security.recovery_codes_remaining;
    alerts.push({
      id: 'recovery-codes-low',
      type: 'warning',
      title: 'Recovery codes running low',
      message: `${n} 2FA recovery ${n === 1 ? 'code' : 'codes'} left. Regenerate a fresh set so you are not locked out.`,
      link: SECURITY_LINK,
    });
  }

  // Recent password change — so the owner notices a change they did not make.
  if (security.password_changed_at) {
    const changed = new Date(security.password_changed_at);
    const daysAgo = Number.isNaN(changed.getTime())
      ? null
      : Math.floor((Date.now() - changed.getTime()) / (24 * 60 * 60 * 1000));
    if (daysAgo !== null && daysAgo <= 7) {
      alerts.push({
        id: 'password-changed',
        type: 'info',
        title: 'Password recently changed',
        message: `Your password was changed ${formatRelativeTime(security.password_changed_at)}. If this was not you, secure your account now.`,
        link: SECURITY_LINK,
      });
    }
  }

  return alerts;
}

/**
 * The right "Operational insights" panel — ambient fleet/queue context.
 * Kept operational on purpose (this is where the ops signals live now that
 * the left panel is security-only).
 */
function buildOperationalInsights(orders: Order[], drivers: ApiDriver[], driverStats: ApiDriverStats | null): Alert[] {
  const insights: Alert[] = [];

  const pendingOrders = orders.filter(o => o.status === 'pending').length;
  // Count every in-flight status as active — including 'picked_up', which was
  // previously omitted, so "Order queue is clear" can't show while drivers are
  // mid-delivery.
  const activeDeliveries = orders.filter(o => ['assigned', 'picked_up', 'in_transit'].includes(o.status)).length;
  const onlineCount = driverStats?.online ?? drivers.filter(d => isDriverOnline(d.status)).length;
  const totalDrivers = driverStats?.total ?? drivers.length;
  const onTimeRate = driverStats?.avg_on_time ?? null;

  if (onlineCount === 0 && totalDrivers > 0) {
    insights.push({
      id: 'no-drivers-online',
      type: 'info',
      title: 'No drivers are online',
      message: `You have ${totalDrivers} ${totalDrivers === 1 ? 'driver' : 'drivers'} registered but none online right now.`,
    });
  } else if (onlineCount > 0) {
    insights.push({
      id: 'fleet-online',
      type: 'success',
      title: `${onlineCount} ${onlineCount === 1 ? 'driver is' : 'drivers are'} online`,
      message: `In progress: ${activeDeliveries}${onTimeRate !== null ? ` · On-time rate: ${onTimeRate.toFixed(1)}%` : ''}.`,
    });
  }

  if (pendingOrders === 0 && activeDeliveries === 0 && orders.length > 0) {
    insights.push({
      id: 'queue-clear',
      type: 'success',
      title: 'Order queue is clear',
      message: 'No pending or on-the-way orders right now.',
    });
  }

  return insights;
}

const AlertItem: React.FC<{ alert: Alert }> = ({ alert }) => {
  const style = typeStyles[alert.type];
  const label = typeLabel[alert.type];
  const body = (
    <>
      <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${style.iconBg}`}>
        <span className="text-xs font-bold">{style.icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-[13px] font-semibold text-gray-900">{alert.title}</p>
          <span className={`text-[10px] font-normal px-1.5 py-0.5 rounded ${label.badge}`}>
            {label.text}
          </span>
        </div>
        <p className="text-[12px] text-gray-500 font-normal mt-1 leading-relaxed">{alert.message}</p>
      </div>
    </>
  );
  const className = `px-5 py-3.5 flex items-start gap-3 border-l-[3px] ${style.border} ${style.bg} hover:brightness-[0.98] transition-all`;

  if (alert.link) {
    return <Link to={alert.link} className={`${className} block`}>{body}</Link>;
  }
  return <div className={className}>{body}</div>;
};

export const SystemAlerts: React.FC<Props> = ({ orders, drivers, driverStats, security, securityError }) => {
  const system = buildSecurityAlerts(security, securityError);
  const insights = buildOperationalInsights(orders, drivers, driverStats);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* System alerts (account security) */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-[#2548AB]/[0.03]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-rose-50 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h2 className="text-[14px] font-bold text-gray-900">System alerts</h2>
              <p className="text-[11px] text-gray-400 font-normal mt-0.5">{system.length} {system.length === 1 ? 'item needs' : 'items need'} attention</p>
            </div>
          </div>
        </div>
        <div className="divide-y divide-gray-200">
          {system.map(alert => <AlertItem key={alert.id} alert={alert} />)}
          {system.length === 0 && (
            <div className="px-5 py-8 text-center">
              <p className="text-[12px] text-gray-400 font-normal">No active alerts</p>
            </div>
          )}
        </div>
      </div>

      {/* Operational insights */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-[#2548AB]/[0.03]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h2 className="text-[14px] font-bold text-gray-900">Operational insights</h2>
              <p className="text-[11px] text-gray-400 font-normal mt-0.5">Trends & updates</p>
            </div>
          </div>
          <Link
            to="/dashboard/analytics"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2548AB]/20 text-[#2548AB] text-xs font-medium hover:bg-[#2548AB]/5 transition-colors"
          >
            Open analytics
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>
        <div className="divide-y divide-gray-200">
          {insights.map(alert => <AlertItem key={alert.id} alert={alert} />)}
          {insights.length === 0 && (
            <div className="px-5 py-8 text-center">
              <p className="text-[12px] text-gray-400 font-normal">No insights right now</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SystemAlerts;
