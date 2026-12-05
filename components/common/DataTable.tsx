import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { KebabMenu } from './KebabMenu';
import InlineLoader from './InlineLoader';
import { TableZoomControl, useTableZoom } from './TableZoomControl';
import TablePagination from './TablePagination';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type RowSelectionState,
} from '@tanstack/react-table';

/**
 * Per-cell error boundary. A buggy or defensive-fallback-missing cell
 * renderer (e.g. SourceBadge crashing on an unexpected source value)
 * shouldn't take down the whole page — without this, an exception in a
 * single cell unmounted the entire React tree and left the user with a
 * white screen until reload. We catch, log, and render a muted dash so
 * the rest of the table keeps working.
 */
interface CellErrorBoundaryProps { children: React.ReactNode; field?: string }
interface CellErrorBoundaryState { hasError: boolean }
class CellErrorBoundary extends React.Component<CellErrorBoundaryProps, CellErrorBoundaryState> {
  declare props: CellErrorBoundaryProps;
  declare state: CellErrorBoundaryState;
  constructor(props: CellErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): CellErrorBoundaryState { return { hasError: true }; }
  componentDidCatch(err: Error) {
    // eslint-disable-next-line no-console
    console.error(`DataTable cell render failed (column "${this.props.field ?? 'unknown'}"):`, err);
  }
  render() {
    if (this.state.hasError) {
      return <span className="text-[12px] text-rose-400" title="Render error">-</span>;
    }
    return this.props.children;
  }
}

/**
 * Body-level error boundary. Mirrors CellErrorBoundary but for the
 * `bodyReplacement` slot (e.g. OrderCardGrid in the Orders page's grid
 * view). Without this, switching from table → cards while a row had
 * unexpected data would crash the whole page (white screen until
 * reload). The fallback links back to support so the merchant has a way
 * out without losing context.
 */
interface BodyErrorBoundaryProps { children: React.ReactNode }
interface BodyErrorBoundaryState { hasError: boolean; message: string }
class BodyErrorBoundary extends React.Component<BodyErrorBoundaryProps, BodyErrorBoundaryState> {
  declare props: BodyErrorBoundaryProps;
  declare state: BodyErrorBoundaryState;
  constructor(props: BodyErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(err: Error): BodyErrorBoundaryState {
    return { hasError: true, message: err?.message || 'Unknown error' };
  }
  componentDidCatch(err: Error) {
    // eslint-disable-next-line no-console
    console.error('DataTable body replacement crashed:', err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-6 py-12 text-center">
          <p className="text-[13px] font-semibold text-rose-700">Something went wrong rendering this view.</p>
          <p className="mt-1 text-[12px] text-rose-600">{this.state.message}</p>
          <p className="mt-3 text-[11px] text-rose-500">Switching back to the table view should keep things working while we fix this.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const getDefaultHiddenCols = (columns: ColDef[]): Set<string> => {
  const hidden = new Set<string>();
  columns.forEach((c) => { if (c.hide && c.field) hidden.add(c.field); });
  return hidden;
};

const buildColumnViewStorageKey = (csvFileName: string) => {
  if (typeof window === 'undefined') return `routeit-datatable-view:${csvFileName}`;
  return `routeit-datatable-view:${window.location.pathname}:${csvFileName}`;
};

const buildZoomStorageKey = (csvFileName: string) => {
  if (typeof window === 'undefined') return `routeit-datatable-zoom:${csvFileName}`;
  return `routeit-datatable-zoom:${window.location.pathname}:${csvFileName}`;
};

const readSavedHiddenCols = (storageKey: string, columns: ColDef[]): Set<string> | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const validFields = new Set(columns.filter((c) => c.field).map((c) => c.field as string));
    return new Set(parsed.filter((field): field is string => typeof field === 'string' && validFields.has(field)));
  } catch {
    return null;
  }
};

const writeSavedHiddenCols = (storageKey: string, hidden: Set<string>) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify([...hidden]));
  } catch {
    /* storage disabled or over quota — non-fatal, the in-memory toggle still applies */
  }
};

/* ------------------------------------------------------------------ */
/*  Public types                                                       */
/* ------------------------------------------------------------------ */

/** Column definition — mirrors the shape OrdersView already uses. */
export interface ColDef<T = any> {
  field?: string;
  headerName?: string;
  width?: number;
  minWidth?: number;
  flex?: number;
  /** Let this column SHRINK to its share of the table width instead of growing
   *  to fit its content. Cells are clipped (pair it with a `truncate` class in
   *  the renderer) so one long value — a full street address, a note — can't
   *  push the whole table into a horizontal scroll. Opt-in: columns without it
   *  keep the historical grow-to-content behaviour. */
  truncate?: boolean;
  hide?: boolean;
  sort?: 'asc' | 'desc';
  sortable?: boolean;
  pinned?: 'left' | 'right';
  cellRenderer?: (params: { data: T; value: any }) => React.ReactNode;
  cellClass?: string;
  valueGetter?: (params: { data: T }) => any;
  valueFormatter?: (params: { value: any }) => string;
  comparator?: (a: any, b: any) => number;
  filter?: boolean;
  resizable?: boolean;
  suppressMovable?: boolean;
}

