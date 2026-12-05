import type { ApiSupportTicket, ApiSupportTicketMessage } from '../../../../services/support';
import type { CustomerTicket, CustomerTicketMessage } from './types';

// Single source for "5m ago / 2h ago" formatting — shared with the rest of
// the app. Re-exported so the support components can keep importing it here.
export { formatRelativeTime } from '../../../../utils/relativeTime';

export const mapMessage = (m: ApiSupportTicketMessage): CustomerTicketMessage => ({
  id: `msg_${m.id}`,
  author: m.author || 'Unknown',
  role: m.role === 'customer' ? 'customer' : 'support',
  content: m.content,
  // Absent on payloads from a backend that predates message attachments.
  attachments: Array.isArray(m.attachments) ? m.attachments : [],
  createdAt: new Date(m.created_at),
});

export const mapTicket = (t: ApiSupportTicket): CustomerTicket => ({
  id: `tkt_${t.id}`,
  apiId: t.id,
  ticketNumber: t.ticket_number,
  subject: t.subject,
  status: t.status,
  priority: t.priority,
  createdAt: new Date(t.created_at),
  updatedAt: new Date(t.last_message_at || t.updated_at || t.created_at),
  assignedTo: t.assigned_to || 'Unassigned',
  messages: (t.messages || []).map(mapMessage),
});
