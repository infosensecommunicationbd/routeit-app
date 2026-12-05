import React, { useMemo, useState } from 'react';
import type { CustomerOrder } from '../../orderData';
import { CardsViewSearchBar } from './CardsViewSearchBar';
import { OrderCardGrid } from './OrderCardGrid';
import { KebabMenu, type KebabMenuItem } from '../../../../../components/common/KebabMenu';
import { columns } from './OrderColumns';
import { OrdersBulkActionsBar } from './OrdersBulkActionsBar';

interface OrdersCardsViewProps {
  toolbarStart: React.ReactNode;
  toolbarCenter: React.ReactNode;
  filterPanel: React.ReactNode;
  cardSearch: string;
  setCardSearch: (v: string) => void;
  ordersLoading: boolean;
  ordersTotal: number;
  cardFilteredOrders: CustomerOrder[];
  /** Active vs trash view — drives the bulk action (move-to-trash vs
   *  restore) and the export file name, mirroring the list view. */
  trashView: 'active' | 'only';
  /** Extra kebab entries (the Trash / Back-to-active nav) — Export is
   *  prepended here so the grid's "more" menu matches the list view's. */
  kebabItems?: KebabMenuItem[];
  onSelect: (order: CustomerOrder) => void;
  onTrack: (order: CustomerOrder) => void;
  onRate: (order: CustomerOrder) => void;
  /** Reopens a saved draft in the order wizard (Continue editing — drafts only). */
  onEditDraft: (order: CustomerOrder) => void;
  /** Publishes a saved draft into a live order (Place order — drafts only). */
  onPlaceDraft: (order: CustomerOrder) => void;
  /** Cancel a not-yet-picked-up order (pending/assigned) — opens the same
   *  confirm modal the list view uses. */
  onCancel: (order: CustomerOrder) => void;
  onBulkMoveToTrash: (rows: CustomerOrder[]) => void;
  onBulkRestore: (rows: CustomerOrder[]) => void;
}

const exportIcon = (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a2 2 0 002 2h14a2 2 0 002-2v-3" />
  </svg>
);

export const OrdersCardsView: React.FC<OrdersCardsViewProps> = ({
  toolbarStart,
  toolbarCenter,
  filterPanel,
  cardSearch,
  setCardSearch,
  ordersLoading,
  ordersTotal,
  cardFilteredOrders,
  trashView,
  kebabItems,
  onSelect,
  onTrack,
  onRate,
  onEditDraft,
  onPlaceDraft,
  onCancel,
  onBulkMoveToTrash,
  onBulkRestore,
}) => {
  const isTrash = trashView === 'only';
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const clearSelection = () => setSelectedIds(new Set());

  const selectedOrders = useMemo(
    () => cardFilteredOrders.filter((o) => selectedIds.has(String(o.id))),
    [cardFilteredOrders, selectedIds],
  );

  // Build a CSV from the same columns the list view exports so the two
  // views produce identical files. Apply each column's valueGetter (Status
  // → display label, Total → formatted amount) exactly like the DataTable's
  // own CSV export, falling back to the raw field value when none is set.
  const handleExport = () => {
    const cols = columns.filter((c) => c.field);
    const header = cols.map((c) => c.headerName || c.field).join(',');
    const lines = cardFilteredOrders.map((row) =>
      cols
        .map((c) => {
          const val = c.valueGetter
            ? c.valueGetter({ data: row })
            : (row as unknown as Record<string, unknown>)[c.field as string];
          const s = String(val ?? '');
          return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    );
    const blob = new Blob([header + '\n' + lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${isTrash ? 'my-orders-archived' : 'my-orders'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const menuItems: KebabMenuItem[] = [
    { label: 'Export', icon: exportIcon, onClick: handleExport },
    ...(kebabItems ?? []),
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {toolbarStart}
        <CardsViewSearchBar value={cardSearch} onChange={setCardSearch} />
        <div className="ml-auto flex items-center gap-2">
          {toolbarCenter}
          <KebabMenu items={menuItems} />
        </div>
      </div>

      {filterPanel}

      {/* Selection-driven bulk-actions strip — mirrors the list view. */}
      {selectedOrders.length > 0 && (
        <OrdersBulkActionsBar
          count={selectedOrders.length}
          trashView={isTrash}
          onMoveToTrash={() => { onBulkMoveToTrash(selectedOrders); clearSelection(); }}
          onRestore={() => { onBulkRestore(selectedOrders); clearSelection(); }}
          onClear={clearSelection}
        />
      )}

      <OrderCardGrid
        ordersLoading={ordersLoading}
        ordersTotal={ordersTotal}
        cardFilteredOrders={cardFilteredOrders}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onSelect={onSelect}
        onTrack={onTrack}
        onRate={onRate}
        onEditDraft={onEditDraft}
        onPlaceDraft={onPlaceDraft}
        onCancel={onCancel}
      />
    </div>
  );
};
