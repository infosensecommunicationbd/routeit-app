import React from 'react';
import { type Driver } from '../../../../../data/mockDashboardData';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';

/**
 * Guarded list-page actions that route through the shared confirm before the
 * mutation fires, so a stray click can't trash, block, or force a status on a
 * driver. `name` is set when a single driver is targeted (copy addresses them
 * by name); bulk copy falls back to counts.
 */
export type PendingDriverAction =
  | { kind: 'trash'; ids: string[]; name?: string }
  | { kind: 'force-delete'; ids: string[] }
  | { kind: 'block'; ids: string[]; name?: string }
  | { kind: 'unblock'; ids: string[]; name?: string }
  | { kind: 'status'; driverId: string; driverName: string; status: Driver['status'] }
  | { kind: 'auto-dispatch'; enable: boolean };

interface DriversConfirmDialogsProps {
  driverToRestore: Driver | null;
  driverToForceDelete: Driver | null;
  isRestoring: boolean;
  isForceDeleting: boolean;
  pendingAction: PendingDriverAction | null;
  onCancelRestore: () => void;
  onConfirmRestore: () => void;
  onCancelForceDelete: () => void;
  onConfirmForceDelete: () => void;
  onCancelPending: () => void;
  onConfirmPending: () => void;
}

/** Copy for the pending-action confirm, derived from whichever action is
 *  queued. Destructive directions (trash, delete, block, force offline,
 *  auto-assign off) use the danger variant; the rest use primary. */
const pendingActionCopy = (action: PendingDriverAction): {
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  variant: 'danger' | 'primary';
} => {
  switch (action.kind) {
    case 'trash': {
      const n = action.ids.length;
      return {
        title: action.name ? `Move ${action.name} to trash?` : `Move ${n} driver${n === 1 ? '' : 's'} to trash?`,
        message: `The driver${n === 1 ? '' : 's'} will be removed from the active list. You can restore them from trash anytime.`,
        confirmLabel: 'Move to trash',
        variant: 'danger',
      };
    }
    case 'force-delete': {
      const n = action.ids.length;
      return {
        title: `Permanently delete ${n} driver${n === 1 ? '' : 's'}?`,
        message: (
          <>This will erase the selected driver record{n === 1 ? '' : 's'}. <span className="font-semibold text-rose-600">This cannot be undone.</span></>
        ),
        confirmLabel: 'Delete forever',
        variant: 'danger',
      };
    }
    case 'block': {
      const n = action.ids.length;
      return {
        title: action.name ? `Block ${action.name}?` : `Block ${n} driver${n === 1 ? '' : 's'}?`,
        message: 'Blocked drivers stay offline and stop receiving deliveries until you unblock them.',
        confirmLabel: 'Block',
        variant: 'danger',
      };
    }
    case 'unblock': {
      const n = action.ids.length;
      return {
        title: action.name ? `Unblock ${action.name}?` : `Unblock ${n} driver${n === 1 ? '' : 's'}?`,
        message: n === 1
          ? 'The driver can come back online and receive deliveries again.'
          : 'The drivers can come back online and receive deliveries again.',
        confirmLabel: 'Unblock',
        variant: 'primary',
      };
    }
    case 'status': {
      const forcingOffline = action.status === 'offline';
      return {
        title: `Set ${action.driverName} to ${action.status}?`,
        message: forcingOffline
          ? 'The driver will stop receiving new orders. Presence normally updates automatically from the driver app — this is a manual override.'
          : 'Presence normally updates automatically from the driver app — this manual change applies until their next update.',
        confirmLabel: `Set ${action.status}`,
        variant: forcingOffline ? 'danger' : 'primary',
      };
    }
    case 'auto-dispatch':
      return action.enable
        ? {
            title: 'Turn on auto-assign?',
            message: 'New orders will be assigned to drivers automatically based on your assignment rules.',
            confirmLabel: 'Turn on',
            variant: 'primary',
          }
        : {
            title: 'Turn off auto-assign?',
            message: "New orders will stop being auto-assigned to drivers — you'll need to assign each order manually.",
            confirmLabel: 'Turn off',
            variant: 'danger',
          };
  }
};

/**
 * Confirms for the drivers list page: restore + permanent-delete (trash view)
 * plus the guarded pending actions (trash, bulk delete/block, status override,
 * auto-assign toggle). All use the shared ConfirmDialog so the prompts match
 * the rest of the dashboard chrome (dark-mode aware, ESC/enter handling,
 * busy spinner).
 */
export const DriversConfirmDialogs: React.FC<DriversConfirmDialogsProps> = ({
  driverToRestore,
  driverToForceDelete,
  isRestoring,
  isForceDeleting,
  pendingAction,
  onCancelRestore,
  onConfirmRestore,
  onCancelForceDelete,
  onConfirmForceDelete,
  onCancelPending,
  onConfirmPending,
}) => {
  const pendingCopy = pendingAction ? pendingActionCopy(pendingAction) : null;
  return (
    <>
      <ConfirmDialog
        open={!!driverToRestore}
        variant="primary"
        title={driverToRestore ? `Restore ${driverToRestore.name}?` : 'Restore driver?'}
        message="The driver will be moved out of trash and back to the active list."
        confirmLabel="Restore"
        isBusy={isRestoring}
        onConfirm={onConfirmRestore}
        onCancel={onCancelRestore}
      />

      <ConfirmDialog
        open={!!driverToForceDelete}
        variant="danger"
        title={driverToForceDelete ? `Permanently delete ${driverToForceDelete.name}?` : 'Permanently delete driver?'}
        message={
          <>This will erase the driver record. <span className="font-semibold text-rose-600">This cannot be undone.</span></>
        }
        confirmLabel="Delete forever"
        isBusy={isForceDeleting}
        onConfirm={onConfirmForceDelete}
        onCancel={onCancelForceDelete}
      />

      <ConfirmDialog
        open={!!pendingAction}
        variant={pendingCopy?.variant}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        confirmLabel={pendingCopy?.confirmLabel}
        onConfirm={onConfirmPending}
        onCancel={onCancelPending}
      />
    </>
  );
};
