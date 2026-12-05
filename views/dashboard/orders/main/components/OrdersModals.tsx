import React from 'react';
import type { DummyOrder, AvailableDriver } from '../../types';
import { CancelDialog } from '../../dialogs/CancelDialog';
import { FailedDeliveryDialog } from '../../dialogs/FailedDeliveryDialog';
import { ReassignDriverModal, type ReassignDriverCandidate } from '../../../../../components/common/ReassignDriverModal';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import TrackOrderModal from '../../dialogs/TrackOrderModal';

interface OrdersModalsProps {
  trackingOrder: DummyOrder | null;
  setTrackingOrder: React.Dispatch<React.SetStateAction<DummyOrder | null>>;
  assignOrder: DummyOrder | null;
  setAssignOrder: React.Dispatch<React.SetStateAction<DummyOrder | null>>;
  cancelOrder: DummyOrder | null;
  setCancelOrder: React.Dispatch<React.SetStateAction<DummyOrder | null>>;
  failOrder: DummyOrder | null;
  setFailOrder: React.Dispatch<React.SetStateAction<DummyOrder | null>>;
  availableDrivers: AvailableDriver[];
  onAssignDriver: (orderId: string, driverId: string) => Promise<void> | void;
  onConfirmCancel: (orderId: string, reason: string) => void;
  onConfirmFail: (orderId: string, reason: string, notes: string) => void;
  /** Order awaiting archive confirmation (null = dialog closed). */
  trashOrder: DummyOrder | null;
  onConfirmMoveToTrash: () => void;
  onCancelMoveToTrash: () => void;
  /** Selected order ids awaiting bulk-archive confirmation (null = closed). */
  bulkTrashIds: string[] | null;
  onConfirmBulkMoveToTrash: () => void;
  onCancelBulkMoveToTrash: () => void;
  /** Order awaiting restore confirmation (null = dialog closed). */
  restoreOrder: DummyOrder | null;
  onConfirmRestore: () => void;
  onCancelRestore: () => void;
  /** Selected order ids awaiting bulk-restore confirmation (null = closed). */
  bulkRestoreIds: string[] | null;
  onConfirmBulkRestore: () => void;
  onCancelBulkRestore: () => void;
  /** Pending auto-assign flip awaiting confirmation (null = dialog closed). */
  pendingAutoDispatch: 'on' | 'off' | null;
  onConfirmAutoDispatch: () => void;
  onCancelAutoDispatch: () => void;
}

export const OrdersModals: React.FC<OrdersModalsProps> = ({
  trackingOrder,
  setTrackingOrder,
  assignOrder,
  setAssignOrder,
  cancelOrder,
  setCancelOrder,
  failOrder,
  setFailOrder,
  availableDrivers,
  onAssignDriver,
  onConfirmCancel,
  onConfirmFail,
  trashOrder,
  onConfirmMoveToTrash,
  onCancelMoveToTrash,
  bulkTrashIds,
  onConfirmBulkMoveToTrash,
  onCancelBulkMoveToTrash,
  restoreOrder,
  onConfirmRestore,
  onCancelRestore,
  bulkRestoreIds,
  onConfirmBulkRestore,
  onCancelBulkRestore,
  pendingAutoDispatch,
  onConfirmAutoDispatch,
  onCancelAutoDispatch,
}) => (
  <>
    {trackingOrder && (
      <TrackOrderModal
        order={trackingOrder}
        drivers={availableDrivers}
        onClose={() => setTrackingOrder(null)}
        onReassign={(o) => { setTrackingOrder(null); setAssignOrder(o); }}
      />
    )}

    {cancelOrder && <CancelDialog order={cancelOrder} onConfirm={(reason) => onConfirmCancel(cancelOrder.id, reason)} onClose={() => setCancelOrder(null)} />}
    {assignOrder && (
      <ReassignDriverModal
        orderLabel={assignOrder.orderNumber}
        currentDriverId={assignOrder.driver?.id ?? null}
        drivers={availableDrivers.map((d): ReassignDriverCandidate => ({
          id: d.id,
          name: d.name,
          vehicle: d.vehicle,
          status: d.status,
          rating: d.rating,
          onTimeRate: d.onTimeRate,
          activeOrders: d.activeOrders,
          openTickets: d.openTickets ?? 0,
          lastActiveAt: d.lastActiveAt ?? null,
          avatar: d.avatar ?? null,
        }))}
        onAssign={async (driver) => { await onAssignDriver(assignOrder.id, driver.id); }}
        onClose={() => setAssignOrder(null)}
      />
    )}
    {failOrder && <FailedDeliveryDialog order={failOrder} onConfirm={(reason, notes) => onConfirmFail(failOrder.id, reason, notes)} onClose={() => setFailOrder(null)} />}

    <ConfirmDialog
      open={!!trashOrder}
      title="Archive this order?"
      message={`Archive order ${trashOrder?.orderNumber ?? ''}? You can restore it from Archived at any time.`}
      confirmLabel="Archive"
      variant="primary"
      onConfirm={onConfirmMoveToTrash}
      onCancel={onCancelMoveToTrash}
    />

    <ConfirmDialog
      open={!!bulkTrashIds}
      title="Archive selected orders?"
      message={`Archive ${bulkTrashIds?.length ?? 0} order${(bulkTrashIds?.length ?? 0) === 1 ? '' : 's'}? You can restore them from Archived at any time.`}
      confirmLabel="Archive"
      variant="primary"
      onConfirm={onConfirmBulkMoveToTrash}
      onCancel={onCancelBulkMoveToTrash}
    />

    <ConfirmDialog
      open={!!restoreOrder}
      title="Restore this order?"
      message={`Restore order ${restoreOrder?.orderNumber ?? ''}? It moves out of Archived and back to the active list.`}
      confirmLabel="Restore"
      variant="primary"
      onConfirm={onConfirmRestore}
      onCancel={onCancelRestore}
    />

    <ConfirmDialog
      open={!!bulkRestoreIds}
      title={`Restore ${bulkRestoreIds?.length ?? 0} order${(bulkRestoreIds?.length ?? 0) === 1 ? '' : 's'}?`}
      message="The selected orders move out of Archived and back to the active list."
      confirmLabel="Restore"
      variant="primary"
      onConfirm={onConfirmBulkRestore}
      onCancel={onCancelBulkRestore}
    />

    <ConfirmDialog
      open={pendingAutoDispatch !== null}
      title={pendingAutoDispatch === 'off' ? 'Turn off auto-assign?' : 'Turn on auto-assign?'}
      message={pendingAutoDispatch === 'off'
        ? 'New orders will stop being auto-assigned to drivers — every incoming order will need a manual driver assignment.'
        : 'New orders will be automatically assigned to available drivers as soon as they come in.'}
      confirmLabel={pendingAutoDispatch === 'off' ? 'Turn off' : 'Turn on'}
      variant={pendingAutoDispatch === 'off' ? 'danger' : 'primary'}
      onConfirm={onConfirmAutoDispatch}
      onCancel={onCancelAutoDispatch}
    />
  </>
);
