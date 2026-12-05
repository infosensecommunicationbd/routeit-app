import React from 'react';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';

interface Props {
  mode: 'block' | 'unblock';
  displayName: string;
  isSubmitting: boolean;
  /** Surfaces a failed block/unblock inside the dialog so the merchant can
   *  read it and retry instead of the error being swallowed. */
  error?: React.ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Block / unblock confirm on the driver detail page. Renders the shared
 * ConfirmDialog so the prompt matches the rest of the dashboard chrome
 * (ESC/enter handling, busy spinner, dark-mode aware). Mirrors the customer
 * Block confirm.
 */
const StatusToggleConfirmDialog: React.FC<Props> = ({ mode, displayName, isSubmitting, error, onCancel, onConfirm }) => {
  const isBlock = mode === 'block';
  return (
    <ConfirmDialog
      open
      variant={isBlock ? 'danger' : 'primary'}
      title={isBlock ? `Block ${displayName}?` : `Unblock ${displayName}?`}
      message={isBlock
        ? 'Blocked drivers stay offline and stop receiving deliveries until you unblock them.'
        : 'The driver can come back online and receive deliveries again.'}
      error={error}
      confirmLabel={isBlock ? 'Block' : 'Unblock'}
      isBusy={isSubmitting}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
};

export default StatusToggleConfirmDialog;
