import type { DriverTicketCategory } from './types';

export const categoryOptions: Array<{ value: DriverTicketCategory; label: string }> = [
  { value: 'delivery', label: 'Delivery issue' },
  { value: 'order', label: 'Order' },
  { value: 'technical', label: 'App / technical' },
  { value: 'account', label: 'Account access' },
  { value: 'other', label: 'Other' },
];

// Status badge/dot tones + labels come from the shared merchant map so the
// three support surfaces stay visually identical. Driver statuses are a subset
// of SupportTicketStatus, so indexing by DriverTicketStatus is safe.
export { statusTones } from '../../../dashboard/support/constants';
