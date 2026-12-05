import type { SupportTicketPriority } from '../../../../data/mockDashboardData';
import { SupportTicketCategory } from '../../../../services/support';

export type DriverTicketStatus = 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
export type DriverTicketCategory = Extract<SupportTicketCategory, 'technical' | 'delivery' | 'order' | 'account' | 'other'>;

export interface DriverTicketMessage {
  id: string;
  author: string;
  role: 'driver' | 'support';
  content: string;
  /** Files attached to this message, as `/storage/...` URLs. Empty on a
   *  text-only message and on payloads from an older backend. */
  attachments: string[];
  createdAt: Date;
}

export interface DriverTicket {
  id: string;
  apiId: number;
  ticketNumber: string;
  subject: string;
  status: DriverTicketStatus;
  priority: SupportTicketPriority;
  category: DriverTicketCategory;
  orderRef: string | null;
  createdAt: Date;
  updatedAt: Date;
  assignedTo: string;
  messages: DriverTicketMessage[];
}

export type StatusFilter = 'all' | DriverTicketStatus;
