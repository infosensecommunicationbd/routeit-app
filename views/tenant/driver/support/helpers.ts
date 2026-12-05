import { ApiSupportTicket, ApiSupportTicketMessage } from '../../../../services/support';
import type { DriverTicket, DriverTicketCategory, DriverTicketMessage } from './types';

export const mapMessage = (m: ApiSupportTicketMessage): DriverTicketMessage => ({
  id: `msg_${m.id}`,
  author: m.author || 'Unknown',
  role: m.role === 'driver' ? 'driver' : 'support',
  content: m.content,
  // What the agent sent back (a screenshot, a policy PDF) — the driver has to
  // be able to see it, same as the merchant and customer surfaces.
  attachments: Array.isArray(m.attachments) ? m.attachments : [],
  createdAt: new Date(m.created_at),
});

export const normalizeCategory = (c: string): DriverTicketCategory => {
  if (c === 'technical' || c === 'delivery' || c === 'account' || c === 'other') return c;
  return 'other';
};

export const mapTicket = (t: ApiSupportTicket): DriverTicket => ({
  id: `tkt_${t.id}`,
  apiId: t.id,
  ticketNumber: t.ticket_number,
  subject: t.subject,
  status: t.status,
  priority: t.priority,
  category: normalizeCategory(t.category),
  orderRef: t.order_ref,
  createdAt: new Date(t.created_at),
  updatedAt: new Date(t.last_message_at || t.updated_at || t.created_at),
  assignedTo: t.assigned_to || 'Unassigned',
  messages: (t.messages || []).map(mapMessage),
});

// Single source for "5m ago / 2h ago" formatting — shared with the rest of
// the app. Re-exported so the driver support components keep importing it here.
export { formatRelativeTime } from '../../../../utils/relativeTime';
