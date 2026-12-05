import { resolveDriverAvatarUrl, coerceDocumentStatuses, type ApiDriver } from '../../../services/drivers';
import type { Driver } from '../../../data/mockDashboardData';
import { formatMoney, currencySymbol } from '../../../utils/money';
import { getCachedMerchantBrand } from '../../../services/merchantBrand';

/** Convert API driver → local Driver shape used by existing chart/table code. */
export function apiDriverToLocal(d: ApiDriver): Driver {
  return {
    id: String(d.id),
    name: d.name,
    email: d.email || '',
    phone: d.phone || '',
    avatar: resolveDriverAvatarUrl(d.avatar_url) || undefined,
    status: d.status,
    vehicle: {
      type: d.vehicle?.type || 'car',
      model: d.vehicle?.model || '',
      plate: d.vehicle?.plate || '',
    },
    rating: Number(d.rating) || 0,
    completedDeliveries: d.completed_deliveries ?? 0,
    acceptanceRate: d.acceptance_rate ?? 0,
    onTimeRate: d.on_time_rate ?? 0,
    earnings: {
      today: Number(d.earnings?.today) || 0,
      week: Number(d.earnings?.week) || 0,
      month: Number(d.earnings?.month) || 0,
    },
    joinedDate: d.joined_date ? new Date(d.joined_date) : new Date(),
    documents: coerceDocumentStatuses(d.documents),
    zones: Array.isArray(d.zones) ? d.zones : [],
    avgWorkingHours: d.avg_working_hours ?? 0,
    activeOrders: d.active_orders ?? 0,
    unresolvedTickets: d.unresolved_tickets ?? 0,
    lastActiveDate: d.last_active_date ? new Date(d.last_active_date) : new Date(),
  };
}

/** Compact number formatter — "1.2K" instead of "1,200" for tight label spaces. */
export const compactNum = (v: number): string => {
  if (v == null || isNaN(v)) return '';
  const abs = Math.abs(v);
  if (abs >= 1000000) return (v / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (abs >= 1000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(Math.round(v));
};

export const compactCurrency = (v: number): string => {
  if (v == null || isNaN(v)) return '';
  const sym = currencySymbol(getCachedMerchantBrand().currency);
  const abs = Math.abs(v);
  if (abs >= 1000) return sym + (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return sym + Math.round(v);
};

export const toDateStr = (d: Date) => d.toISOString().split('T')[0];
export const todayStr = toDateStr(new Date());

// Default to a 30-day window so the page lands on populated charts rather than
// a sparse (often empty) 7-day view. 30 days ending today maps to the backend
// `30d` preset in resolveAnalyticsRange().
export const defaultDateFrom = () => {
  const d = new Date(); d.setDate(d.getDate() - 29); return toDateStr(d);
};

/** Currency-aware money formatter for every analytics surface. Reads the
 *  merchant's configured currency from the cached brand (warmed by
 *  useMerchantBrand() in AnalyticsView, which re-renders the tree when it loads),
 *  so charts, tables and cards render in the tenant currency instead of a pinned
 *  USD. Memoised hooks (useKpis, useAnalyticsExport) thread `currency` explicitly
 *  and use formatMoney directly, since their useMemo deps won't otherwise refresh. */
export const formatCurrency = (n: number): string =>
  formatMoney(n, getCachedMerchantBrand().currency);

/** done 2026-05-18 — period-over-period deltas sourced from
 *  /platform/merchant/analytics/overview `delta` block. Render with sign + colour. */
export const formatDelta = (pct: number | null | undefined): { text: string; positive: boolean } => {
  if (pct == null || !isFinite(pct)) return { text: '-', positive: true };
  const rounded = Math.round(pct);
  if (rounded === 0) return { text: '0%', positive: true };
  const sign = rounded > 0 ? '↑' : '↓';
  return { text: `${sign}${Math.abs(rounded)}%`, positive: rounded > 0 };
};

/** Format a minutes value as "Xh Ym" (or "Ym" if under an hour); null → "—". */
export const formatMinutes = (m: number | null | undefined): string => {
  if (m == null || !isFinite(m)) return '-';
  if (m < 60) return `${Math.round(m)} min`;
  const hours = Math.floor(m / 60);
  const mins = Math.round(m % 60);
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
};

export const yAxisTicks = (max: number, count = 5) => {
  const step = Math.ceil(max / count / 10) * 10;
  return Array.from({ length: count + 1 }, (_, i) => i * step).filter(v => v <= max + step);
};
