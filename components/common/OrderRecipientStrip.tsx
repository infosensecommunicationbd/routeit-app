import React from 'react';

export interface OrderRecipientStripProps {
  /** Recipient name captured on the order / first stop. */
  name?: string | null;
  /** Recipient phone captured on the order / first stop. */
  phone?: string | null;
  /** Ordering customer's name — used only for the same-person comparison. */
  customerName?: string | null;
  /** Ordering customer's phone — used only for the same-person comparison. */
  customerPhone?: string | null;
  /**
   * Customer-surface opt-in (OFF by default, so the merchant renders exactly
   * as before): skip the strip entirely when neither name nor phone is known,
   * and drop the separator when only one of the two is present. The merchant
   * always has both fields on `order.recipient`, so it never needs this.
   */
  omitBlanks?: boolean;
}

/**
 * Recipient — only when it's a different person than the ordering customer.
 * For most orders the recipient *is* the customer, in which case repeating
 * their name + phone in a separate "Recipient" card was just visual noise.
 *
 * Promoted out of `views/dashboard/orders/dialogs/orderDetail/components/RecipientCard.tsx`
 * so the customer order-details page renders the identical strip. Props are
 * primitives on purpose — no `DummyOrder` coupling.
 */
export const OrderRecipientStrip: React.FC<OrderRecipientStripProps> = ({
  name,
  phone,
  customerName,
  customerPhone,
  omitBlanks = false,
}) => {
  const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, '').toLowerCase();
  const sameAsCustomer = norm(name) === norm(customerName) && norm(phone) === norm(customerPhone);
  if (sameAsCustomer) return null;
  if (omitBlanks && !norm(name) && !norm(phone)) return null;
  const value = omitBlanks
    ? [name, phone].filter((part) => norm(part)).join(' · ')
    : <>{name} &middot; {phone}</>;
  return (
    <div className="bg-blue-50 rounded-xl p-3 border border-blue-200 flex items-center gap-3">
      <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center shrink-0"><svg className="w-3.5 h-3.5 text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg></div>
      <div><p className="text-[10px] text-[#2548AB] font-semibold">Recipient</p><p translate="no" className="notranslate text-[11px] font-medium text-gray-900">{value}</p></div>
    </div>
  );
};

export default OrderRecipientStrip;
