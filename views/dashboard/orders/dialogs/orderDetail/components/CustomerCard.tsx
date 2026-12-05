import React from 'react';
import ProfileAvatar from '../../../../../../components/common/ProfileAvatar';
import type { DummyOrder } from '../../../types';
import { CustomerIntelligence } from '../../../components/SourceBadge';

interface CustomerCardProps {
  order: DummyOrder;
  goToCustomer: (customerId: string | number | undefined) => void;
}

export const CustomerCard: React.FC<CustomerCardProps> = ({ order, goToCustomer }) => {
  // Only walk-through to the customer profile when the order carries a linked
  // customer id. Walk-in / unsaved orders have no profile to open, so the card
  // renders as a plain, non-interactive block (no pointer/hover affordance).
  const clickable = order.customer.id != null;
  return (
    <div
      onClick={clickable ? () => goToCustomer(order.customer.id) : undefined}
      className={`bg-gray-50 rounded-xl p-3 transition-colors ${clickable ? 'cursor-pointer hover:bg-gray-100 group' : ''}`}
    >
      <p className="text-[10px] font-semibold text-gray-400 tracking-wider mb-2">Customer</p>
      <div className="flex items-center gap-2">
        <ProfileAvatar name={order.customer.name} avatar={order.customer.avatar} size="sm" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-gray-900 truncate">{order.customer.name}</p>
          <p className="text-[10px] text-gray-500 truncate">{order.customer.email}</p>
          <p className="text-[10px] text-gray-500">{order.customer.phone}</p>
        </div>
      </div>
      <div className="mt-2 flex items-start gap-1.5">
        <svg className="w-3 h-3 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /></svg>
        <p className="text-[10px] text-gray-500">{order.customer.address}</p>
      </div>
      <CustomerIntelligence order={order} />
    </div>
  );
};
