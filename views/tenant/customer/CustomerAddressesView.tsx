import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { type AddressInputValue } from '../../../components/common/AddressInput';
import { useMapModal } from '../../../components/common/MapModalProvider';
import InlineLoader from '../../../components/common/InlineLoader';
import EmptyState from '../../../components/common/EmptyState';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { Toast } from './orderDetails/components/Toast';
import {
  fetchAddresses,
  createAddress,
  updateAddress as apiUpdateAddress,
  deleteAddress as apiDeleteAddress,
  restoreAddress as apiRestoreAddress,
  forceDeleteAddress as apiForceDeleteAddress,
  bulkTrashAddresses as apiBulkTrashAddresses,
  bulkRestoreAddresses as apiBulkRestoreAddresses,
  setDefaultAddress,
} from '../../../services/addresses';
import type { ApiAddress, SavedAddress } from './addresses/types';
import {
  apiToLocal,
  buildAddressPayload,
  emptyAddressInputValue,
  forwardGeocode,
  hydrateFormAddress,
} from './addresses/helpers';
import { AddAddressButton } from './addresses/components/AddAddressButton';
import { AddressDataTable } from './addresses/components/AddressDataTable';
import { AddressCardsView } from './addresses/components/AddressCardsView';
import { AddressFilterPanel } from './addresses/components/AddressFilterPanel';
import { AddressDetailModal } from './addresses/dialogs/AddressDetailModal';
import { useAddressFilters } from './addresses/useAddressFilters';
import { ViewModeToggle } from '../../../components/common/ViewModeToggle';
import { FilterButton, ClearAllButton } from '../../../components/common/FilterDropdown';
import { toUsablePoint } from '../../../utils/coordinates';
import { pluralize } from '../../../utils/pluralize';