export interface DataTableAction<T = any> {
  label: string;
  icon?: React.ReactNode;
  onClick: (row: T) => void;
  hidden?: (row: T) => boolean;
  disabled?: (row: T) => boolean;
  variant?: 'default' | 'danger' | 'success';
  /** Show the pointer (hand) cursor on hover. Off by default so action
   *  icons read as the default arrow; opt a specific action in (e.g. the
   *  Edit pencil) when it should feel like a navigation affordance. */
  cursorPointer?: boolean;
}

/** Minimal shim so callers that use gridApi.deselectAll() keep working. */
export interface DataTableApi {
  deselectAll: () => void;
}

export interface DataTableProps<T = any> {
  rows: T[];
  columns: ColDef<T>[];
  rowIdField?: string;
  pagination?: boolean;
  paginationPageSizeOptions?: number[];
  paginationPageSize?: number;
  rowSelection?: 'single' | 'multiple' | false;
  onSelectionChanged?: (selectedRows: T[]) => void;
  /** Controlled selection input — selected row ids (matching `rowIdField`,
   *  stringified). When provided, the table's checkboxes reflect this set, so an
   *  externally-held selection shared with a sibling card/grid view stays in
   *  sync when switching views. */
  selectedRowIds?: string[];
  multiSortKey?: 'ctrl' | null;
  actions?: DataTableAction<T>[];
  onRowClicked?: (row: T) => void;
  onSortChanged?: (sorting: SortingState) => void;
  /** Server-side sorting mode: the table does NOT sort the rows itself —
   *  header clicks update the controlled `sorting` state and report via
   *  `onSortChanged`, and the parent refetches in the chosen order (so a
   *  sort applies to the whole dataset, not the loaded page). Pair with
   *  the `sorting` prop. Default false keeps the historical behaviour:
   *  the table sorts the rows it was given, client-side. */
  manualSorting?: boolean;
  /** Controlled sorting state, used when `manualSorting` is on. */
  sorting?: SortingState;
  onGridReady?: (api: DataTableApi) => void;
  height?: string | number;
  loading?: boolean;
  noRowsMessage?: string;
  density?: 'comfortable' | 'compact' | 'spacious';
  className?: string;
  showSearch?: boolean;
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
  toolbarStart?: React.ReactNode;
  toolbarLeft?: React.ReactNode;
  toolbarCenter?: React.ReactNode;
  toolbarRight?: React.ReactNode;
  showColumnToggle?: boolean;
  /** Show the −/percent/+ zoom pill that scales the table body. Defaults to
   *  true; pass false on embedded/secondary tables where zoom is meaningless
   *  (e.g. a fixed CSV-import preview). */
  showZoomControl?: boolean;
  enableCsvExport?: boolean;
  csvFileName?: string;
  kebabItems?: Array<{ label: string; icon?: React.ReactNode; onClick: () => void; count?: number; variant?: 'default' | 'danger' }>;
  /** Horizontal alignment of the auto-generated actions column (header +
   *  cells). Defaults to 'right'; pass 'left' to left-align it. */
  actionsAlign?: 'left' | 'right';
  /** Header label for the auto-generated actions column. Defaults to
   *  "Actions" so the column is always titled above the row-action buttons;
   *  pass a different string to override, or "" for a deliberately blank
   *  header. */
  actionsHeader?: string;
  /** Tighten the auto-generated actions column — smaller icon buttons and
   *  gaps, plus a narrower column — so a row with many actions (e.g. Orders)
   *  doesn't sprawl. Defaults to false. */
  compactActions?: boolean;
  totalRows?: number;
  onPageChange?: (page: number, pageSize: number) => void;
  filterPanel?: React.ReactNode;
  bodyReplacement?: React.ReactNode;
  highlightedRowId?: string;
  noVisibleColumnsMessage?: string;
}

/* ------------------------------------------------------------------ */
/*  Action Cell                                                        */
/* ------------------------------------------------------------------ */

