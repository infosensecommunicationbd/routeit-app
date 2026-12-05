import type { CustomerOrderDetail } from '../../../../../services/orders';
import { draftToPrefill, type DraftOrderSource, type DraftPrefill } from './draftPrefill';

/** A finished order as "Reorder" reads it: everything a draft is rebuilt
 *  from, plus the block the API adds for a delivered or cancelled order. */
export type ReorderSource = DraftOrderSource & Partial<Pick<CustomerOrderDetail, 'reorder'>>;

const CANCELLATION_MARKER = '[Cancellation reason]';

/** Notes with the paragraph a cancellation copied into them taken out. Only
 *  used when the API does not send the cleaned notes itself. */
const withoutCancellationReason = (notes: string | null | undefined): string =>
  (notes ?? '')
    .split(/\n\s*\n/)
    .filter((part) => !part.trim().startsWith(CANCELLATION_MARKER))
    .join('\n\n')
    .trim();

/**
 * The create-order wizard's state for a NEW order that repeats a finished one.
 *
 * It is the saved-draft mapping (`draftToPrefill`) with the parts that belong
 * to the old order left behind:
 *
 *  - when it was scheduled for (that time has passed), per stop too;
 *  - its coupon (already spent, or expired);
 *  - its saved card (a new order is paid for afresh).
 *
 * What it carries over is what makes it "the same again": delivery or store
 * pickup, the lines, the store, every stop with its recipient and note, the
 * speed, the package, tags, the payment method and the customer's notes.
 */
export const reorderToPrefill = (order: ReorderSource, timezone: string): DraftPrefill => {
  const block = order.reorder ?? null;
  const wasScheduled = order.delivery_type === 'scheduled';

  const prefill = draftToPrefill(
    {
      ...order,
      draft: block,
      notes: block ? block.notes : withoutCancellationReason(order.notes),
      scheduled_at: null,
      // A scheduled order has no speed of its own to repeat; the wizard picks.
      delivery_type: wasScheduled ? undefined : order.delivery_type,
      discount_code: null,
      discount_amount: null,
    },
    timezone,
  );

  return {
    ...prefill,
    dropoffs: prefill.dropoffs.map((stop) => ({ ...stop, scheduledAt: '' })),
    selectedCardId: null,
  };
};
