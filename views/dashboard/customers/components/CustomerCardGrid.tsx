import React from 'react';
import type { Customer } from '../../../../data/mockDashboardData';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import CustomerRating from '../../../../components/common/CustomerRating';
import { KebabMenu } from '../../../../components/common/KebabMenu';
import { formatMoney } from '../../../../utils/money';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import {
  getTypeColor,
  getTypeIcon,
  getTypeLabel,
  getCustomerStatusColor,
  formatRelativeDate,
} from './CustomerColumns';

interface CustomerCardGridProps {
  filteredCustomers: Customer[];
  selectedIds: Set<string>;
  toggleSelect: (id: string) => void;
  /** Called when the merchant clicks a card or its "View" affordance —
   *  parent navigates to /dashboard/customers/:id. */
  onView: (customer: Customer) => void;
  /** Called for the "New Order" button on each card. */
  onPlaceOrder: (customer: Customer) => void;
  /** Route to the customer edit form — table row's "Edit" action. */
  onEdit?: (customer: Customer) => void;
  /** Move the customer to trash — table row's "Delete" action. */
  onDelete?: (customer: Customer) => void;
}

export const CustomerCardGrid: React.FC<CustomerCardGridProps> = ({
  filteredCustomers,
  selectedIds,
  toggleSelect,
  onView,
  onPlaceOrder,
  onEdit,
  onDelete,
}) => {
  const { currency } = useMerchantBrand();
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredCustomers.map((customer) => {
          // The kebab now lives in the top-right (beside the checkbox) and opens
          // via a body portal (KebabMenu), so `overflow-hidden` is safe again —
          // it clips the gray stat strip to the card's rounded corners without
          // ever hiding the menu. Moving it up also lets us drop the bottom
          // action row, which was mostly empty space.
          return (
            <div key={customer.id} className={`bg-white rounded-xl border shadow hover:shadow-md transition-all duration-200 cursor-pointer relative group overflow-hidden ${selectedIds.has(customer.id) ? 'border-[#2548AB] ring-1 ring-[#2548AB]/20 bg-blue-50/30' : 'border-gray-200'}`} onClick={() => onView(customer)}>
              <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                <KebabMenu
                  title="More actions"
                  items={[
                    {
                      label: 'View details',
                      icon: <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
                      onClick: () => onView(customer),
                    },
                    {
                      label: 'New order',
                      icon: <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>,
                      onClick: () => onPlaceOrder(customer),
                    },
                    ...(onEdit ? [{
                      label: 'Edit',
                      icon: <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>,
                      onClick: () => onEdit(customer),
                    }] : []),
                    ...(onDelete ? [{
                      label: 'Delete',
                      variant: 'danger' as const,
                      icon: <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>,
                      onClick: () => onDelete(customer),
                    }] : []),
                  ]}
                />
                <input type="checkbox" checked={selectedIds.has(customer.id)} onChange={() => toggleSelect(customer.id)} className="cursor-pointer" />
              </div>

              <div className="px-4 pt-4 pb-3">
                <div className="flex items-start gap-2.5 mb-3">
                  <ProfileAvatar name={customer.name} avatar={customer.avatar} size="md" />
                  <div className="min-w-0 flex-1 pr-14">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[11px] font-semibold text-gray-900 truncate">{customer.name}</p>
                      {/* Reputation rating chip — mirrors the driver card grid,
                          which always shows the driver's rating. Defaults to 5.0
                          until the customer is first rated. */}
                      <CustomerRating rating={customer.rating} className="shrink-0" />
                    </div>
                    <p className="text-[10px] text-gray-400 truncate">{customer.email}</p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className={`inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${getTypeColor(customer.type)}`}>
                        {getTypeIcon(customer.type)}
                        {getTypeLabel(customer.type)}
                      </span>
                      {(() => { const cs = getCustomerStatusColor(customer.status); return (
                        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${cs.bg} ${cs.text} ${cs.border}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${cs.dot}`} />{cs.label}
                        </span>
                      ); })()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-4 py-2.5 bg-gray-100/70 border-t border-gray-200 grid grid-cols-3 gap-2 text-center text-[10px]">
                <div>
                  <p className="font-bold text-gray-900 text-[11px]">{customer.totalOrders}</p>
                  <p className="text-gray-400">Orders</p>
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-[11px]">{formatMoney(customer.totalSpent, currency)}</p>
                  <p className="text-gray-400">Spent</p>
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-[11px]">{formatRelativeDate(customer.lastOrderDate)}</p>
                  <p className="text-gray-400">Last order</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {filteredCustomers.length === 0 && (
        <div className="text-center py-12">
          <svg className="w-10 h-10 text-gray-300 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          <p className="text-xs text-gray-500 font-medium">No customers found</p>
          <p className="text-xs text-gray-400 mt-0.5">Try adjusting your search or filters</p>
        </div>
      )}
    </>
  );
};
