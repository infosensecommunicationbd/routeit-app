import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAttributes } from './useAttributes';
import { AttributeFormModal } from './AttributeFormModal';
import InventoryTabs from '../main/components/InventoryTabs';
import type { ApiProductAttribute } from '../../../../services/inventory';
import { formatMerchantDate, parseServerDate } from '../../../../utils/date';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import EmptyState from '../../../../components/common/EmptyState';
import BulkBar from '../../../../components/common/BulkBar';
import DataTable, { type ColDef, type DataTableAction, type DataTableApi } from '../../../../components/common/DataTable';
import {
  FilterButton,
  ClearAllButton,
  MultiSelectDropdown,
  FILTER_STYLES,
} from '../../../../components/common/FilterDropdown';

const formatDate = (iso: string | null): string => formatMerchantDate(parseServerDate(iso)) || '-';

/**
 * Full-page product attribute management — Color, Size, Flavour and the
 * values each offers.
 *
 * Attributes are DESCRIPTIVE: assigning "Color: Red" labels a product or
 * variant, it does not generate variants. That distinction is what lets an
 * imported catalog keep the traits it already knows about instead of losing
 * them at the door.
 *
 * Structurally a twin of CategoriesView (same DataTable chrome, same trash
 * route at /dashboard/inventory/attributes/trash) so the two Inventory
 * management pages behave identically.
 */
