import React from 'react';
import { type Customer } from '../../../../../data/mockDashboardData';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';

/** Inline list-pill change awaiting confirmation. Every pill that edits a
 *  customer in place goes through here — type, status and verification alike.
 *  All three are recorded against the person who made them, so none of them
 *  should be a single mis-click. */
export type PendingInlineChange =
  | { kind: 'type'; customer: Customer; type: Customer['type'] }
  | { kind: 'status'; customer: Customer; status: Customer['status'] }
  | { kind: 'verified'; customer: Customer; verified: boolean };

/** Human label for a customer type, for dialog copy. */
const typeLabel = (type: Customer['type']): string => {
  switch (type) {
    case 'vip': return 'VIP';
    case 'regular': return 'Regular';
    default: return 'New';
  }
};

/** Dialog copy for a pending inline change — variant follows the repo rule:
 *  danger for block / deactivate / revoke verification, primary for
 *  activate / verify / retype. */
const inlineChangeCopy = (change: PendingInlineChange) => {
  if (change.kind === 'type') {
    return {
      title: `Change ${change.customer.name} to ${typeLabel(change.type)}?`,
      message: 'The customer type drives segment filters and any pricing or perks keyed to it. The change is recorded against your account.',
      confirmLabel: `Set ${typeLabel(change.type)}`,
      variant: 'primary' as const,
    };
  }
  if (change.kind === 'status') {
    switch (change.status) {
      case 'blocked':
        return {
          title: `Block ${change.customer.name}?`,
          message: 'A blocked customer can no longer place orders with you until they are unblocked.',
          confirmLabel: 'Block',
          variant: 'danger' as const,
        };
      case 'inactive':
        return {
          title: `Mark ${change.customer.name} as inactive?`,
          message: 'The customer is marked as not currently transacting and drops out of your active list.',
          confirmLabel: 'Mark inactive',
          variant: 'danger' as const,
        };
      default:
        return {
          title: `Mark ${change.customer.name} as active?`,
          message: 'The customer can place orders and receive deliveries again.',
          confirmLabel: 'Mark active',
          variant: 'primary' as const,
        };
    }
  }
  return change.verified
    ? {
        title: `Mark ${change.customer.name} as verified?`,
        message: 'Their email and phone on file are marked as verified.',
        confirmLabel: 'Verify',
        variant: 'primary' as const,
      }
    : {
        title: 'Revoke verification?',
        message: `${change.customer.name} goes back to Pending — their email and phone are no longer marked as verified.`,
        confirmLabel: 'Revoke',
        variant: 'danger' as const,
      };
};

interface CustomerConfirmDialogsProps {
  customerToDelete: Customer | null;
  setCustomerToDelete: (c: Customer | null) => void;
  isDeletingSingle: boolean;
  deleteSingleError?: string | null;
  onConfirmDeleteSingle: () => void;

  customerToRestore: Customer | null;
  setCustomerToRestore: (c: Customer | null) => void;
  isRestoring: boolean;
  restoreError?: string | null;
  onConfirmRestore: () => void;

  customerToForceDelete: Customer | null;
  setCustomerToForceDelete: (c: Customer | null) => void;
  isForceDeleting: boolean;
  forceDeleteError?: string | null;
  onConfirmForceDelete: () => void;

  pendingInlineChange: PendingInlineChange | null;
  onConfirmInlineChange: () => void;
  onCancelInlineChange: () => void;
}

export const CustomerConfirmDialogs: React.FC<CustomerConfirmDialogsProps> = ({
  customerToDelete,
  setCustomerToDelete,
  isDeletingSingle,
  deleteSingleError,
  onConfirmDeleteSingle,
  customerToRestore,
  setCustomerToRestore,
  isRestoring,
  restoreError,
  onConfirmRestore,
  customerToForceDelete,
  setCustomerToForceDelete,
  isForceDeleting,
  forceDeleteError,
  onConfirmForceDelete,
  pendingInlineChange,
  onConfirmInlineChange,
  onCancelInlineChange,
}) => {
  const inlineCopy = pendingInlineChange ? inlineChangeCopy(pendingInlineChange) : null;
  return (
    <>
      <ConfirmDialog
        open={!!customerToDelete}
        variant="danger"
        title={customerToDelete ? `Move ${customerToDelete.name} to trash?` : 'Move customer to trash?'}
        message="This moves the customer to trash and disables their account, so they can't sign in or place new orders. You can restore them anytime."
        confirmLabel="Move to trash"
        error={deleteSingleError}
        isBusy={isDeletingSingle}
        onConfirm={onConfirmDeleteSingle}
        onCancel={() => setCustomerToDelete(null)}
      />

      <ConfirmDialog
        open={!!customerToRestore}
        variant="primary"
        title={customerToRestore ? `Restore ${customerToRestore.name}?` : 'Restore customer?'}
        message="The customer moves out of the trash and back to the active list, and their account is re-enabled."
        confirmLabel="Restore"
        error={restoreError}
        isBusy={isRestoring}
        onConfirm={onConfirmRestore}
        onCancel={() => setCustomerToRestore(null)}
      />

      <ConfirmDialog
        open={!!customerToForceDelete}
        variant="danger"
        title={customerToForceDelete ? `Permanently delete ${customerToForceDelete.name}?` : 'Permanently delete customer?'}
        message={
          <>
            This will erase the customer record.{' '}
            <span className="font-semibold text-rose-600">This cannot be undone.</span>
          </>
        }
        confirmLabel="Delete forever"
        error={forceDeleteError}
        isBusy={isForceDeleting}
        onConfirm={onConfirmForceDelete}
        onCancel={() => setCustomerToForceDelete(null)}
      />

      <ConfirmDialog
        open={!!pendingInlineChange}
        variant={inlineCopy?.variant ?? 'danger'}
        title={inlineCopy?.title ?? ''}
        message={inlineCopy?.message}
        confirmLabel={inlineCopy?.confirmLabel}
        onConfirm={onConfirmInlineChange}
        onCancel={onCancelInlineChange}
      />
    </>
  );
};
