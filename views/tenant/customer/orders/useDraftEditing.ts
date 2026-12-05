import { useCallback, useState } from 'react';
import type { CustomerOrder } from '../orderData';
import type {
  CreatedOrderInfo,
  CustomerDraftEditTarget,
  CustomerOrderDraft,
} from '../dialogs/createOrder/publicTypes';
import { DRAFT_NEEDS_ADDRESS_MESSAGE } from '../dialogs/createOrder/constants';
import {
  normalizeOrderNumber,
  orderErrorCode,
  publishCustomerDraft,
  updateCustomerDraft,
} from '../../../../services/orders';
import { draftToCreatePayload, placedOrderMessage } from './helpers';

/**
 * A delivery draft saved before its address was known. It cannot be placed as
 * it stands — the server refuses it — so "Place order" opens the wizard on it
 * instead of asking. A store pickup has no address to give, and a row from an
 * API that does not say either way is left to the server.
 */
export const draftNeedsAddress = (
  order: Pick<CustomerOrder, 'status' | 'isStorePickup' | 'draftHasDeliveryAddress'>,
): boolean =>
  order.status === 'draft' && !order.isStorePickup && order.draftHasDeliveryAddress === false;

const CARD_DRAFT_MESSAGE = 'This order is paid by card. Check it over, then pay and place it here.';

interface Args {
  refresh: () => void;
  showToast: (message: string, tone?: 'success' | 'error') => void;
  /** The wizard's place / save spinner — shared with the new-order flow. */
  setSubmitting: (submitting: boolean) => void;
}

/**
 * Everything the Orders page does with a saved draft: reopening it in the
 * order wizard, saving the changes over it, and placing it — from the wizard
 * (save the changes, then place) or straight from the list.
 *
 * Saving always goes to the draft that is open, so editing one can never
 * leave a second draft behind.
 */
export function useDraftEditing({ refresh, showToast, setSubmitting }: Args) {
  // The draft open in the wizard (null when none), and the draft whose
  // "Place this order?" confirmation is showing.
  const [editingDraft, setEditingDraft] = useState<CustomerDraftEditTarget | null>(null);
  const [placeDraftTarget, setPlaceDraftTarget] = useState<CustomerOrder | null>(null);

  const openDraftEditor = useCallback((order: CustomerOrder) => {
    setEditingDraft({ draftKey: order.id });
  }, []);
  const closeDraftEditor = useCallback(() => setEditingDraft(null), []);

  /** "Place order" on a list row or card. */
  const requestPlaceDraft = useCallback((order: CustomerOrder) => {
    if (draftNeedsAddress(order)) {
      // Nothing is sent: the wizard opens on the Delivery step saying why.
      setEditingDraft({ draftKey: order.id, startStep: 'route', stepError: DRAFT_NEEDS_ADDRESS_MESSAGE });
      return;
    }
    if (order.paymentMethod === 'card') {
      // A card draft is paid before it is placed, and the card form lives in
      // the wizard: open it on Review rather than asking "Place this order?".
      setEditingDraft({ draftKey: order.id, startStep: 'review', stepError: CARD_DRAFT_MESSAGE });
      return;
    }
    setPlaceDraftTarget(order);
  }, []);
  const cancelPlaceDraft = useCallback(() => setPlaceDraftTarget(null), []);

  /** Confirmed "Place this order?" — publish the draft as it stands. */
  const confirmPlaceDraft = useCallback(async () => {
    const order = placeDraftTarget;
    setPlaceDraftTarget(null);
    if (!order) return;
    try {
      await publishCustomerDraft(order.id);
      showToast(`${order.orderNumber} placed`);
      refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to place order.';
      if (orderErrorCode(err) === 'draft_incomplete') {
        // The list did not know the draft lacks an address (an older row, or
        // one changed elsewhere). Same way out: add it in the wizard.
        setEditingDraft({ draftKey: order.id, startStep: 'route', stepError: message });
        return;
      }
      if (orderErrorCode(err) === 'card_payment_required') {
        setEditingDraft({ draftKey: order.id, startStep: 'review', stepError: CARD_DRAFT_MESSAGE });
        return;
      }
      showToast(message, 'error');
    }
  }, [placeDraftTarget, refresh, showToast]);

  /** The draft was placed somewhere else while it was open here: nothing
   *  more can be saved to it, so say so, leave the wizard and re-read. */
  const leaveIfPlacedElsewhere = useCallback((err: unknown): boolean => {
    if (orderErrorCode(err) !== 'not_a_draft') return false;
    setEditingDraft(null);
    refresh();
    return true;
  }, [refresh]);

  /** The wizard's "Save draft" while editing: save over the open draft. */
  const saveEditedDraft = useCallback(async (draft: CustomerOrderDraft) => {
    if (!editingDraft) return;
    setSubmitting(true);
    try {
      // The same body a new order is created with; the server keeps it a draft.
      await updateCustomerDraft(editingDraft.draftKey, draftToCreatePayload(draft));
      refresh();
      showToast('Draft saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save draft.', 'error');
      leaveIfPlacedElsewhere(err);
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, [editingDraft, refresh, showToast, setSubmitting, leaveIfPlacedElsewhere]);

  /** The wizard's final action while editing: save the changes, then place
   *  the draft. From there on it is an order like any other. */
  const placeEditedDraft = useCallback(async (draft: CustomerOrderDraft): Promise<CreatedOrderInfo | void> => {
    if (!editingDraft) return;
    setSubmitting(true);
    let saved = false;
    try {
      await updateCustomerDraft(editingDraft.draftKey, draftToCreatePayload(draft));
      saved = true;
      // A card-paid draft brings the authorised payment the wizard just took.
      const { order } = await (draft.payment_method === 'card' && draft.payment_intent_id
        ? publishCustomerDraft(editingDraft.draftKey, draft.payment_intent_id)
        : publishCustomerDraft(editingDraft.draftKey));
      const orderNumber = normalizeOrderNumber(order.order_number);
      refresh();
      showToast(placedOrderMessage(draft, orderNumber));
      return { orderNumber };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to place order.', 'error');
      // The changes were saved even though placing was refused (stock, a
      // missing address): the list should show the draft as it now is.
      if (!leaveIfPlacedElsewhere(err) && saved) refresh();
      // Re-throw so the wizard returns to an editable step instead of its
      // "order placed" confirmation.
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, [editingDraft, refresh, showToast, setSubmitting, leaveIfPlacedElsewhere]);

  return {
    editingDraft,
    openDraftEditor,
    closeDraftEditor,
    placeDraftTarget,
    requestPlaceDraft,
    cancelPlaceDraft,
    confirmPlaceDraft,
    saveEditedDraft,
    placeEditedDraft,
  };
}