const AttributesView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const trash = location.pathname.endsWith('/trash') ? 'only' : 'active';
  const trashView = trash === 'only';

  const {
    attributes, isLoading, busyId, isBulkBusy, error, clearError,
    create, save, toggleActive, remove, restore,
    bulkSetActive, bulkDelete, bulkRestore,
  } = useAttributes(trash);

  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<Array<'active' | 'hidden'>>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ApiProductAttribute | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApiProductAttribute | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'toggle'; attribute: ApiProductAttribute }
    | { kind: 'restore'; attribute: ApiProductAttribute }
    | { kind: 'bulk-restore' }
    | { kind: 'bulk-set-active'; active: boolean }
    | null
  >(null);

  /* ---------- row selection ---------- */
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const tableApiRef = useRef<DataTableApi | null>(null);
  const clearSelection = useCallback(() => {
    setSelectedIds([]);
    tableApiRef.current?.deselectAll();
  }, []);
  useEffect(() => { clearSelection(); }, [trash, statusFilter, clearSelection]);

  const rows = useMemo(() =>
    statusFilter.length === 0 || statusFilter.length === 2
      ? attributes
      : attributes.filter((a) => (statusFilter[0] === 'active' ? a.is_active : !a.is_active)),
  [attributes, statusFilter]);

  const selectedAttributes = useMemo(
    () => rows.filter((a) => selectedIds.includes(String(a.id))),
    [rows, selectedIds],
  );

  const activeFilterCount = statusFilter.length > 0 ? 1 : 0;
  const finishBulk = useCallback((ok: boolean) => { if (ok) clearSelection(); }, [clearSelection]);

  const runPendingAction = useCallback(() => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'toggle': void toggleActive(action.attribute); break;
      case 'restore': void restore(action.attribute); break;
      case 'bulk-restore': void bulkRestore(selectedAttributes).then(finishBulk); break;
      case 'bulk-set-active': void bulkSetActive(selectedAttributes, action.active).then(finishBulk); break;
    }
  }, [pendingAction, toggleActive, restore, bulkRestore, bulkSetActive, selectedAttributes, finishBulk]);

  const pendingCopy = (() => {
    if (!pendingAction) return null;
    const n = selectedAttributes.length;
    const noun = n === 1 ? 'attribute' : 'attributes';
    switch (pendingAction.kind) {
      case 'toggle':
        return pendingAction.attribute.is_active
          ? {
              title: `Hide "${pendingAction.attribute.name}"?`,
              message: 'The attribute stops being offered on the product form. Products already tagged with it keep their values.',
              confirmLabel: 'Hide',
              variant: 'danger' as const,
            }
          : {
              title: `Show "${pendingAction.attribute.name}"?`,
              message: 'The attribute is offered on the product form again.',
              confirmLabel: 'Show',
              variant: 'primary' as const,
            };
      case 'restore':
        return {
          title: `Restore "${pendingAction.attribute.name}"?`,
          message: 'The attribute moves out of the trash and becomes available again, with its values intact.',
          confirmLabel: 'Restore',
          variant: 'primary' as const,
        };
      case 'bulk-restore':
        return {
          title: `Restore ${n} ${noun}?`,
          message: 'The selected attributes move out of the trash and become available again.',
          confirmLabel: 'Restore',
          variant: 'primary' as const,
        };
      case 'bulk-set-active':
        return pendingAction.active
          ? {
              title: `Show ${n} ${noun}?`,
              message: 'The selected attributes are offered on the product form again.',
              confirmLabel: 'Show',
              variant: 'primary' as const,
            }
          : {
              title: `Hide ${n} ${noun}?`,
              message: 'The selected attributes stop being offered on the product form. Products already tagged keep their values.',
              confirmLabel: 'Hide',
              variant: 'danger' as const,
            };
    }
  })();

  /* ---------- table columns ---------- */
  const columns = useMemo<ColDef<ApiProductAttribute>[]>(() => [
    {
      field: 'name',
      headerName: 'Attribute',
      sortable: true,
      minWidth: 200,
      flex: 1,
      valueGetter: ({ data }) => data.name,
      cellRenderer: ({ data }) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-500">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.878.335 2.174-.577a48.176 48.176 0 005.632-5.632c.912-.296 1.276-1.475.577-2.174l-9.58-9.581A2.25 2.25 0 009.567 3z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 6h.008v.008H6V6z" />
            </svg>
          </div>
          <span className={`font-medium ${data.is_active && !trashView ? 'text-gray-900' : 'text-gray-400'}`} data-no-sentence-case="true">
            {data.name}
          </span>
        </div>
      ),
    },
    {
      field: 'values',
      headerName: 'Values',
      minWidth: 260,
      flex: 2,
      // Sortable by count rather than by the joined string — "Red, Black"
      // sorting alphabetically tells the merchant nothing useful.
      sortable: true,
      valueGetter: ({ data }) => data.values.length,
      cellRenderer: ({ data }) => data.values.length === 0 ? (
        <span className="text-gray-400">-</span>
      ) : (
        <div className="flex flex-wrap items-center gap-1" data-no-sentence-case="true">
          {data.values.slice(0, 6).map((v) => (
            <span key={v.id} className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
              {v.value}
            </span>
          ))}
          {data.values.length > 6 && (
            <span className="text-[11px] text-gray-400">+{data.values.length - 6} more</span>
          )}
        </div>
      ),
    },
    {
      field: 'usage_count',
      headerName: 'In use',
      sortable: true,
      width: 100,
      valueGetter: ({ data }) => data.usage_count,
      cellRenderer: ({ data }) => (
        <span className="text-gray-600">{data.usage_count === 0 ? '-' : data.usage_count}</span>
      ),
    },
    {
      field: 'status',
      headerName: 'Status',
      sortable: true,
      width: 130,
      valueGetter: ({ data }) => (trashView ? 'Deleted' : data.is_active ? 'Active' : 'Hidden'),
      cellRenderer: ({ data }) => trashView ? (
        <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">Deleted</span>
      ) : (
        <button
          type="button"
          onClick={() => setPendingAction({ kind: 'toggle', attribute: data })}
          disabled={busyId === data.id}
          aria-label={data.is_active ? `Hide ${data.name}` : `Show ${data.name}`}
          title={data.is_active ? 'Click to hide from the product form' : 'Click to offer on the product form again'}
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
            data.is_active
              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          {data.is_active ? 'Active' : 'Hidden'}
        </button>
      ),
    },
    {
      field: 'created_at',
      headerName: 'Created',
      sortable: true,
      width: 130,
      hide: true,
      valueGetter: ({ data }) => data.created_at,
      cellRenderer: ({ data }) => <span className="text-gray-600">{formatDate(data.created_at)}</span>,
    },
    trashView ? {
      field: 'archived_at',
      headerName: 'Deleted',
      sortable: true,
      width: 130,
      valueGetter: ({ data }) => data.archived_at ?? '',
      cellRenderer: ({ data }) => <span className="text-gray-600">{formatDate(data.archived_at)}</span>,
    } : {
      field: 'updated_at',
      headerName: 'Updated',
      sortable: true,
      width: 130,
      valueGetter: ({ data }) => data.updated_at,
      cellRenderer: ({ data }) => <span className="text-gray-600">{formatDate(data.updated_at)}</span>,
    },
  ], [busyId, trashView]);

  /* ---------- row actions ---------- */
  const rowActions = useMemo<DataTableAction<ApiProductAttribute>[]>(() => trashView ? [
    {
      label: 'Restore attribute',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>,
      variant: 'success',
      onClick: (row) => setPendingAction({ kind: 'restore', attribute: row }),
      disabled: (row) => busyId === row.id,
    },
  ] : [
    {
      label: 'Edit attribute',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>,
      onClick: (row) => setEditing(row),
      disabled: (row) => busyId === row.id,
      cursorPointer: true,
    },
    {
      label: 'Delete attribute',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>,
      variant: 'danger',
      onClick: (row) => setPendingDelete(row),
      disabled: (row) => busyId === row.id,
    },
  ], [busyId, trashView]);

  const hasActiveQuery = activeFilterCount > 0;
  const emptyMessage = trashView
    ? 'Trash is empty.'
    : hasActiveQuery
      ? 'No attributes found. Try adjusting your filters.'
      : 'No attributes yet.';
  const emptyHint = trashView || hasActiveQuery
    ? undefined
    : 'Attributes describe what a product is — Color, Size, Flavor. Add one to tag your products and variants.';

  return (
    <div className="dashboard-page min-h-screen">
      <InventoryTabs />
      {error && !creating && !editing && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button className="text-rose-600 underline" onClick={clearError}>Dismiss</button>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {!trashView && (
          <button
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[11px] font-medium text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Add attribute
          </button>
        )}
      </div>

      <BulkBar
        count={selectedAttributes.length}
        noun="attribute"
        busy={isBulkBusy}
        onClear={clearSelection}
        actions={trashView ? [
          { label: 'Restore', onClick: () => setPendingAction({ kind: 'bulk-restore' }) },
        ] : [
          { label: 'Show', onClick: () => setPendingAction({ kind: 'bulk-set-active', active: true }) },
          { label: 'Hide', onClick: () => setPendingAction({ kind: 'bulk-set-active', active: false }) },
          { label: 'Delete', variant: 'danger', onClick: () => setConfirmBulkDelete(true) },
        ]}
      />

      <DataTable<ApiProductAttribute>
        rows={rows}
        columns={columns}
        actions={rowActions}
        rowIdField="id"
        density="comfortable"
        compactActions
        rowSelection="multiple"
        selectedRowIds={selectedIds}
        onSelectionChanged={(selected) => setSelectedIds(selected.map((a) => String(a.id)))}
        onGridReady={(api) => { tableApiRef.current = api; }}
        loading={isLoading}
        searchPlaceholder="Search attributes"
        showColumnToggle
        enableCsvExport
        csvFileName="attributes-export"
        bodyReplacement={!isLoading && rows.length === 0 ? (
          <EmptyState message={emptyMessage} hint={emptyHint} />
        ) : undefined}
        filterPanel={showFilters && !trashView ? (
          <div className={FILTER_STYLES.panel}>
            <div className={`${FILTER_STYLES.grid} sm:grid-cols-3`}>
              <MultiSelectDropdown
                label="Status"
                selected={statusFilter}
                options={[
                  { value: 'active', label: 'Active', dotColor: 'bg-emerald-500' },
                  { value: 'hidden', label: 'Hidden', dotColor: 'bg-gray-400' },
                ]}
                onChange={(v) => setStatusFilter(v as Array<'active' | 'hidden'>)}
                placeholder="All statuses"
                allLabel="All statuses"
              />
            </div>
          </div>
        ) : undefined}
        toolbarStart={
          trashView ? (
            <div className="inline-flex items-center gap-2">
              <span className="text-[14px] font-semibold text-gray-900">Trash</span>
              <button
                type="button"
                onClick={() => navigate('/dashboard/inventory/attributes')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to active
              </button>
            </div>
          ) : (
            <FilterButton showFilters={showFilters} onToggle={() => setShowFilters((v) => !v)} activeCount={activeFilterCount} />
          )
        }
        toolbarCenter={showFilters && !trashView ? <ClearAllButton count={activeFilterCount} onClear={() => setStatusFilter([])} /> : undefined}
        kebabItems={[{
          label: trashView ? 'Back to active' : 'Trash',
          icon: <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>,
          onClick: () => navigate(trashView ? '/dashboard/inventory/attributes' : '/dashboard/inventory/attributes/trash'),
        }]}
      />

      {creating && (
        <AttributeFormModal
          attribute={null}
          onSubmit={create}
          error={error}
          onClose={() => { clearError(); setCreating(false); }}
        />
      )}
      {editing && (
        <AttributeFormModal
          attribute={editing}
          onSubmit={(name, values) => save(editing, name, values)}
          error={error}
          onClose={() => { clearError(); setEditing(null); }}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete attribute"
        message={pendingDelete
          ? `Delete "${pendingDelete.name}"?${pendingDelete.usage_count > 0
              ? ` It's currently on ${pendingDelete.usage_count} product${pendingDelete.usage_count === 1 ? '' : 's'} or variant${pendingDelete.usage_count === 1 ? '' : 's'}, which keep their values.`
              : ''} You can restore it from the trash.`
          : undefined}
        confirmLabel="Delete"
        variant="danger"
        isBusy={pendingDelete ? busyId === pendingDelete.id : false}
        onConfirm={() => {
          if (pendingDelete) void remove(pendingDelete).then((ok) => { if (ok) setPendingDelete(null); });
        }}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Delete ${selectedAttributes.length} attribute${selectedAttributes.length === 1 ? '' : 's'}?`}
        message="Products already tagged keep their values. You can restore deleted attributes from the trash."
        confirmLabel="Delete"
        variant="danger"
        isBusy={isBulkBusy}
        onConfirm={() => {
          void bulkDelete(selectedAttributes).then((ok) => {
            setConfirmBulkDelete(false);
            if (ok) clearSelection();
          });
        }}
        onCancel={() => setConfirmBulkDelete(false)}
      />

      <ConfirmDialog
        open={pendingAction !== null}
        variant={pendingCopy?.variant}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        confirmLabel={pendingCopy?.confirmLabel}
        onConfirm={runPendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};

export default AttributesView;
