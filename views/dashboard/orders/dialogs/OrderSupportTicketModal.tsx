import React, { useState } from 'react';
import { CreateTicketModal } from '../../support/dialogs/CreateTicketModal';
import { createMerchantTicket } from '../../../../services/support';
import {
  SupportTicketCategory,
  SupportTicketPriority,
} from '../../../../data/mockDashboardData';
import type { DummyOrder } from '../types';

interface OrderSupportTicketModalProps {
  order: DummyOrder;
  onClose: () => void;
  /** Surface the success message in the parent's toast. */
  onToast?: (message: string) => void;
}

/** The order-detail "Report issue" flow: the shared Add-support-ticket form,
 *  pre-filled from the order the merchant is looking at (order reference,
 *  subject, source) so support can tie the ticket to the order without the
 *  merchant re-typing anything. The message stays empty on purpose — submit
 *  is disabled until the merchant actually describes the issue. */
export const OrderSupportTicketModal: React.FC<OrderSupportTicketModalProps> = ({
  order,
  onClose,
  onToast,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    subject: `Issue with order ${order.orderNumber}`,
    // Order problems are delivery-ops by default; the merchant can re-pick.
    category: 'delivery' as SupportTicketCategory,
    priority: 'medium' as SupportTicketPriority,
    // Customer-placed orders file as customer-reported; everything else
    // (web / phone / csv / api / integration) is the merchant's own staff.
    source: (order.source === 'customer' ? 'customer' : 'staff') as
      'customer' | 'driver' | 'admin' | 'staff' | 'system' | 'other',
    // This modal is always about the order it was opened from, so it never
    // asks for a party — the order already identifies everyone involved.
    aboutId: '',
    assignedTo: '',
    orderRef: order.orderNumber,
    message: '',
    tags: [] as string[],
  });

  const submit = async () => {
    if (!draft.subject.trim() || !draft.message.trim() || submitting) return;
    try {
      setSubmitting(true);
      setError(null);
      await createMerchantTicket({
        subject: draft.subject.trim(),
        message: draft.message.trim(),
        category: draft.category,
        priority: draft.priority,
        source: draft.source,
        assigned_to: draft.assignedTo || null,
        order_ref: draft.orderRef.trim() || null,
        tags: draft.tags,
      });
      onToast?.('Support ticket created');
      onClose();
    } catch (err) {
      // Keep the modal open so the draft isn't lost.
      setError(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CreateTicketModal
      draft={draft}
      setDraft={setDraft}
      submitting={submitting}
      error={error}
      onClose={onClose}
      onSubmit={() => { void submit(); }}
    />
  );
};
