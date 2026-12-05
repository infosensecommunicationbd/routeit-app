import type { SupportTicketCategory, SupportTicketPriority } from '../../../../data/mockDashboardData';

export const EMPTY_TICKET_DRAFT = {
  subject: '',
  // 'delivery' is both a valid SupportTicketCategory and the most common
  // reason a delivery customer opens a ticket. The previous 'general'
  // default was asserted into the type but isn't a real category value,
  // so every customer ticket shipped with an invalid category.
  category: 'delivery' as SupportTicketCategory,
  priority: 'medium' as SupportTicketPriority,
  source: 'customer' as const,
  assignedTo: '',
  orderRef: '',
  message: '',
  tags: [] as string[],
};

/** Categories surfaced to customers when raising a ticket. A trimmed
 *  subset of the merchant list — 'integration' (API/integrations) is
 *  merchant/developer-only, and 'billing' is reworded to drop the
 *  merchant-side "payout" framing. Values stay within SupportTicketCategory
 *  so they map straight onto the tenant create-ticket API. */
export const CUSTOMER_TICKET_CATEGORY_OPTIONS: Array<{ value: SupportTicketCategory; label: string }> = [
  { value: 'delivery', label: 'Delivery issue' },
  { value: 'order', label: 'Order' },
  { value: 'inventory', label: 'Product' },
  { value: 'billing', label: 'Billing & payments' },
  { value: 'account', label: 'Account access' },
  { value: 'technical', label: 'Technical issue' },
  { value: 'other', label: 'Other' },
];

// Status badge/dot tones + labels come from the shared merchant map so the
// three support surfaces stay visually identical. Customer statuses are a
// subset of SupportTicketStatus, so indexing by CustomerTicketStatus is safe.
export { statusTones } from '../../../dashboard/support/constants';
