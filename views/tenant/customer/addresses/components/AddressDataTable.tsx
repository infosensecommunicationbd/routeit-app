import React, { useMemo, useState } from 'react';
import DataTable, { type ColDef, type DataTableAction } from '../../../../../components/common/DataTable';
import type { SavedAddress } from '../types';
import { AddressBulkActionsBar } from './AddressBulkActionsBar';
import { formatInMerchantTz } from '../../../../../utils/date';

interface AddressDataTableProps {
  addresses: SavedAddress[];
  /** Active vs trash view — drives the row action set, the bulk-actions
   *  bar, the empty message, and the "Deleted on …" subtitle. Mirrors the
   *  customer Orders table flag. */
  trashView: 'active' | 'only';
  onOpenView: (addr: SavedAddress) => void;
  onOpenDetail: (addr: SavedAddress) => void;
  onOpenMapView: (addr: SavedAddress) => void;
  onSetDefault: (id: number) => void;
  /** Per-row trash handlers — active rows move to trash; trashed rows can
   *  be restored or permanently removed. Id-based to match the parent
   *  view's handlers. */
  onMoveToTrash: (id: number) => void;
  onRestore: (id: number) => void;
  onForceDelete: (id: number) => void;
  /** Bulk equivalents for the selection toolbar. */
  onBulkMoveToTrash: (rows: SavedAddress[]) => void;
  onBulkRestore: (rows: SavedAddress[]) => void;
  toolbarStart?: React.ReactNode;
  /** Right-of-search toolbar slot — holds the Clear-all chip when filters
   *  are open, mirroring the My orders table. */
  toolbarCenter?: React.ReactNode;
  /** Collapsible filter row rendered under the toolbar (the Label / Phone /
   *  Status dropdowns). Null when the Filters chip is closed. */
  filterPanel?: React.ReactNode;
  kebabItems?: Array<{
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    count?: number;
    variant?: 'default' | 'danger';
  }>;
}

const formatDeletedAt = (iso?: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return formatInMerchantTz(d, { month: 'short', day: 'numeric', year: 'numeric' });
};

export const AddressDataTable: React.FC<AddressDataTableProps> = ({
  addresses,
  trashView,
  onOpenView,
  onOpenDetail,
  onOpenMapView,
  onSetDefault,
  onMoveToTrash,
  onRestore,
  onForceDelete,
  onBulkMoveToTrash,
  onBulkRestore,
  toolbarStart,
  toolbarCenter,
  filterPanel,
  kebabItems,
}) => {
  const [selected, setSelected] = useState<SavedAddress[]>([]);
  const isTrash = trashView === 'only';

  const tableColumns = useMemo<ColDef<SavedAddress>[]>(() => [
    {
      field: 'label',
      headerName: 'Label',
      minWidth: 140,
      flex: 1,
      cellRenderer: ({ data }) => (
        <div className="leading-snug py-1">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">{data.label}</span>
            {data.isDefault && !isTrash && (
              <span className="dash-accent-chip rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                Default
              </span>
            )}
          </div>
          {isTrash && data.deletedAt && (
            <p className="text-[11px] text-gray-400 dark:text-slate-500">Deleted on {formatDeletedAt(data.deletedAt)}</p>
          )}
        </div>
      ),
    },
    {
      field: 'line1',
      headerName: 'Address',
      minWidth: 260,
      flex: 2,
      cellRenderer: ({ data }) => (
        <div className="leading-snug py-2">
          <p className="text-[13px] font-medium text-gray-800 dark:text-slate-200 truncate">{data.line1}</p>
          <p className="text-[12px] text-gray-500 dark:text-slate-400 truncate">{data.city || '-'}</p>
        </div>
      ),
    },
    {
      field: 'phone',
      headerName: 'Phone',
      minWidth: 140,
      cellRenderer: ({ data }) => (
        <span className="text-[12px] text-gray-600 dark:text-slate-300">{data.phone || '-'}</span>
      ),
    },
    {
      field: 'isDefault',
      headerName: 'Status',
      minWidth: 100,
      cellRenderer: ({ data }) => data.isDefault && !isTrash ? (
        <span className="dash-accent-chip rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
          Default
        </span>
      ) : (
        // Non-default rows now read "Standard" under the Status header
        // instead of a bare "-"; trash rows keep "-" (default state is
        // meaningless once an address is trashed).
        <span className="text-[12px] text-gray-400 dark:text-slate-500">{isTrash ? '-' : 'Standard'}</span>
      ),
    },
  ], [isTrash]);

  // Action set is mode-dependent — active rows can be viewed, mapped,
  // edited, defaulted, or moved to trash; trashed rows can be mapped,
  // restored, or permanently removed.
  const tableActions = useMemo<DataTableAction<SavedAddress>[]>(() => {
    const viewOnMap: DataTableAction<SavedAddress> = {
      label: 'View on map',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
      onClick: (row) => onOpenMapView(row),
    };

    if (isTrash) {
      return [
        viewOnMap,
        {
          label: 'Restore',
          icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>,
          onClick: (row) => onRestore(row.id),
        },
        {
          label: 'Delete forever',
          variant: 'danger',
          icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>,
          onClick: (row) => onForceDelete(row.id),
        },
      ];
    }

    return [
      {
        label: 'View',
        icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>,
        onClick: (row) => onOpenView(row),
      },
      viewOnMap,
      {
        label: 'Edit',
        // The pencil is the single entry point into the edit page, so it
        // gets the pointer (hand) cursor; the other row icons keep the
        // default arrow.
        cursorPointer: true,
        icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>,
        onClick: (row) => onOpenDetail(row),
      },
      {
        label: 'Set as default',
        icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.5a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.884a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" /></svg>,
        hidden: (row) => row.isDefault,
        onClick: (row) => onSetDefault(row.id),
      },
      {
        label: 'Move to trash',
        variant: 'danger',
        icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>,
        onClick: (row) => onMoveToTrash(row.id),
      },
    ];
  }, [isTrash, onOpenView, onOpenMapView, onOpenDetail, onSetDefault, onMoveToTrash, onRestore, onForceDelete]);

  return (
    <>
      {/* Selection-driven bulk strip — only renders with ≥1 row selected.
          Active view → Move to trash; trash view → Restore (Delete forever
          stays per-row because of its irreversible copy). */}
      {selected.length > 0 && (
        <AddressBulkActionsBar
          count={selected.length}
          trashView={isTrash}
          onMoveToTrash={() => { onBulkMoveToTrash(selected); setSelected([]); }}
          onRestore={() => { onBulkRestore(selected); setSelected([]); }}
          onClear={() => setSelected([])}
        />
      )}

      <DataTable<SavedAddress>
        rows={addresses}
        columns={tableColumns}
        actions={tableActions}
        rowIdField="id"
        rowSelection="multiple"
        density="comfortable"
        pagination
        paginationPageSize={10}
        paginationPageSizeOptions={[10, 25, 50, 100]}
        showColumnToggle
        enableCsvExport
        csvFileName={isTrash ? 'my-addresses-trash' : 'my-addresses'}
        searchPlaceholder="Search addresses…"
        noRowsMessage={isTrash ? 'Trash is empty.' : 'No addresses found.'}
        toolbarStart={toolbarStart}
        toolbarCenter={toolbarCenter}
        filterPanel={filterPanel}
        kebabItems={kebabItems}
        selectedRowIds={selected.map((a) => String(a.id))}
        onSelectionChanged={setSelected}
      />
    </>
  );
};
