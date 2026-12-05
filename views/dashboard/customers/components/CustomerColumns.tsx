import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { InlineEditPill } from '../../../../components/common/InlineEditPill';
import type { ColDef } from '../../../../components/common/DataTable';
import type { Customer } from '../../../../data/mockDashboardData';
import type { CustomerType } from '../../../../services/customers';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import CustomerRating from '../../../../components/common/CustomerRating';
import StackedDateCell from './StackedDateCell';
import { formatMoney } from '../../../../utils/money';
import { formatInMerchantTz, formatMerchantDate } from '../../../../utils/date';
import { useMerchantBrand } from '../../../../services/merchantBrand';

/* ------------------------------------------------------------------ */
/*  Star Rating                                                        */
/* ------------------------------------------------------------------ */

export const StarIcon: React.FC<{ filled: number; className?: string }> = ({ filled, className = 'w-3 h-3' }) => (
  <svg className={className} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id={`star-fill-${filled}`}>
        <stop offset={`${filled * 100}%`} stopColor="currentColor" />
        <stop offset={`${filled * 100}%`} stopColor="#D1D5DB" />
      </linearGradient>
    </defs>
    <path
      d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"
      fill={`url(#star-fill-${filled})`}
    />
  </svg>
);

export const StarRating: React.FC<{ rating: number; size?: string }> = ({ rating, size = 'w-3 h-3' }) => (
  <div className="flex items-center gap-0.5">
    {Array.from({ length: 5 }, (_, i) => {
      const fill = Math.min(1, Math.max(0, rating - i));
      return (
        <span key={i} className={fill > 0 ? 'text-amber-400' : 'text-gray-300'}>
          <StarIcon filled={fill} className={size} />
        </span>
      );
    })}
  </div>
);

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

