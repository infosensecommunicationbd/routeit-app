import type { SupportTicketPriority } from '../../../../data/mockDashboardData';

export type CustomerTicketStatus = 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';

export interface CustomerTicketMessage {
  id: string;
  author: string;
  role: 'customer' | 'support';
  content: string;
  /** Files attached to the message, as URLs from the API payload. */
  attachments: string[];
  createdAt: Date;
}

export interface CustomerTicket {
  id: string;
  apiId: number;
  ticketNumber: string;
  subject: string;
  status: CustomerTicketStatus;
  priority: SupportTicketPriority;
  createdAt: Date;
  updatedAt: Date;
  assignedTo: string;
  messages: CustomerTicketMessage[];
}

export type StatusFilter = 'all' | CustomerTicketStatus;