const CustomerAddressesView: React.FC = () => {
  const { openLocationViewer } = useMapModal();
  const navigate = useNavigate();
  const location = useLocation();

  // Trash view is driven by the URL — `/customer/dashboard/addresses/trash`
  // flips this to 'only'. Mirrors the My orders trash pattern exactly.
  const trashView: 'active' | 'only' = location.pathname.endsWith('/addresses/trash') ? 'only' : 'active';
  const isTrash = trashView === 'only';

  /* ─────────────── list state ─────────────── */
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  // Count of soft-deleted addresses — drives the kebab "Trash (N)" badge.
  const [trashedCount, setTrashedCount] = useState(0);
  // Keep the original API records so the detail modal can pull lat/lng
  // and structured fields without re-parsing the flattened display strings.
  const [apiAddresses, setApiAddresses] = useState<ApiAddress[]>([]);
  const [isLoadingAddresses, setIsLoadingAddresses] = useState(true);
  // Surfaced when the initial fetch fails — without this, a failed load
  // rendered the same "No addresses yet" empty state as a genuinely
  // empty account, hiding the error from the customer.
  const [loadError, setLoadError] = useState('');

  /* ─────────────── list view chrome (mirrors My orders) ─────────────── */
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  // Collapsible filter row, opened by the Filters chip in the table
  // toolbar — same pattern as the My orders list.
  const [showFilters, setShowFilters] = useState(false);

  // Label / Phone / Status filters over the loaded list. `visible` is the
  // filtered set the table + cards render; the unfiltered `addresses`
  // still drives the empty-state gate below so an over-filtered list shows
  // the table's "No addresses found." row rather than the onboarding card.
  const filters = useAddressFilters(addresses);

  /* ─────────────── feedback toast ─────────────── */
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const showToast = useCallback((message: string, tone: 'success' | 'error') => {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3000);
  }, []);

  /* ─────────────── delete confirmation ─────────────── */
  // All three delete entry points (card grid, data table, summary panel)
  // route through here so the destructive action is gated behind a single
  // shared ConfirmDialog instead of firing immediately on click.
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Trash / restore confirmation — same gate for the reversible actions.
  // Every entry point (table row, card icon, summary panel, bulk bar) parks
  // its target here and the mutation only fires once the customer confirms,
  // so a stray click can't move or restore anything.
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'trash'; id: number }
    | { kind: 'bulk-trash'; rows: SavedAddress[] }
    | { kind: 'restore'; id: number }
    | { kind: 'bulk-restore'; rows: SavedAddress[] }
    | null
  >(null);

  /* ─────────────── detail-modal state ─────────────── */
  // selectedId === null → modal closed
  // selectedId === 'new' → add-mode (no underlying record yet; amber/editing always on)
  // selectedId === <number> → edit-mode pointing at an existing record
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null);
  const [editMode, setEditMode] = useState(false);

  /* ─────────────── form state (shared by add + edit) ─────────────── */
  const [formLabel, setFormLabel] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formSetDefault, setFormSetDefault] = useState(false);
  const [formUseBilling, setFormUseBilling] = useState(false);
  // Owned end-to-end by the shared <AddressInput> — covers street,
  // city, state, postal, country, FK ids, and lat/lng.
  const [formAddress, setFormAddress] = useState<AddressInputValue>(emptyAddressInputValue());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  /* ─────────────── derived ─────────────── */
  const selectedLocal = useMemo<SavedAddress | null>(
    () => (typeof selectedId === 'number' ? addresses.find(a => a.id === selectedId) || null : null),
    [selectedId, addresses],
  );
  const isAddMode = selectedId === 'new';
  // Amber treatment is active during add-mode (always editing) and while
  // edit-mode is toggled on for an existing record.
  const amberActive = isAddMode || editMode;


  /* ─────────────── map viewer ─────────────── */
  // Opens the shared MapModalProvider's location viewer. Prefers the
  // stored lat/lng on the matching ApiAddress; falls back to a one-off
  // Nominatim geocode for legacy records that never captured coords.
  const openMapView = useCallback(async (addr: SavedAddress) => {
    const api = apiAddresses.find(a => a.id === addr.id);
    const formatted = [addr.line1, addr.city].filter(Boolean).join(', ');
    // A stored 0,0 is a failed geocode, so fall through to a fresh lookup
    // instead of opening the viewer on open water.
    const stored = toUsablePoint(api?.latitude, api?.longitude);
    if (stored) {
      openLocationViewer({ ...stored, address: formatted, title: addr.label });
      return;
    }
    const coords = await forwardGeocode(formatted);
    if (coords) {
      openLocationViewer({ lat: coords.lat, lng: coords.lng, address: formatted, title: addr.label });
    } else {
      showToast("Couldn't locate this address on the map.", 'error');
    }
  }, [apiAddresses, openLocationViewer, showToast]);

  /* ─────────────── initial fetch ─────────────── */
  const loadAddresses = useCallback(() => {
    setIsLoadingAddresses(true);
    setLoadError('');
    fetchAddresses({ trash: trashView })
      .then(({ addresses: list, trashed_count }) => {
        setApiAddresses(list);
        setAddresses(list.map(apiToLocal));
        setTrashedCount(trashed_count);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Failed to load your addresses.');
      })
      .finally(() => setIsLoadingAddresses(false));
  }, [trashView]);

  useEffect(() => { loadAddresses(); }, [loadAddresses]);

  /* ─────────────── modal open / hydrate ─────────────── */
  const resetForm = () => {
    setFormLabel('');
    setFormPhone('');
    setFormEmail('');
    setFormSetDefault(false);
    setFormUseBilling(false);
    setFormAddress(emptyAddressInputValue());
    setError('');
  };

  const openAdd = () => {
    resetForm();
    setEditMode(true);
    setSelectedId('new');
  };

  /** Refill the form state from an existing API address. Called when we
   *  open the modal, switch the modal from view → edit, or after a save. */
  const hydrateFormFrom = useCallback((id: number) => {
    const api = apiAddresses.find(a => a.id === id);
    const local = addresses.find(a => a.id === id);
    if (!api || !local) return;
    // Discard the secondary line2 chunk from the joined `street` —
    // apartment/suite was removed from the form, so we just take the
    // primary street line. Existing records' line2 stays in the DB
    // until the next save, which then writes street-only.
    const { address } = hydrateFormAddress(api);
    setFormLabel(api.label || '');
    setFormPhone(api.phone || '');
    // Hydrate the persisted email + billing flag instead of resetting
    // them — the earlier reset wiped the customer's input on every
    // re-open, making the email field feel broken.
    setFormEmail(api.email || '');
    setFormAddress(address);
    setFormSetDefault(local.isDefault);
    setFormUseBilling(Boolean(api.is_billing));
  }, [apiAddresses, addresses]);

  // Read-only view — opens the detail without flipping into edit mode
  // (amber treatment stays off). The detail surface keeps an "Edit"
  // affordance (onEnterEditMode) so the customer can switch to editing.
  const openView = (addr: SavedAddress) => {
    setSelectedId(addr.id);
    setEditMode(false);
    hydrateFormFrom(addr.id);
    setError('');
  };

  const openDetail = (addr: SavedAddress) => {
    // Open directly in edit mode — the previous two-click flow (open
    // → click Edit in the header) was friction the customer flagged
    // as the #1 UX problem on this page. Card click / Edit button
    // both land here and start editing immediately; the existing
    // Discard / Cancel paths still let the user back out without
    // committing changes.
    setSelectedId(addr.id);
    setEditMode(true);
    hydrateFormFrom(addr.id);
    setError('');
  };

  /** Kept as a no-op for any caller still wired to the old view-mode
   *  flow — `openDetail` now always lands in edit mode so there's no
   *  longer a "click Edit to switch" affordance, but stale callers
   *  shouldn't error. */
  const enterEditMode = () => {
    if (typeof selectedId === 'number') hydrateFormFrom(selectedId);
    setEditMode(true);
  };

  const closeModal = () => {
    setSelectedId(null);
    setEditMode(false);
    setError('');
  };

  /** Discard now means "close without saving" for both add and edit
   *  modes — view mode no longer exists as a fallback. */
  const discardEdit = () => {
    closeModal();
  };

  /* ─────────────── save / delete / set-default ─────────────── */
  const handleSave = async () => {
    // Surface the missing field inline instead of silently no-op'ing
    // the click. Phone is required by the backend regex when present
    // but allowed empty; the UI gates on label + street so the
    // backend never sees a label-less row.
    if (!formLabel.trim()) {
      setError('Please add a label for this address (e.g. Home, Work).');
      return;
    }
    if (!formAddress.street.trim()) {
      setError('Street address is required.');
      return;
    }
    setIsSubmitting(true);
    setError('');
    try {
      // `formLine2` was removed from the UI — pass an empty string so
      // the payload helper's signature stays intact and the saved
      // street ends up line-1-only. Email + billing + default now go
      // into the payload directly so they persist on the same write
      // instead of needing a follow-up setDefault round-trip.
      const payload = buildAddressPayload({
        formLabel,
        formAddress,
        formLine2: '',
        formPhone,
        formEmail,
        formSetDefault,
        formUseBilling,
        isAddMode,
      });

      let savedApi: ApiAddress;
      if (typeof selectedId === 'number') {
        const { address } = await apiUpdateAddress(selectedId, payload);
        savedApi = address;
      } else {
        const { address } = await createAddress(payload);
        savedApi = address;
      }

      // Reload the list from the server so default / billing
      // sibling-clears propagate (when one address flips on, the
      // others flip off on the server side — local merging misses
      // those). Cheaper than tracking the invariants client-side.
      loadAddresses();

      // Close the modal and return to the list. The previous "stay
      // open in view mode" UX confused users into thinking the save
      // didn't happen because they saw the same form re-rendered.
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save address.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // "Delete forever" entry point — opens the confirm dialog; the actual
  // permanent delete happens in confirmDelete once the customer confirms.
  // The reversible actions (move-to-trash, restore) get the same gate via
  // pendingAction below — see requestMoveToTrash & friends.
  const handleForceDelete = (id: number) => {
    setPendingDeleteId(id);
  };

  const confirmDelete = async () => {
    if (pendingDeleteId === null) return;
    const id = pendingDeleteId;
    setIsDeleting(true);
    try {
      await apiForceDeleteAddress(id);
      setPendingDeleteId(null);
      showToast('Address permanently deleted.', 'success');
      loadAddresses();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete address.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  /* ─────────────── trash: move / restore (reversible, toast-only) ─────── */
  const moveToTrash = useCallback(async (id: number) => {
    try {
      await apiDeleteAddress(id);
      showToast('Address moved to trash.', 'success');
      // Close the full-page detail view if it was open on this address.
      setSelectedId((cur) => (cur === id ? null : cur));
      setEditMode(false);
      loadAddresses();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to move address to trash.', 'error');
    }
  }, [loadAddresses, showToast]);

  const restoreAddr = useCallback(async (id: number) => {
    try {
      await apiRestoreAddress(id);
      showToast('Address restored.', 'success');
      loadAddresses();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to restore address.', 'error');
    }
  }, [loadAddresses, showToast]);

  const bulkMoveToTrash = useCallback(async (rows: SavedAddress[]) => {
    if (rows.length === 0) return;
    try {
      const { archived } = await apiBulkTrashAddresses(rows.map((a) => a.id));
      showToast(`Moved ${pluralize(archived, 'address', 'addresses')} to trash.`, 'success');
      loadAddresses();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to move addresses to trash.', 'error');
    }
  }, [loadAddresses, showToast]);

  const bulkRestore = useCallback(async (rows: SavedAddress[]) => {
    if (rows.length === 0) return;
    try {
      const { restored } = await apiBulkRestoreAddresses(rows.map((a) => a.id));
      showToast(`Restored ${pluralize(restored, 'address', 'addresses')}.`, 'success');
      loadAddresses();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to restore addresses.', 'error');
    }
  }, [loadAddresses, showToast]);

  /* ─────────────── trash/restore confirmation gate ─────────────── */
  // Entry points park their target in pendingAction; the handlers above only
  // run from runPendingAction once the customer confirms.
  const requestMoveToTrash = useCallback((id: number) => setPendingAction({ kind: 'trash', id }), []);
  const requestRestore = useCallback((id: number) => setPendingAction({ kind: 'restore', id }), []);
  const requestBulkMoveToTrash = useCallback((rows: SavedAddress[]) => {
    if (rows.length > 0) setPendingAction({ kind: 'bulk-trash', rows });
  }, []);
  const requestBulkRestore = useCallback((rows: SavedAddress[]) => {
    if (rows.length > 0) setPendingAction({ kind: 'bulk-restore', rows });
  }, []);

  // Copy for the shared ConfirmDialog, derived from whichever action is
  // pending. Trash uses the danger variant; restore uses primary.
  const pendingLabel = (id: number) => addresses.find((a) => a.id === id)?.label;
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    switch (pendingAction.kind) {
      case 'trash': {
        const label = pendingLabel(pendingAction.id);
        return {
          title: 'Move this address to trash?',
          message: `${label ? `"${label}"` : 'This address'} moves to your trash. You can restore it from there at any time.`,
          confirmLabel: 'Move to trash',
          variant: 'danger' as const,
        };
      }
      case 'bulk-trash': {
        const n = pendingAction.rows.length;
        return {
          title: 'Move selected addresses to trash?',
          message: `${n} address${n === 1 ? '' : 'es'} move${n === 1 ? 's' : ''} to your trash. You can restore them from there at any time.`,
          confirmLabel: 'Move to trash',
          variant: 'danger' as const,
        };
      }
      case 'restore': {
        const label = pendingLabel(pendingAction.id);
        return {
          title: 'Restore this address?',
          message: `${label ? `"${label}"` : 'This address'} moves back to your active addresses.`,
          confirmLabel: 'Restore',
          variant: 'primary' as const,
        };
      }
      case 'bulk-restore': {
        const n = pendingAction.rows.length;
        return {
          title: 'Restore selected addresses?',
          message: `${n} address${n === 1 ? '' : 'es'} move${n === 1 ? 's' : ''} back to your active addresses.`,
          confirmLabel: 'Restore',
          variant: 'primary' as const,
        };
      }
    }
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'trash':
        void moveToTrash(action.id);
        break;
      case 'bulk-trash':
        void bulkMoveToTrash(action.rows);
        break;
      case 'restore':
        void restoreAddr(action.id);
        break;
      case 'bulk-restore':
        void bulkRestore(action.rows);
        break;
    }
  };

  const handleSetDefault = async (id: number) => {
    // Snapshot for rollback so a failed request doesn't leave the UI
    // showing a default that never persisted.
    const prevLocal = addresses;
    const prevApi = apiAddresses;
    setAddresses(prev => prev.map(a => ({ ...a, isDefault: a.id === id })));
    setApiAddresses(prev => prev.map(a => ({ ...a, is_default: a.id === id })));
    try {
      await setDefaultAddress(id);
      showToast('Default address updated.', 'success');
    } catch (err) {
      setAddresses(prevLocal);
      setApiAddresses(prevApi);
      showToast(err instanceof Error ? err.message : 'Failed to set default address.', 'error');
    }
  };

  /* ─────────────── trash navigation chrome ─────────────── */
  // Kebab item — "Trash (N)" on the active view, "Back to active" on the
  // trash view. Surfaced in the DataTable toolbar, mirroring My orders.
  const kebabItems = useMemo(() => [{
    label: isTrash ? 'Back to active' : 'Trash',
    count: trashedCount,
    icon: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" />
      </svg>
    ),
    onClick: () => navigate(isTrash ? '/customer/dashboard/addresses' : '/customer/dashboard/addresses/trash'),
  }], [isTrash, trashedCount, navigate]);

  // Trash-mode table toolbar left slot — a "Trash" label + Back-to-active
  // button. Active view passes nothing (the outer toolbar owns that row).
  const toolbarStartForTable = isTrash ? (
    <div className="inline-flex items-center gap-2">
      <span className="text-[14px] font-semibold text-gray-900">Trash</span>
      <button
        type="button"
        onClick={() => navigate('/customer/dashboard/addresses')}
        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
      >
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Back to active
      </button>
    </div>
  ) : undefined;

  /* ─────────────── active-view filter chrome (mirrors My orders) ─────── */
  // Filters chip for the table toolbar's left slot, the Clear-all chip for
  // the right slot, and the collapsible panel below. Only the active view
  // renders these — trash keeps its Back-to-active slot and no filters.
  const filterButton = (
    <FilterButton
      showFilters={showFilters}
      onToggle={() => setShowFilters((v) => !v)}
      activeCount={filters.activeFilterCount}
    />
  );
  const filterClearAll = showFilters ? (
    <ClearAllButton count={filters.activeFilterCount} onClear={filters.clearAllFilters} />
  ) : null;
  const filterPanel = showFilters ? (
    <AddressFilterPanel
      labelFilter={filters.labelFilter} setLabelFilter={filters.setLabelFilter}
      phoneFilter={filters.phoneFilter} setPhoneFilter={filters.setPhoneFilter}
      statusFilter={filters.statusFilter} setStatusFilter={filters.setStatusFilter}
      labelOptions={filters.labelOptions}
      phoneOptions={filters.phoneOptions}
      statusCounts={filters.statusCounts}
    />
  ) : null;

  /* ─────────────── render ─────────────── */
  // Trash/restore confirmation — built once so BOTH render branches carry it:
  // the full-page detail view's summary panel exposes "Delete address"
  // (→ requestMoveToTrash), so the dialog must exist there too, not just on
  // the list.
  const trashRestoreDialog = (
    <ConfirmDialog
      open={pendingAction !== null}
      title={pendingCopy?.title ?? ''}
      message={pendingCopy?.message}
      confirmLabel={pendingCopy?.confirmLabel}
      variant={pendingCopy?.variant}
      onConfirm={runPendingAction}
      onCancel={() => setPendingAction(null)}
    />
  );

  // Full-page edit/add view — the previous overlay-over-list pattern
  // was replaced because the customer found it cramped (the popup
  // covered the list with a dimmed backdrop, but felt cramped at
  // typical desktop widths). Selecting an address (or hitting "Add
  // address") now swaps the entire dashboard content area for the
  // form shell; "Discard" / Close brings the list back.
  if (selectedId !== null) {
    return (
      <>
        <AddressDetailModal
          amberActive={amberActive}
          isAddMode={isAddMode}
          isSubmitting={isSubmitting}
          isLocating={false}
          error={error}
          selectedLocal={selectedLocal}
          formLabel={formLabel}
          setFormLabel={setFormLabel}
          formPhone={formPhone}
          setFormPhone={setFormPhone}
          formEmail={formEmail}
          setFormEmail={setFormEmail}
          formAddress={formAddress}
          setFormAddress={setFormAddress}
          formSetDefault={formSetDefault}
          setFormSetDefault={setFormSetDefault}
          formUseBilling={formUseBilling}
          setFormUseBilling={setFormUseBilling}
          onDiscard={discardEdit}
          onSave={handleSave}
          onEnterEditMode={enterEditMode}
          onSetDefault={handleSetDefault}
          onDelete={requestMoveToTrash}
        />
        {trashRestoreDialog}
      </>
    );
  }

  return (
    // Same `dashboard-page` chrome as the My orders list so the Addresses
    // surface sits on the matching background and reads as the same page.
    <div className="dashboard-page min-h-screen">
      {/* Toolbar — Add button on the left, the table/cards view-mode
          toggle flush right (it only appears once there's data to
          toggle). Hidden in trash view — the DataTable's own toolbar
          shows the Trash label + Back to active there. */}
      {!isTrash && (
        <div className="mb-3 mt-3 flex items-center gap-3 flex-wrap">
          <AddAddressButton onClick={openAdd} />
          {addresses.length > 0 && !loadError && (
            <div className="ml-auto flex items-center gap-2">
              <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
            </div>
          )}
        </div>
      )}

      {isLoadingAddresses ? (
        <div className="rounded-xl border border-gray-100 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <InlineLoader message="Loading addresses…" />
        </div>
      ) : loadError ? (
        // A failed load must not look like an empty account — show the error
        // with a retry, matching the My orders error/retry treatment.
        <div className="rounded-xl border border-gray-100 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <EmptyState message="Couldn't load your addresses" hint={loadError} />
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={loadAddresses}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
            >
              Try again
            </button>
          </div>
        </div>
      ) : !isTrash && addresses.length === 0 ? (
        // Active view with no addresses — encourage adding one. Offer a
        // path into the trash when something's sitting there (e.g. the
        // customer just trashed their only address).
        <div className="rounded-xl border border-gray-100 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <EmptyState message="No addresses yet" hint="Add an address to get started" />
          {trashedCount > 0 && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => navigate('/customer/dashboard/addresses/trash')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
              >
                View trash ({trashedCount})
              </button>
            </div>
          )}
        </div>
      ) : isTrash || viewMode === 'table' ? (
        // Trash view is table-only — selection/bulk is a table feature and
        // AddressCard has no checkbox, so the view toggle is hidden above.
        <AddressDataTable
          addresses={isTrash ? addresses : filters.visible}
          trashView={trashView}
          onOpenView={openView}
          onOpenDetail={openDetail}
          onOpenMapView={openMapView}
          onSetDefault={handleSetDefault}
          onMoveToTrash={requestMoveToTrash}
          onRestore={requestRestore}
          onForceDelete={handleForceDelete}
          onBulkMoveToTrash={requestBulkMoveToTrash}
          onBulkRestore={requestBulkRestore}
          toolbarStart={isTrash ? toolbarStartForTable : filterButton}
          toolbarCenter={isTrash ? undefined : filterClearAll}
          filterPanel={isTrash ? undefined : filterPanel}
          kebabItems={kebabItems}
        />
      ) : (
        // Cards view carries no filter chrome of its own, so it always
        // renders the full list — the Label / Phone / Status filters are a
        // table-only feature (that's where the Filters chip lives).
        <AddressCardsView
          addresses={addresses}
          onOpenDetail={openDetail}
          onOpenMapView={openMapView}
          onSetDefault={handleSetDefault}
          onDelete={requestMoveToTrash}
        />
      )}

      {/* Delete confirmation + feedback toast. Both pieces of state
          (pendingDeleteId, toast) already existed but were never rendered
          here, so table/card deletes silently no-op'd and toasts never
          surfaced — now wired up. The map viewer is provided by the
          shared MapModalProvider (openMapView pops it directly). */}
      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="Delete address forever"
        message="This permanently removes the address from your trash. This can't be undone."
        confirmLabel="Delete forever"
        variant="danger"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDeleteId(null)}
      />
      {trashRestoreDialog}
      {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />}
    </div>
  );
};

export default CustomerAddressesView;
