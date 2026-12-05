import React from 'react';
import ProfileAvatar from '../../../../../components/common/ProfileAvatar';
import {
  getTypeColor,
  getTypeIcon,
  getTypeLabel,
  getCustomerStatusColor,
  formatDate,
  formatRelativeDate,
} from '../../components/CustomerColumns';
import { formatMoney } from '../../../../../utils/money';
import { useMerchantBrand } from '../../../../../services/merchantBrand';
import type { HeroCardProps } from '../types';

const HeroCard: React.FC<HeroCardProps> = ({ customer, displayName, avatarUrl, avgRating }) => {
  const statusColor = getCustomerStatusColor(customer.status);
  const { currency } = useMerchantBrand();

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mb-4">
      <div className="p-6 flex items-start gap-5">
        <ProfileAvatar name={displayName} avatar={avatarUrl} size="lg" className="rounded-2xl shadow-sm shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 mb-1">
            <h1 className="text-[22px] font-bold text-gray-900">{displayName}</h1>
            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${getTypeColor(customer.type)}`}>
              {getTypeIcon(customer.type)}
              {getTypeLabel(customer.type)}
            </span>
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${statusColor.bg} ${statusColor.text} ${statusColor.border}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${statusColor.dot}`} />
              {statusColor.label}
            </span>
            {/* No overall Verified/Pending pill here — the Profile tab's Contact
                section shows verification per channel (Email / Phone), which is
                more precise and avoids the duplicate the header used to show. */}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-gray-500">
            {customer.email && (
              <a href={`mailto:${customer.email}`} className="inline-flex items-center gap-1.5 hover:text-[#2548AB] transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                {customer.email}
              </a>
            )}
            {customer.phone && (
              <a href={`tel:${customer.phone}`} className="inline-flex items-center gap-1.5 hover:text-[#2548AB] transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                {customer.phone}
              </a>
            )}
            <span className="inline-flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
              Member since {formatDate(new Date(customer.created_at))}
            </span>
          </div>
        </div>
      </div>

      {/* Stat strip */}
      <div className="border-t border-gray-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-x divide-gray-100">
        {([
          { label: 'Total orders', value: String(customer.total_orders), icon: <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg> },
          { label: 'Total spent', value: formatMoney(customer.total_spent, currency), icon: <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> },
          // Reputation rating (the average of what drivers + the store have
          // rated this customer). Distinct from the Feedback tab's average,
          // which is the customer's own reviews of their deliveries.
          { label: 'Rating', value: customer.rating > 0 && customer.rating_count > 0 ? customer.rating.toFixed(1) : '-', sub: customer.rating_count > 0 ? `${customer.rating_count} rating${customer.rating_count === 1 ? '' : 's'}` : 'No ratings yet', icon: <svg className="w-4 h-4 text-amber-500" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg> },
          { label: 'Last order', value: customer.last_order_date ? formatRelativeDate(new Date(customer.last_order_date)) : 'Never', icon: <svg className="w-4 h-4 text-violet-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> },
          { label: 'Addresses', value: String(customer.addresses?.length ?? 0), icon: <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg> },
        ] as Array<{ label: string; value: string; icon: React.ReactNode; sub?: string }>).map((s) => (
          <div key={s.label} className="px-5 py-4">
            <div className="flex items-center gap-2 mb-1">
              {s.icon}
              <p className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">{s.label}</p>
            </div>
            <p className="text-[18px] font-bold text-gray-900">{s.value}</p>
            {s.sub && <p className="text-[10px] text-gray-400 mt-0.5">{s.sub}</p>}
          </div>
        ))}
      </div>
    </div>
  );
};

export default HeroCard;