const ActionCell: React.FC<{ data: any; actions: DataTableAction[]; compact?: boolean }> = ({ data, actions, compact }) => {
  // Render only the actions visible for THIS row. Hidden actions used to
  // render a full-size empty placeholder to keep icons column-aligned across
  // rows, but on tables with heavily conditional actions (e.g. payouts, where
  // most actions depend on status) that left a lone icon marooned among empty
  // slots — the "awkward gaps" in the report. Visible icons now right-pack
  // into a tight cluster (justify-end + uniform gap); the column keeps its
  // max width so the cluster still hugs the right edge row to row.
  const visibleActions = actions.filter((a) => !a.hidden?.(data));
  if (visibleActions.length === 0) return null;

  // Compact mode shrinks the button + gap so a many-action row (Orders) reads
  // as one tight cluster rather than a sprawling strip.
  const btnSize = compact ? 'h-7 w-7' : 'h-8 w-8';

  return (
    <div className={`flex w-full items-center justify-end ${compact ? 'gap-0.5' : 'gap-1'}`}>
      {visibleActions.map((action, i) => {
        const base = `${btnSize} flex items-center justify-center rounded-lg transition-all disabled:opacity-30${action.cursorPointer ? ' cursor-pointer' : ''}`;
        const isDestructiveAction =
          action.variant === 'danger' ||
          /delete|remove|trash/i.test(action.label);
        const variant =
          isDestructiveAction
            ? 'text-red-500 hover:bg-red-50 hover:text-red-600'
            : action.variant === 'success'
            ? 'text-emerald-500 hover:bg-emerald-50 hover:text-emerald-600'
            : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600';
        return (
          <button
            key={i}
            onClick={(e) => { e.stopPropagation(); action.onClick(data); }}
            disabled={action.disabled?.(data)}
            title={action.label}
            aria-label={action.label}
            className={`${base} ${variant}`}
          >
            {action.icon || (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Column Toggle                                                      */
/* ------------------------------------------------------------------ */

const ColumnTogglePanel: React.FC<{
  columns: ColDef[];
  hiddenCols: Set<string>;
  onToggle: (field: string) => void;
  onClose: () => void;
}> = ({ columns, hiddenCols, onToggle, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const toggleable = columns.filter((c) => c.field && c.field !== '__actions' && c.field !== '__track');

  return (
    <div ref={ref} className="absolute right-0 top-full z-50 mt-1.5 w-52 rounded-lg border border-gray-200 bg-white shadow-lg overflow-hidden">
      <div className="px-3.5 py-2.5 text-xs font-semibold text-gray-500 tracking-wide bg-gray-50 border-b border-gray-100">
        Toggle columns
      </div>
      <div className="max-h-[280px] overflow-y-auto py-1">
        {toggleable.map((col) => {
          const field = col.field!;
          const label = col.headerName || field;
          const visible = !hiddenCols.has(field);
          return (
            <label
              key={field}
              className="flex items-center gap-2.5 px-3.5 py-1.5 text-[13px] text-gray-600 hover:bg-gray-50 cursor-pointer select-none transition-colors"
            >
              <div className={`w-4 h-4 rounded flex items-center justify-center transition-all border-[1.5px] ${visible ? 'bg-[#2548AB] border-[#2548AB]' : 'border-gray-300 bg-white'}`}>
                {visible && (
                  <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              <input type="checkbox" checked={visible} onChange={() => onToggle(field)} className="sr-only" />
              <span className={visible ? 'font-medium text-gray-800' : 'text-gray-400'}>{label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  DataTable                                                          */
/* ------------------------------------------------------------------ */

function DataTable<T = any>(props: DataTableProps<T>) {
  const {
    rows,
    columns,
    rowIdField = 'id',
    pagination = true,
    paginationPageSizeOptions = [10, 25, 50, 100],
    paginationPageSize = 10,
    rowSelection = false,
    onSelectionChanged,
    selectedRowIds,
    actions,
    onRowClicked,
    onSortChanged,
    manualSorting = false,
    sorting: controlledSorting,
    onGridReady,
    height = 'auto',
    loading = false,
    noRowsMessage = 'No data to display',
    density = 'comfortable',
    className = '',
    showSearch = true,
    searchPlaceholder = 'Search...',
    onSearchChange,
    toolbarStart,
    toolbarRight,
    toolbarLeft,
    toolbarCenter,
    showColumnToggle = true,
    showZoomControl = true,
    enableCsvExport = false,
    csvFileName = 'export',
    kebabItems,
    actionsAlign = 'right',
    actionsHeader = 'Actions',
    compactActions = false,
    filterPanel,
    bodyReplacement,
    highlightedRowId,
    noVisibleColumnsMessage = 'No columns selected',
  } = props;
  const columnViewStorageKey = useMemo(() => buildColumnViewStorageKey(csvFileName), [csvFileName]);
  const zoomStorageKey = useMemo(() => buildZoomStorageKey(csvFileName), [csvFileName]);
  const zoomApi = useTableZoom(zoomStorageKey);
  const defaultHiddenCols = useMemo(() => getDefaultHiddenCols(columns), [columns]);
  // Stable signature of the column set (field names only). The `columns`
  // array is rebuilt on every background data refresh (its cellRenderer
  // closures capture live ETA/driver-count data), so keying view-reset logic
  // on the array reference would wipe the user's toggles on each refresh.
  // This string only changes when a column is genuinely added/removed.
  const columnFieldsKey = useMemo(() => columns.map((c) => c.field ?? '').join('|'), [columns]);

  const [quickFilter, setQuickFilter] = useState('');
  const [showColToggle, setShowColToggle] = useState(false);
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(() => readSavedHiddenCols(columnViewStorageKey, columns) ?? getDefaultHiddenCols(columns));

  const [pageSize, setPageSize] = useState(paginationPageSize);
  const [currentPage, setCurrentPage] = useState(1);
  const [internalSorting, setInternalSorting] = useState<SortingState>(() => {
    const initial: SortingState = [];
    columns.forEach(c => { if (c.sort && c.field) initial.push({ id: c.field, desc: c.sort === 'desc' }); });
    return initial;
  });
  // Effective sorting: in manual (server-sorted) mode the parent owns it
  // via the controlled prop; otherwise the internal state rules.
  const sorting: SortingState = manualSorting ? (controlledSorting ?? []) : internalSorting;
  const handleSortingChange = useCallback(
    (updater: SortingState | ((old: SortingState) => SortingState)) => {
      const next = typeof updater === 'function'
        ? (updater as (old: SortingState) => SortingState)(sorting)
        : updater;
      if (!manualSorting) setInternalSorting(next);
      onSortChanged?.(next);
    },
    [manualSorting, sorting, onSortChanged],
  );
  const [rowSelectionState, setRowSelectionState] = useState<RowSelectionState>(() => {
    const init: RowSelectionState = {};
    (selectedRowIds ?? []).forEach((id) => { init[String(id)] = true; });
    return init;
  });
  // Keep the internal selection in sync with an externally-controlled
  // `selectedRowIds` (a sibling card/grid view that shares the selection) so
  // switching views preserves the checkmarks. Depends only on the external ids
  // and short-circuits when the set already matches, so the round-trip
  // checkbox -> onSelectionChanged -> parent -> selectedRowIds -> here can't loop.
  useEffect(() => {
    if (selectedRowIds === undefined) return;
    const incoming = selectedRowIds.map(String);
    setRowSelectionState((prev) => {
      const prevKeys = Object.keys(prev).filter((k) => prev[k]);
      if (prevKeys.length === incoming.length && incoming.every((id) => prev[id])) return prev;
      const next: RowSelectionState = {};
      incoming.forEach((id) => { next[id] = true; });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRowIds]);
  const selectionChangedRef = useRef<typeof onSelectionChanged>(onSelectionChanged);
  const lastSelectedIndexRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [scrollViewportWidth, setScrollViewportWidth] = useState(0);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setScrollViewportWidth(el.clientWidth);
    const ro = new ResizeObserver(entries => {
      for (const entry of entries) setScrollViewportWidth(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Expose deselectAll API
  const apiRef = useRef<DataTableApi>({ deselectAll: () => setRowSelectionState({}) });
  useEffect(() => { onGridReady?.(apiRef.current); }, [onGridReady]);

  // Quick-filter rows
  const filteredRows = useMemo(() => {
    if (!quickFilter.trim()) return rows;
    const q = quickFilter.toLowerCase();
    return rows.filter(row => {
      const vals = Object.values(row as any);
      return vals.some(v => {
        if (v == null) return false;
        if (typeof v === 'object') return Object.values(v).some(sv => String(sv).toLowerCase().includes(q));
        return String(v).toLowerCase().includes(q);
      });
    });
  }, [rows, quickFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));

  useEffect(() => {
    selectionChangedRef.current = onSelectionChanged;
  }, [onSelectionChanged]);

  useEffect(() => { setCurrentPage(1); }, [quickFilter, rows.length, pageSize]);
  // Reload saved column visibility only when the table identity or its column
  // set actually changes — NOT on every `columns` reference change. Keying this
  // on `columns` directly made a background data refresh reset the user's
  // toggles (see `columnFieldsKey`).
  useEffect(() => {
    const saved = readSavedHiddenCols(columnViewStorageKey, columns);
    setHiddenCols(saved ?? defaultHiddenCols);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnViewStorageKey, columnFieldsKey]);

  const rowH = density === 'compact' ? 44 : density === 'spacious' ? 72 : 60;

  // Convert ColDef[] → TanStack ColumnDef[]
  const tanstackColumns = useMemo<ColumnDef<T, any>[]>(() => {
    const cols: ColumnDef<T, any>[] = [];

    // Checkbox column
    if (rowSelection === 'multiple') {
      cols.push({
        id: '__select',
        header: ({ table }) => {
          const checked = table.getIsAllPageRowsSelected();
          return (
            <button
              type="button"
              onClick={table.getToggleAllPageRowsSelectedHandler()}
              className={`w-[18px] h-[18px] rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all duration-150 cursor-pointer ${
                checked ? 'bg-[#2548AB] border-[#2548AB]' : 'border-gray-300 bg-white hover:border-[#2548AB]'
              }`}
            >
              {checked && (
                <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          );
        },
        cell: ({ row, table: tbl }) => {
          const checked = row.getIsSelected();
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const currentIndex = row.index;
                if (e.shiftKey && lastSelectedIndexRef.current !== null) {
                  const start = Math.min(lastSelectedIndexRef.current, currentIndex);
                  const end = Math.max(lastSelectedIndexRef.current, currentIndex);
                  const newSelection: RowSelectionState = { ...rowSelectionState };
                  tbl.getRowModel().rows.forEach(r => {
                    if (r.index >= start && r.index <= end) {
                      newSelection[r.id] = true;
                    }
                  });
                  setRowSelectionState(newSelection);
                } else {
                  row.getToggleSelectedHandler()(e);
                }
                lastSelectedIndexRef.current = currentIndex;
              }}
              className={`w-[18px] h-[18px] rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all duration-150 cursor-pointer ${
                checked ? 'bg-[#2548AB] border-[#2548AB]' : 'border-gray-300 bg-white hover:border-[#2548AB]'
              }`}
            >
              {checked && (
                <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          );
        },
        size: 44,
        enableSorting: false,
      });
    }

    // Data columns
    for (const col of columns) {
      if (!col.field) continue;
      if (hiddenCols.has(col.field)) continue;

      const field = col.field;
      cols.push({
        id: field,
        accessorFn: col.valueGetter
          ? (row) => col.valueGetter!({ data: row })
          : (row) => (row as any)[field],
        header: col.headerName || field,
        size: col.width,
        minSize: col.minWidth || 80,
        enableSorting: col.sortable !== false,
        sortingFn: col.comparator
          ? (rowA, rowB, columnId) => col.comparator!(rowA.getValue(columnId), rowB.getValue(columnId))
          : 'auto',
        cell: (info) => {
          let content: React.ReactNode;
          try {
            if (col.cellRenderer) {
              content = col.cellRenderer({ data: info.row.original, value: info.getValue() });
            } else if (col.valueFormatter) {
              content = <span className={col.cellClass || ''}>{col.valueFormatter({ value: info.getValue() })}</span>;
            } else {
              content = <span className={col.cellClass || 'text-[13px] text-gray-700'}>{String(info.getValue() ?? '')}</span>;
            }
          } catch (err) {
            // eslint-disable-next-line no-console
            console.error(`DataTable cell renderer threw (column "${col.field}"):`, err);
            return <span className="text-[12px] text-rose-400" title="Render error">-</span>;
          }
          return <CellErrorBoundary field={col.field}>{content}</CellErrorBoundary>;
        },
        meta: { flex: col.flex, truncate: col.truncate },
      });
    }

    // Actions column
    if (actions && actions.length > 0) {
      const allHaveIcons = actions.every(a => !!a.icon);
      // Size to the widest set of actions any CURRENT row actually shows,
      // not the declared list — per-row `hidden` rules mean the full list
      // often never renders at once (e.g. the orders table declares 9 but
      // a row shows at most 7), and reserving width for the hidden ones
      // left a dead band before the right-aligned icons.
      const maxVisible = filteredRows.length
        ? Math.max(1, ...filteredRows.map(r => actions.filter(a => !a.hidden?.(r)).length))
        : actions.length;
      cols.push({
        id: '__actions',
        // Title above the action buttons. Defaults to "Actions" (see the
        // `actionsHeader` prop default); pass "" for a deliberately blank header.
        header: actionsHeader,
        // Size to the actual icon count (each icon is a 32px button + gap, the
        // cell adds px-5). A fixed width left a large empty gap before the
        // right-aligned icons when a table had only a couple of actions.
        // Compact mode uses the tighter 28px button + smaller gap/padding.
        size: allHaveIcons
          ? (compactActions ? maxVisible * 30 + 28 : maxVisible * 36 + 40)
          : 52,
        enableSorting: false,
        cell: (info) => <ActionCell data={info.row.original} actions={actions} compact={compactActions} />,
      });
    }

    return cols;
  }, [columns, hiddenCols, actions, actionsHeader, rowSelection, rowSelectionState, filteredRows]);

  // Feed the *full* filtered set to react-table and let it own pagination.
  // react-table's pipeline runs sorting before pagination, so a column's
  // sort applies across every row and only then is the current page sliced
  // out — fixing the long-standing bug where slicing happened first and a
  // column sort could only reorder the rows that happened to land on the
  // visible page. When `pagination` is off we omit the pagination row model
  // so the table renders every sorted row.
  const table = useReactTable({
    data: filteredRows,
    columns: tanstackColumns,
    state: {
      sorting,
      rowSelection: rowSelectionState,
      ...(pagination ? { pagination: { pageIndex: currentPage - 1, pageSize } } : {}),
    },
    onSortingChange: handleSortingChange,
    onRowSelectionChange: setRowSelectionState,
    getCoreRowModel: getCoreRowModel(),
    manualSorting,
    ...(manualSorting ? {} : { getSortedRowModel: getSortedRowModel() }),
    ...(pagination ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    getRowId: (row) => String((row as any)[rowIdField]),
    enableRowSelection: !!rowSelection,
    enableMultiRowSelection: rowSelection === 'multiple',
  });

  // Rows for the current page (sorted + paginated by react-table). Drives
  // both the rendered body and the empty-state check below.
  const pageRows = table.getRowModel().rows;

  const hasVisibleDataColumns = useMemo(
    () => tanstackColumns.some((col) => col.id !== '__select' && col.id !== '__actions'),
    [tanstackColumns]
  );

  // Notify parent of selection changes.
  //
  // Report from the authoritative `rowSelectionState` keys mapped back to the
  // full `rows` prop — NOT `table.getSelectedRowModel()`, whose rows are drawn
  // from the internally quick-filtered/paginated set. When a parent mirrors the
  // selection (e.g. a bulk-actions bar doing `setSelected(new Set(rows))`),
  // reporting only the currently-visible selected rows would let a search-box
  // keystroke drop — and permanently lose — any selected row the quick filter
  // happens to hide. Keying off `rowSelectionState` preserves hidden-but-
  // selected rows while still honoring genuine select/deselect toggles, and
  // still prunes rows the parent has removed from `rows`.
  useEffect(() => {
    if (!selectionChangedRef.current) return;
    const rowById = new Map(rows.map((r) => [String((r as any)[rowIdField]), r]));
    const selected = Object.keys(rowSelectionState)
      .filter((id) => rowSelectionState[id])
      .map((id) => rowById.get(id))
      .filter((r): r is T => r !== undefined);
    selectionChangedRef.current(selected);
  }, [rowSelectionState, rows, rowIdField]);

  const clearSearch = useCallback(() => { setQuickFilter(''); onSearchChange?.(''); }, [onSearchChange]);
  const handleColumnToggle = useCallback((field: string) => {
    const next = new Set(hiddenCols);
    if (next.has(field)) next.delete(field);
    else next.add(field);
    setHiddenCols(next);
    // Persist so the reload effect (and the next page visit) reflect the
    // user's choice instead of snapping back to the column defaults.
    writeSavedHiddenCols(columnViewStorageKey, next);
  }, [hiddenCols, columnViewStorageKey]);
  const handleExportCsv = useCallback(() => {
    const visibleCols = columns.filter(c => c.field && c.field !== '__track' && !hiddenCols.has(c.field));
    const header = visibleCols.map(c => c.headerName || c.field).join(',');
    const csvRows = filteredRows.map(row =>
      visibleCols.map(c => {
        const val = c.valueGetter ? c.valueGetter({ data: row }) : (row as any)[c.field!];
        const s = String(val ?? '');
        return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
      }).join(',')
    );
    const blob = new Blob([header + '\n' + csvRows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${csvFileName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [columns, hiddenCols, filteredRows, csvFileName]);

  const hasToolbar = showSearch || showColumnToggle || showZoomControl || enableCsvExport || toolbarRight || toolbarLeft || toolbarStart;
  const activeFilterCount = hiddenCols.size;

  // Calculate flex widths
  const flexCols = tanstackColumns.filter(c => (c.meta as any)?.flex);
  const hasFlex = flexCols.length > 0;

  // Compute proportional widths for flex columns
  const colWidthMap = useMemo(() => {
    const map = new Map<string, number | string>();
    if (!hasFlex) {
      tanstackColumns.forEach(col => { map.set(col.id!, col.size || 150); });
      return map;
    }
    let totalFlex = 0;
    let fixedTotal = 0;
    for (const col of tanstackColumns) {
      const meta = col.meta as any;
      if (meta?.flex) { totalFlex += meta.flex; }
      else { fixedTotal += col.size || 150; }
    }
    for (const col of tanstackColumns) {
      const meta = col.meta as any;
      if (meta?.flex && totalFlex > 0) {
        const fraction = meta.flex / totalFlex;
        map.set(col.id!, `calc((100% - ${fixedTotal}px) * ${fraction})`);
      } else {
        map.set(col.id!, col.size || 150);
      }
    }
    return map;
  }, [tanstackColumns, hasFlex]);

  const tableMinWidth = useMemo(() => {
    return tanstackColumns.reduce((sum, col) => sum + (col.minSize || col.size || 100), 0);
  }, [tanstackColumns]);

  return (
    <div className={`routeit-datatable flex flex-col bg-white rounded-xl ${className}`} style={{ height }}>
      {/* ── Toolbar ── */}
      {hasToolbar && (
        <div className="flex flex-wrap items-center gap-2.5 px-5 py-3 border-b border-gray-100/60">
          {toolbarStart}
          {showSearch && (
            <div className="relative flex-shrink-0">
              <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                type="text"
                value={quickFilter}
                onChange={(e) => { setQuickFilter(e.target.value); onSearchChange?.(e.target.value); }}
                placeholder={searchPlaceholder}
                className="pl-8 pr-7 py-[7px] text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] w-56 transition-all placeholder:text-gray-500"
              />
              {quickFilter && (
                <button onClick={clearSearch} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          )}
          {toolbarLeft}
          <div className="flex-1" />
          {toolbarCenter}
          {showZoomControl && <TableZoomControl {...zoomApi} />}
          {showColumnToggle && (
            <div className="relative">
              <button
                onClick={() => setShowColToggle(v => !v)}
                title="Customize columns"
                className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-[13px] font-semibold rounded-lg border transition-all ${
                  showColToggle ? 'bg-[#2548AB] border-[#2548AB] text-white' : 'text-gray-500 border-gray-200 bg-white hover:bg-gray-50 hover:text-gray-700'
                }`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
                </svg>
                Customize
                {activeFilterCount > 0 && (
                  <span className={`w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center ${showColToggle ? 'bg-white/90 text-[#2548AB]' : 'bg-[#2548AB] text-white'}`}>
                    {activeFilterCount}
                  </span>
                )}
              </button>
              {showColToggle && (
                <ColumnTogglePanel
                  columns={columns}
                  hiddenCols={hiddenCols}
                  onToggle={handleColumnToggle}
                  onClose={() => setShowColToggle(false)}
                />
              )}
            </div>
          )}
          {(enableCsvExport || (kebabItems && kebabItems.length > 0)) && (
            <KebabMenu items={[
              ...(enableCsvExport ? [{
                label: 'Export',
                icon: <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a2 2 0 002 2h14a2 2 0 002-2v-3" /></svg>,
                onClick: handleExportCsv,
              }] : []),
              ...(kebabItems || []),
            ]} />
          )}
          {toolbarRight}
        </div>
      )}

      {/* ── Filter Panel ── */}
      {filterPanel && <div className="border-b border-gray-100/60">{filterPanel}</div>}

      {/* ── Body replacement (e.g. card grid) ── */}
      {bodyReplacement !== undefined ? (
        <div className="flex-1 p-4 overflow-y-auto" style={{ zoom: zoomApi.zoom }}>
          {loading && rows.length === 0 ? (
            <InlineLoader />
          ) : (
            <BodyErrorBoundary>{bodyReplacement}</BodyErrorBoundary>
          )}
        </div>
      ) : (
      <>
      {/* ── Table ── */}
      <div ref={scrollContainerRef} className="routeit-table-scroll flex-1" style={{ zoom: zoomApi.zoom }}>
        <table
          className="routeit-table"
          style={{ minWidth: `max(${tableMinWidth}px, 100%)` }}
        >
          <thead className="sticky top-0 z-10">
            {table.getHeaderGroups().map(hg => (
              <tr key={hg.id} className="bg-[#fafbfc]">
                {hg.headers.map(header => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const w = colWidthMap.get(header.column.id);
                  const isSelect = header.column.id === '__select';
                  const isActions = header.column.id === '__actions';
                  return (
                    <th
                      key={header.id}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      className={`${isSelect ? 'px-3' : 'px-5'} ${isActions ? 'routeit-action-col' : ''} text-left text-xs font-semibold uppercase tracking-[0.04em] text-gray-500 border-b border-gray-100/80 ${
                        canSort ? 'cursor-pointer select-none hover:bg-gray-50 hover:text-gray-700' : ''
                      } transition-colors`}
                      style={{
                        height: 48,
                        width: w,
                        minWidth: header.column.columnDef.minSize,
                      }}
                    >
                      <div className={`flex items-center gap-1.5 ${isSelect ? 'justify-center' : isActions ? (actionsAlign === 'left' ? 'justify-start' : 'justify-end') : ''}`}>
                        <div className={isSelect ? '' : 'whitespace-nowrap'}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </div>
                        {sorted === 'asc' && <span className="shrink-0 text-[#2548AB]">&uarr;</span>}
                        {sorted === 'desc' && <span className="shrink-0 text-[#2548AB]">&darr;</span>}
                      </div>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {/*
              Initial-load spinner: only show when there are no rows yet so a
              background refetch on an already-populated table doesn't flash
              the empty/loading state on top of stale rows.
            */}
            {loading && rows.length === 0 && (
              <tr>
                <td colSpan={tanstackColumns.length} className="py-8">
                  <div style={{ position: 'sticky', left: 0, width: scrollViewportWidth || '100%' }}>
                    <InlineLoader />
                  </div>
                </td>
              </tr>
            )}
            {!(loading && rows.length === 0) && pageRows.length === 0 && (
              <tr>
                <td colSpan={tanstackColumns.length} className="py-16">
                  <div className="flex flex-col items-center gap-2" style={{ position: 'sticky', left: 0, width: scrollViewportWidth || '100%', pointerEvents: 'none' }}>
                    <svg width="40" height="40" fill="none" stroke="#94a3b8" strokeWidth="1.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                    <span className="text-[13px] text-gray-500">{noRowsMessage}</span>
                  </div>
                </td>
              </tr>
            )}
            {!(loading && rows.length === 0) && !hasVisibleDataColumns && (
              <tr>
                <td colSpan={Math.max(tanstackColumns.length, 1)} className="py-16">
                  <div className="flex flex-col items-center gap-2" style={{ position: 'sticky', left: 0, width: scrollViewportWidth || '100%', pointerEvents: 'none' }}>
                    <svg width="40" height="40" fill="none" stroke="#94a3b8" strokeWidth="1.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                    <span className="text-[13px] text-gray-500">{noVisibleColumnsMessage}</span>
                  </div>
                </td>
              </tr>
            )}
            {!(loading && rows.length === 0) && hasVisibleDataColumns && pageRows.map(row => (
              <tr
                key={row.id}
                onClick={(e) => {
                  if (e.shiftKey && rowSelection === 'multiple' && lastSelectedIndexRef.current !== null) {
                    e.preventDefault();
                    const currentIndex = row.index;
                    const start = Math.min(lastSelectedIndexRef.current, currentIndex);
                    const end = Math.max(lastSelectedIndexRef.current, currentIndex);
                    const newSelection: RowSelectionState = { ...rowSelectionState };
                    table.getRowModel().rows.forEach(r => {
                      if (r.index >= start && r.index <= end) {
                        newSelection[r.id] = true;
                      }
                    });
                    setRowSelectionState(newSelection);
                    lastSelectedIndexRef.current = currentIndex;
                    return;
                  }
                  onRowClicked?.(row.original as T);
                }}
                className={`border-b border-gray-200/60 transition-colors ${
                  onRowClicked ? 'cursor-pointer' : ''
                } ${highlightedRowId && (row.original as any)[rowIdField] === highlightedRowId ? 'bg-[#2548AB]/[0.06] ring-1 ring-inset ring-[#2548AB]/20' : row.getIsSelected() ? 'bg-indigo-50/60' : 'hover:bg-gray-50/60'}`}
                style={{ height: rowH }}
              >
                {row.getVisibleCells().map(cell => {
                  const w = colWidthMap.get(cell.column.id);
                  const isSelect = cell.column.id === '__select';
                  const isActions = cell.column.id === '__actions';
                  // A truncating column collapses its min-content to 0 so the
                  // `td` can honour its proportional width; without this the
                  // nowrap content sets the column's floor and the table grows
                  // past the viewport.
                  const isTruncating = (cell.column.columnDef.meta as any)?.truncate === true;
                  return (
                    <td
                      key={cell.id}
                      className={`${isSelect ? 'px-3' : 'px-5'}${isActions ? ' routeit-action-col' : ''}`}
                      style={{
                        width: w,
                        minWidth: cell.column.columnDef.minSize,
                      }}
                    >
                      <div
                        className={
                          isSelect
                            ? 'flex h-full items-center justify-center'
                            : cell.column.id === '__actions'
                              ? `flex h-full items-center ${actionsAlign === 'left' ? 'justify-start' : 'justify-end'} overflow-visible`
                              : isTruncating
                                // Block (not flex) so text-overflow applies and
                                // the cell can shrink below its content width.
                                ? 'w-full min-w-0 truncate'
                                : 'flex h-full items-center min-w-max whitespace-nowrap'
                        }
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Pagination ── */}
      {pagination && (
        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalRows={filteredRows.length}
          pageSizeOptions={paginationPageSizeOptions}
          onPageChange={setCurrentPage}
          onPageSizeChange={(s) => { setPageSize(s); setCurrentPage(1); }}
        />
      )}
      </>
      )}
    </div>
  );
}

export default DataTable;
