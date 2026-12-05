import React from 'react';
import { useTranslator } from '../../../../../services/i18n';

interface DeliveryBulkActionsBarProps {
  count: number;
  /** Whether the current selection has at least one valid source row for each
   *  transition (assigned→picked_up, picked_up→in_transit, assigned→cancel).
   *  Disables the button otherwise so the driver can't trigger a 422 dead-end. */
  canPickUp: boolean;
  canInTransit: boolean;
  canCancel: boolean;
  onMarkPickedUp: () => void;
  onMarkInTransit: () => void;
  onCancel: () => void;
  onClearSelection: () => void;
}

const DeliveryBulkActionsBar: React.FC<DeliveryBulkActionsBarProps> = ({
  count,
  canPickUp,
  canInTransit,
  canCancel,
  onMarkPickedUp,
  onMarkInTransit,
  onCancel,
  onClearSelection,
}) => {
  const { t } = useTranslator();
  return (
  <div className="bg-[#2548AB] text-white rounded-xl px-4 py-2.5 mb-3 flex items-center gap-3 flex-wrap shadow-lg shrink-0">
    <span className="text-[12px] font-semibold whitespace-nowrap">
      {t(count === 1 ? 'driver.table.selected.one' : 'driver.table.selected.other', { count })}
    </span>
    <div className="hidden sm:block w-px h-5 bg-white/20 shrink-0" />
    <button
      type="button"
      onClick={onMarkPickedUp}
      disabled={!canPickUp}
      title={canPickUp ? undefined : t('driver.table.onlyAssignedPickup')}
      className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/15"
    >
      {t('driver.table.markPickedUp')}
    </button>
    <button
      type="button"
      onClick={onMarkInTransit}
      disabled={!canInTransit}
      title={canInTransit ? undefined : t('driver.table.onlyPickedStart')}
      className="px-3 py-1 text-[11px] font-medium bg-white/15 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/15"
    >
      {t('driver.table.markOnTheWay')}
    </button>
    <button
      type="button"
      onClick={onCancel}
      disabled={!canCancel}
      title={canCancel ? undefined : t('driver.table.onlyAssignedCancel')}
      className="px-3 py-1 text-[11px] font-medium bg-rose-500/80 rounded-lg hover:bg-rose-500 transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-rose-500/80"
    >
      {t('common.cancel')}
    </button>
    <div className="flex-1" />
    <button
      type="button"
      onClick={onClearSelection}
      className="rounded-lg border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap"
    >
      {t('driver.table.clearSelection')}
    </button>
  </div>
  );
};

export default DeliveryBulkActionsBar;
