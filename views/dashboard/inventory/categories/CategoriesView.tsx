import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCategories } from './useCategories';
import { CategoryFormModal } from './CategoryFormModal';
import InventoryTabs from '../main/components/InventoryTabs';
import type { ApiProductCategory } from '../../../../services/inventory';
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
 * Full-page product category management (replaces the old Manage categories
 * popup). Shares the DataTable chrome with the other dashboard list pages:
 * search, multi-select filter panel, column toggle, CSV export, kebab menu,
 * row selection with bulk actions, and a Trash view with restore
 * (/dashboard/inventory/categories/trash renders this same component).
 */
const CategoriesView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const trash = location.pathname.endsWith('/trash') ? 'only' : 'active';
  const trashView = trash === 'only';

  const {
    categories, isLoading, busyId, isBulkBusy, error, clearError,
    create, rename, toggleActive, remove, restore,
    bulkSetActive, bulkDelete, bulkRestore,
  } = useCategories(trash);

  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<Array<'active' | 'hidden'>>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ApiProductCategory | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApiProductCategory | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  // Restore / show-hide actions (single + bulk) route through the shared
  // ConfirmDialog like delete already does, so a stray click can't silently
  // hide a category from the customer catalog or pull one out of the trash.
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'toggle'; category: ApiProductCategory }
    | { kind: 'restore'; category: ApiProductCategory }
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
      ? categories
      : categories.filter((c) => (statusFilter[0] === 'active' ? c.is_active : !c.is_active)),
  [categories, statusFilter]);

  const selectedCategories = useMemo(
    () => rows.filter((c) => selectedIds.includes(String(c.id))),
    [rows, selectedIds],
  );

  const activeFilterCount = statusFilter.length > 0 ? 1 : 0;

  const finishBulk = useCallback((ok: boolean) => { if (ok) clearSelection(); }, [clearSelection]);

  /* ---------- confirm-gated restore / show-hide ---------- */
  // Confirm closes the dialog first, then the original handler runs unchanged.
  const runPendingAction = useCallback(() => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'toggle': void toggleActive(action.category); break;
      case 'restore': void restore(action.category); break;
      case 'bulk-restore': void bulkRestore(selectedCategories).then(finishBulk); break;
      case 'bulk-set-active': void bulkSetActive(selectedCategories, action.active).then(finishBulk); break;
    }
  }, [pendingAction, toggleActive, restore, bulkRestore, bulkSetActive, selectedCategories, finishBulk]);

  // Copy derived from whichever action is queued. Hiding is the destructive
  // direction — the category drops out of category lists and the customer
  // catalog; showing/restoring uses primary.
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    const n = selectedCategories.length;
    const noun = n === 1 ? 'category' : 'categories';
    switch (pendingAction.kind) {
      case 'toggle':
        return pendingAction.category.is_active
          ? {
              title: `Hide "${pendingAction.category.name}"?`,
              message: 'The category stops showing in category lists and the customer catalog until you show it again. Products keep their category.',
              confirmLabel: 'Hide',
              variant: 'danger' as const,
            }
          : {
              title: `Show "${pendingAction.category.name}"?`,
              message: 'The category shows in category lists and the customer catalog again.',
              confirmLabel: 'Show',
              variant: 'primary' as const,
            };
      case 'restore':
        return {
          title: `Restore "${pendingAction.category.name}"?`,
          message: 'The category moves out of the trash and becomes available again.',
          confirmLabel: 'Restore',
          variant: 'primary' as const,
        };
      case 'bulk-restore':
        return {
          title: `Restore ${n} ${noun}?`,
          message: 'The selected categories move out of the trash and become available again.',
          confirmLabel: 'Restore',
          variant: 'primary' as const,
        };
      case 'bulk-set-active':
        return pendingAction.active
          ? {
              title: `Show ${n} ${noun}?`,
              message: 'The selected categories show in category lists and the customer catalog again.',
              confirmLabel: 'Show',
              variant: 'primary' as const,
            }
          : {
              title: `Hide ${n} ${noun}?`,
              message: 'The selected categories stop showing in category lists and the customer catalog until you show them again.',
              confirmLabel: 'Hide',
              variant: 'danger' as const,
            };
    }
  })();

  /* ---------- table columns ---------- */
  const columns = useMemo<ColDef<ApiProductCategory>[]>(() => [
    {
      field: 'name',
      headerName: 'Category',
      sortable: true,
      minWidth: 240,
      flex: 2,
      valueGetter: ({ data }) => data.name,
      cellRenderer: ({ data }) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-500">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
            </svg>
          </div>
          <span className={`font-medium ${data.is_active && !trashView ? 'text-gray-900' : 'text-gray-400'}`}>{data.name}</span>
        </div>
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
          onClick={() => setPendingAction({ kind: 'toggle', category: data })}
          disabled={busyId === data.id}
          aria-label={data.is_active ? `Hide ${data.name}` : `Show ${data.name}`}
          title={data.is_active ? 'Click to hide from dropdowns' : 'Click to show in dropdowns again'}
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
      field: 'sort_order',
      headerName: 'Sort order',
      sortable: true,
      width: 110,
      hide: true,
      valueGetter: ({ data }) => data.sort_order,
      cellRenderer: ({ data }) => <span className="text-gray-600">{data.sort_order}</span>,
    },
    {
      field: 'created_at',
      headerName: 'Created',
      sortable: true,
      width: 130,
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
  const rowActions = useMemo<DataTableAction<ApiProductCategory>[]>(() => trashView ? [
    {
      label: 'Restore category',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>,
      variant: 'success',
      onClick: (row) => setPendingAction({ kind: 'restore', category: row }),
      disabled: (row) => busyId === row.id,
    },
  ] : [
    {
      label: 'Rename category',
      icon: <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>,
      onClick: (row) => setEditing(row),
      disabled: (row) => busyId === row.id,
      cursorPointer: true,
    },
    {
      label: 'Delete category',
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
      ? 'No categories found. Try adjusting your filters.'
      : 'No categories yet.';
  const emptyHint = trashView || hasActiveQuery ? undefined : "Click 'Add category' to create your first one.";

  return (
    <div className="dashboard-page min-h-screen">
      <InventoryTabs />
      {error && !creating && !editing && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button className="text-rose-600 underline" onClick={clearError}>Dismiss</button>
        </div>
      )}

      {/* Action toolbar — back link + primary create. */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {!trashView && (
          <button
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[11px] font-medium text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Add category
          </button>
        )}
      </div>

      {/* Selection action bar */}
      <BulkBar
        count={selectedCategories.length}
        noun="category"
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

      <DataTable<ApiProductCategory>
        rows={rows}
        columns={columns}
        actions={rowActions}
        rowIdField="id"
        density="comfortable"
        compactActions
        rowSelection="multiple"
        selectedRowIds={selectedIds}
        onSelectionChanged={(selected) => setSelectedIds(selected.map((c) => String(c.id)))}
        onGridReady={(api) => { tableApiRef.current = api; }}
        loading={isLoading}
        searchPlaceholder="Search categories"
        showColumnToggle
        enableCsvExport
        csvFileName="categories-export"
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
                onClick={() => navigate('/dashboard/inventory/categories')}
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
          onClick: () => navigate(trashView ? '/dashboard/inventory/categories' : '/dashboard/inventory/categories/trash'),
        }]}
      />

      {/* Modals (lazy-mounted) */}
      {creating && (
        <CategoryFormModal
          category={null}
          onSubmit={create}
          error={error}
          onClose={() => { clearError(); setCreating(false); }}
        />
      )}
      {editing && (
        <CategoryFormModal
          category={editing}
          onSubmit={(name) => rename(editing, name)}
          error={error}
          onClose={() => { clearError(); setEditing(null); }}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete category"
        message={pendingDelete
          ? `Delete category "${pendingDelete.name}"? Products using it will become uncategorized. You can restore it from the trash.`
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
        title={`Delete ${selectedCategories.length} categor${selectedCategories.length === 1 ? 'y' : 'ies'}?`}
        message="Products using them will become uncategorized. You can restore deleted categories from the trash."
        confirmLabel="Delete"
        variant="danger"
        isBusy={isBulkBusy}
        onConfirm={() => {
          void bulkDelete(selectedCategories).then((ok) => {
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

export default CategoriesView;