export const getCustomerStatusColor = (status: string) => {
  switch (status) {
    case 'active': return { text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-500', label: 'Active' };
    case 'inactive': return { text: 'text-gray-500', bg: 'bg-gray-50', border: 'border-gray-200', dot: 'bg-gray-400', label: 'Inactive' };
    case 'blocked': return { text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', dot: 'bg-red-500', label: 'Blocked' };
    default: return { text: 'text-gray-500', bg: 'bg-gray-50', border: 'border-gray-200', dot: 'bg-gray-400', label: status };
  }
};

export const getTypeColor = (type: string) => {
  switch (type) {
    case 'vip': return 'text-purple-700 bg-purple-50 border-purple-200';
    case 'regular': return 'text-blue-700 bg-blue-50 border-blue-200';
    case 'new': return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    default: return 'text-gray-700 bg-gray-50 border-gray-200';
  }
};

export const getTypeTooltip = (type: string) => {
  switch (type) {
    case 'vip': return 'VIP - high-value customer, prioritize service & dispatch';
    case 'regular': return 'Regular - established customer with steady order history';
    case 'new': return 'New - recently joined, fewer than a few orders so far';
    default: return 'Customer type';
  }
};

export const getCustomerStatusTooltip = (status: string) => {
  switch (status) {
    case 'active': return 'Active - can place orders and receive deliveries';
    case 'inactive': return 'Inactive - account exists but is not currently transacting';
    case 'blocked': return 'Blocked - orders disabled by the merchant';
    default: return 'Customer status';
  }
};

export const getTypeIcon = (type: string) => {
  switch (type) {
    case 'vip':
      return <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>;
    case 'new':
      return <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>;
    default:
      return <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>;
  }
};

/**
 * Single source for a customer type's display label + status-dot color.
 * The table type badge, card grid, bulk "Change type" menu and the
 * CustomersView type filters all read from here so the wording and dot
 * color never drift between surfaces. "VIP" stays uppercase (acronym);
 * "New"/"Regular" get a single capital (sentence case).
 */
export const CUSTOMER_TYPE_META: Record<CustomerType, { label: string; dotColor: string }> = {
  new: { label: 'New', dotColor: 'bg-emerald-500' },
  regular: { label: 'Regular', dotColor: 'bg-blue-500' },
  vip: { label: 'VIP', dotColor: 'bg-purple-500' },
};

/**
 * Sentence-case display label for a customer type, resolved from
 * {@link CUSTOMER_TYPE_META}. Shared by the table, card grid and hero card so
 * the badge text never drifts between surfaces. Unknown values fall back to a
 * single capital.
 */
export const getTypeLabel = (type: string): string =>
  CUSTOMER_TYPE_META[type as CustomerType]?.label ?? (type.charAt(0).toUpperCase() + type.slice(1));

export const getActivityIcon = (type: string) => {
  switch (type) {
    case 'order': return { cls: 'bg-blue-100 text-blue-600', icon: <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg> };
    case 'email': return { cls: 'bg-violet-100 text-violet-600', icon: <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg> };
    case 'sms': return { cls: 'bg-emerald-100 text-emerald-600', icon: <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg> };
    case 'note': return { cls: 'bg-amber-100 text-amber-600', icon: <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg> };
    case 'status_change': return { cls: 'bg-gray-100 text-gray-600', icon: <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg> };
    default: return { cls: 'bg-gray-100 text-gray-500', icon: null };
  }
};

export const formatDate = (date: Date) => formatMerchantDate(date);

export const formatRelativeDate = (date: Date | null) => {
  if (!date) return 'Never';
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
};

export const formatShortDate = (date: Date) =>
  formatInMerchantTz(date, { month: 'short', day: 'numeric' });

export const copyTrackingLink = (customerId: string) => {
  const link = `https://track.routeit.com/customer/${customerId}`;
  navigator.clipboard?.writeText(link);
};

export const avatarColors: Record<string, string> = {
  A: 'from-rose-400 to-rose-600', B: 'from-orange-400 to-orange-600', C: 'from-amber-400 to-amber-600',
  D: 'from-emerald-400 to-emerald-600', E: 'from-teal-400 to-teal-600', F: 'from-cyan-400 to-cyan-600',
  G: 'from-blue-400 to-blue-600', H: 'from-indigo-400 to-indigo-600', I: 'from-violet-400 to-violet-600',
  J: 'from-purple-400 to-purple-600', K: 'from-fuchsia-400 to-fuchsia-600', L: 'from-pink-400 to-pink-600',
  M: 'from-sky-400 to-sky-600', N: 'from-lime-500 to-lime-700', O: 'from-rose-500 to-rose-700',
  P: 'from-teal-500 to-teal-700', Q: 'from-blue-500 to-blue-700', R: 'from-indigo-500 to-indigo-700',
  S: 'from-violet-500 to-violet-700', T: 'from-emerald-500 to-emerald-700',
};

export const getAvatarGradient = (name: string) => {
  const letter = name.charAt(0).toUpperCase();
  return avatarColors[letter] || 'from-gray-400 to-gray-600';
};

// InlineEditPill (the Type / Status inline dropdown) now lives in
// components/common/InlineEditPill.tsx — shared with the Orders list Status
// cell. Imported at the top of this file.

/* ------------------------------------------------------------------ */
/*  Column definitions                                                  */
/* ------------------------------------------------------------------ */

/** Optimistic single-row patch handler, threaded from useCustomerActions so
 *  the Type/Status cells can update a customer inline. When omitted (e.g. a
 *  read-only surface) the cells fall back to static pills. */
type InlineUpdateFn = (id: string, patch: { type?: CustomerType; status?: Customer['status']; verified?: boolean }) => Promise<boolean>;

export const useCustomerColumns = (onInlineUpdate?: InlineUpdateFn) => {
  const { currency } = useMerchantBrand();
  return useMemo<ColDef<Customer>[]>(() => [
    {
      field: 'name',
      headerName: 'Customer',
      flex: 2,
      minWidth: 260,
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        return (
          <div className="flex max-w-full items-center gap-2.5">
            <ProfileAvatar name={row.name} avatar={row.avatar} size="sm" />
            <div className="min-w-0">
              <Link
                to={`/dashboard/customers/${row.id}`}
                onClick={(e) => e.stopPropagation()}
                className="text-sm font-semibold text-gray-900 whitespace-nowrap hover:text-[#2548AB] hover:underline transition-colors"
              >
                {row.name}
              </Link>
              <p className="text-xs text-gray-400 whitespace-nowrap">{row.email}</p>
            </div>
          </div>
        );
      },
    },
    {
      field: 'type',
      headerName: 'Type',
      flex: 1, minWidth: 116,
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        const pillClass = `inline-flex max-w-full items-center gap-1 whitespace-nowrap text-xs font-semibold px-2 py-0.5 rounded-full border ${getTypeColor(row.type)}`;
        const content = <>{getTypeIcon(row.type)}{getTypeLabel(row.type)}</>;
        if (!onInlineUpdate) {
          return <span className={pillClass} title={getTypeTooltip(row.type)}>{content}</span>;
        }
        return (
          <InlineEditPill
            title="Change customer type"
            triggerClass={pillClass}
            triggerContent={content}
            currentValue={row.type}
            options={(['new', 'regular', 'vip'] as CustomerType[]).map(t => ({ value: t, label: getTypeLabel(t), icon: getTypeIcon(t) }))}
            onSelect={(v) => { void onInlineUpdate(row.id, { type: v as CustomerType }); }}
          />
        );
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      flex: 1, minWidth: 90,
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        const s = getCustomerStatusColor(row.status);
        const pillClass = `inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full border ${s.bg} ${s.text} ${s.border}`;
        const content = <><span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />{s.label}</>;
        if (!onInlineUpdate) {
          return <span className={pillClass} title={getCustomerStatusTooltip(row.status)}>{content}</span>;
        }
        return (
          <InlineEditPill
            title="Change customer status"
            triggerClass={pillClass}
            triggerContent={content}
            currentValue={row.status}
            options={(['active', 'inactive', 'blocked'] as Customer['status'][]).map(st => { const c = getCustomerStatusColor(st); return { value: st, label: c.label, dot: c.dot }; })}
            onSelect={(v) => { void onInlineUpdate(row.id, { status: v as Customer['status'] }); }}
          />
        );
      },
    },
    {
      field: 'rating',
      headerName: 'Rating',
      flex: 0.9, minWidth: 100,
      cellStyle: { textAlign: 'center' },
      headerClass: 'ag-center-header',
      // Unrated sorts as 0, not as the stored 5.00 default — otherwise
      // "sort by rating" puts customers nobody has rated above ones who
      // earned a four.
      valueGetter: (p: any) => {
        const row = p.data as Customer;
        return row?.ratingCount ? (row.rating ?? 0) : 0;
      },
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        // `customers.rating` defaults to 5.00 in the database, so an unrated
        // customer would otherwise read as a perfect score they never earned —
        // and the detail page, which gates on ratingCount, showed "-" for the
        // same person. Both surfaces now say the same thing: no rating until
        // one has actually been left.
        if (!row.ratingCount) {
          return <span className="text-xs text-gray-300" title="No ratings yet">—</span>;
        }
        return (
          <div className="flex flex-col items-center gap-0.5">
            <CustomerRating rating={row.rating} />
            <span className="text-[10px] text-gray-400">{row.ratingCount} rating{row.ratingCount === 1 ? '' : 's'}</span>
          </div>
        );
      },
      comparator: (a: number, b: number) => a - b,
    },
    {
      field: 'totalOrders',
      headerName: 'Orders',
      flex: 0.8, minWidth: 80,
      cellStyle: { textAlign: 'center' },
      headerClass: 'ag-center-header',
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        return (
          <div className="text-center">
            <span className="text-xs font-bold text-gray-900">{row.totalOrders}</span>
            {row.activeOrders > 0 && (
              <span className="ml-1 text-[11px] font-medium text-blue-600">({row.activeOrders} active)</span>
            )}
          </div>
        );
      },
    },
    {
      field: 'totalSpent',
      headerName: 'Spent',
      flex: 1, minWidth: 100,
      cellStyle: { textAlign: 'right' },
      headerClass: 'ag-right-header',
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        return <span className="text-xs font-semibold text-gray-900">{formatMoney(row.totalSpent, currency)}</span>;
      },
    },
    {
      field: 'lastOrderDate',
      headerName: 'Last order',
      flex: 1, minWidth: 100,
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        return <StackedDateCell date={row.lastOrderDate} label={formatRelativeDate(row.lastOrderDate)} emptyLabel="Never" />;
      },
      comparator: (valueA: Date | null, valueB: Date | null) =>
        (valueA ? valueA.getTime() : 0) - (valueB ? valueB.getTime() : 0),
    },
    {
      field: 'joinedDate',
      headerName: 'Joined',
      flex: 1, minWidth: 96,
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        return <StackedDateCell date={row.joinedDate} />;
      },
      comparator: (valueA: Date, valueB: Date) => valueA.getTime() - valueB.getTime(),
    },
    {
      headerName: 'Channels',
      flex: 0.9, minWidth: 110,
      sortable: false,
      cellStyle: { textAlign: 'center' },
      headerClass: 'ag-center-header',
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        return (
          <div className="flex items-center justify-center gap-1">
            <span className={`p-0.5 rounded ${row.preferences.notifications.email ? 'text-blue-500' : 'text-gray-300'}`} title="Email">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
            </span>
            <span className={`p-0.5 rounded ${row.preferences.notifications.sms ? 'text-emerald-500' : 'text-gray-300'}`} title="SMS">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
            </span>
            <span className={`p-0.5 rounded ${row.preferences.notifications.push ? 'text-violet-500' : 'text-gray-300'}`} title="Push">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
            </span>
          </div>
        );
      },
    },
    {
      field: 'registeredBy',
      headerName: 'Registered by',
      flex: 0.9,
      minWidth: 120,
      cellStyle: { textAlign: 'center' },
      headerClass: 'ag-center-header',
      sortable: true,
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        const isMerchant = row.registeredBy === 'merchant';
        return (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
              isMerchant
                ? 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:text-indigo-100 dark:bg-indigo-500/25 dark:border-indigo-400/40'
                : 'text-sky-700 bg-sky-50 border-sky-200 dark:text-sky-100 dark:bg-sky-500/25 dark:border-sky-400/40'
            }`}
            title={isMerchant ? 'Added by merchant' : 'Self-registered by customer'}
          >
            {isMerchant ? (
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 7v14m18-14v14M5 21V7l7-4 9 4v14M9 9h1m-1 4h1m-1 4h1m4-8h1m-1 4h1m-1 4h1" /></svg>
            ) : (
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
            )}
            {isMerchant ? 'Merchant' : 'Self'}
          </span>
        );
      },
    },
    {
      field: 'isVerified',
      headerName: 'Verified',
      flex: 0.9,
      minWidth: 110,
      cellStyle: { textAlign: 'center' },
      headerClass: 'ag-center-header',
      sortable: true,
      valueGetter: (p: any) => (p.data as Customer)?.isVerified ? 1 : 0,
      cellRenderer: (p: any) => {
        const row = p.data as Customer;
        if (!row) return null;
        // A customer with no email AND no phone has nothing to verify — no
        // dropdown, just a dash.
        if (!row.email && !row.phone) {
          return <span className="text-[11px] text-gray-300">--</span>;
        }
        const tooltip = row.isVerified
          ? [row.emailVerified ? 'Email verified' : null, row.phoneVerified ? 'Phone verified' : null].filter(Boolean).join(' • ')
          : 'Contact not verified';
        const pillClass = `inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
          row.isVerified ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : 'text-amber-700 bg-amber-50 border-amber-200'
        }`;
        const content = row.isVerified ? (
          <><svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>Verified</>
        ) : (
          <><svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>Pending</>
        );
        if (!onInlineUpdate) {
          return <span className={pillClass} title={tooltip}>{content}</span>;
        }
        // Merchant override: a verified email/phone shows Verified automatically,
        // but the merchant can force either state — picking Verified stamps the
        // contact verification, Pending clears it (see handleInlineUpdate →
        // updateCustomer `verified`).
        return (
          <InlineEditPill
            title="Override verification"
            triggerClass={pillClass}
            triggerContent={content}
            currentValue={row.isVerified ? 'verified' : 'pending'}
            options={[
              { value: 'verified', label: 'Verified', dot: 'bg-emerald-500' },
              { value: 'pending', label: 'Pending', dot: 'bg-amber-500' },
            ]}
            onSelect={(v) => { void onInlineUpdate(row.id, { verified: v === 'verified' }); }}
          />
        );
      },
    },
  ], [currency, onInlineUpdate]);
};
