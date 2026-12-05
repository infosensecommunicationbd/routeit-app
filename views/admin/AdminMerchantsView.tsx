import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchAdminMerchants, MerchantSummary, updateMerchantStatus, getAuthSession } from '../../services/auth';
import { fetchMerchantDetail, MerchantDetail, type AdminMerchantProfile } from '../../services/adminMerchants';
import DataTable from '../../components/common/DataTable';
import type { ColDef } from '../../components/common/DataTable';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MerchantDetailModal from './components/merchantDetail/MerchantDetailModal';
import { formatAdminDateTime } from './formatters';

const AdminMerchantsView: React.FC = () => {
  const token = getAuthSession()?.token ?? null;
  // `?merchant=<tenant id>` deep-links straight into a merchant's profile —
  // used by the support inbox so an admin reading a ticket can open the
  // requester's merchant record without hunting for it in the table.
  const [searchParams, setSearchParams] = useSearchParams();
  const focusMerchantId = searchParams.get('merchant');
  const [merchants, setMerchants] = useState<MerchantSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyMerchantId, setBusyMerchantId] = useState<string | null>(null);
  const [selectedMerchant, setSelectedMerchant] = useState<MerchantSummary | null>(null);
  // Bumped after an admin profile save so the list re-fetches (renamed /
  // toggled merchant updates in the table).
  const [listRefreshTick, setListRefreshTick] = useState(0);

  // Per-merchant detail cache so re-opening the same modal doesn't refetch.
  const [detailCache, setDetailCache] = useState<Record<string, MerchantDetail>>({});
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailRefreshTick, setDetailRefreshTick] = useState(0);

  // Status-toggle confirmation (replaces window.confirm so the prompt matches
  // the rest of the admin chrome).
  const [toggleTarget, setToggleTarget] = useState<MerchantSummary | null>(null);

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError('');

    fetchAdminMerchants(token)
      .then((data) => setMerchants(data))
      .catch((e) => {
        const message = e instanceof Error ? e.message : 'Failed to load merchants';
        setError(message);
      })
      .finally(() => setIsLoading(false));
  }, [token, listRefreshTick]);

  const refreshMerchantsList = () => setListRefreshTick((t) => t + 1);

  // After an admin profile / rewards save, refresh the table AND reconcile the
  // open modal's header/left column with the saved values (mirrors the
  // status-toggle reconcile so the modal never shows stale name/status).
  const handleMerchantSaved = (updated: AdminMerchantProfile) => {
    refreshMerchantsList();
    setSelectedMerchant((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
  };

  // Fetch merchant detail whenever a row is selected (cached per id; the
  // refresh tick busts the cache for an explicit retry).
  useEffect(() => {
    if (!selectedMerchant) return;
    const merchantId = selectedMerchant.id;
    if (detailRefreshTick === 0 && detailCache[merchantId]) {
      setDetailError('');
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetailError('');
    fetchMerchantDetail(merchantId)
      .then((data) => {
        if (cancelled) return;
        setDetailCache((prev) => ({ ...prev, [merchantId]: data }));
      })
      .catch((err) => {
        if (cancelled) return;
        setDetailError(err instanceof Error ? err.message : 'Failed to load merchant detail');
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedMerchant, detailRefreshTick, detailCache]);

  // Open the deep-linked merchant once the list has loaded.
  useEffect(() => {
    if (!focusMerchantId || merchants.length === 0) return;
    const match = merchants.find((row) => row.id === focusMerchantId);
    if (match) setSelectedMerchant((current) => (current?.id === match.id ? current : match));
  }, [focusMerchantId, merchants]);

  // Open the confirmation dialog; the actual mutation runs in performStatusToggle.
  const handleStatusToggle = (merchant: MerchantSummary) => {
    if (!token) return;
    setToggleTarget(merchant);
  };

  const performStatusToggle = async () => {
    const merchant = toggleTarget;
    if (!token || !merchant) {
      return;
    }

    const nextStatus = !(merchant.is_active ?? true);
    setToggleTarget(null);
    setBusyMerchantId(merchant.id);
    setError('');

    try {
      const updated = await updateMerchantStatus(token, merchant.id, nextStatus);
      setMerchants((prev) => prev.map((entry) => (entry.id === updated.id ? { ...entry, ...updated } : entry)));
      // Keep the open detail modal in sync with the new active state.
      setSelectedMerchant((curr) => (curr && curr.id === updated.id ? { ...curr, ...updated } : curr));
      // Drop the cached detail so the next view reflects the new status.
      setDetailCache((prev) => {
        if (!(updated.id in prev)) return prev;
        const next = { ...prev };
        delete next[updated.id];
        return next;
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to update merchant status';
      setError(message);
    } finally {
      setBusyMerchantId(null);
    }
  };

  const handleCloseModal = () => {
    setSelectedMerchant(null);
    setDetailError('');
    setDetailRefreshTick(0);
    // Drop the deep-link param, otherwise the effect above immediately
    // re-opens the modal the admin just closed.
    if (focusMerchantId) {
      const next = new URLSearchParams(searchParams);
      next.delete('merchant');
      setSearchParams(next, { replace: true });
    }
  };

  const handleRetryDetail = () => {
    if (!selectedMerchant) return;
    // Bust the cache for this merchant so the effect refetches.
    setDetailCache((prev) => {
      if (!(selectedMerchant.id in prev)) return prev;
      const next = { ...prev };
      delete next[selectedMerchant.id];
      return next;
    });
    setDetailRefreshTick((t) => t + 1);
  };

  const columns = useMemo<ColDef<MerchantSummary>[]>(() => [
    {
      field: 'name',
      headerName: 'Merchant',
      flex: 1,
      minWidth: 150,
      cellRenderer: ({ value }) => <span className="text-[13px] font-bold text-gray-900">{value}</span>,
    },
    {
      field: 'domain',
      headerName: 'Domain',
      flex: 1,
      minWidth: 140,
    },
    {
      field: 'owner',
      headerName: 'Owner',
      flex: 1,
      minWidth: 130,
      valueGetter: ({ data }) => data.owners[0]?.name || 'N/A',
      comparator: (a, b) => String(a).localeCompare(String(b)),
      // "Active" (the Status column) is the tenant enable switch — it
      // says nothing about email verification, which confused a
      // reviewer into thinking unverified merchants were fully live.
      // They can't sign in until verified; this pill makes the second
      // axis visible instead of leaving it implicit.
      cellRenderer: ({ data }) => {
        const owner = data.owners[0];
        const unverified = !!owner?.email && !owner?.email_verified_at;
        return (
          <span className="inline-flex items-center gap-1.5">
            <span>{owner?.name || 'N/A'}</span>
            {unverified && (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700" title="Owner has not verified their email yet — they cannot sign in until they do.">
                Unverified
              </span>
            )}
          </span>
        );
      },
    },
    {
      field: 'ownerContact',
      headerName: 'Owner contact',
      flex: 1,
      minWidth: 160,
      sortable: false,
      valueGetter: ({ data }) => data.owners[0]?.email || data.owners[0]?.phone || 'N/A',
    },
    {
      field: 'is_active',
      headerName: 'Status',
      width: 120,
      valueGetter: ({ data }) => data.is_active ?? true,
      cellRenderer: ({ value }) => {
        const isActive = !!value;
        return (
          <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-bold ${isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
            {isActive ? 'Active' : 'Suspended'}
          </span>
        );
      },
      comparator: (a, b) => Number(a) - Number(b),
    },
    {
      field: 'created_at',
      headerName: 'Created at',
      width: 200,
      minWidth: 200,
      sort: 'desc',
      valueGetter: ({ data }) => data.created_at || '',
      cellRenderer: ({ value }) => (
        <span className="whitespace-nowrap text-[12px] text-gray-600">
          {formatAdminDateTime(value, 'N/A')}
        </span>
      ),
      comparator: (a, b) => new Date(a || 0).getTime() - new Date(b || 0).getTime(),
    },
  ], []);

  const cachedDetail = selectedMerchant ? detailCache[selectedMerchant.id] ?? null : null;

  return (
    <div className="space-y-4">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Merchants</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Merchants list</h2>
        <p className="mt-2 text-sm font-medium text-slate-600">Ordered from latest registration to oldest. Click a row to view merchant details.</p>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      <DataTable<MerchantSummary>
        rows={merchants}
        columns={columns}
        rowIdField="id"
        loading={isLoading}
        pagination
        paginationPageSize={10}
        paginationPageSizeOptions={[5, 10, 25]}
        searchPlaceholder="Search…"
        showColumnToggle
        noRowsMessage="No merchants found."
        onRowClicked={(row) => setSelectedMerchant(row)}
        actions={[
          {
            label: 'Toggle status',
            icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5.636 5.636a9 9 0 1012.728 0M12 3v9" /></svg>,
            onClick: handleStatusToggle,
            disabled: (row) => busyMerchantId === row.id,
            variant: 'default',
          },
        ]}
      />

      {selectedMerchant && (
        <MerchantDetailModal
          merchant={selectedMerchant}
          onClose={handleCloseModal}
          onToggleActive={handleStatusToggle}
          isBusy={busyMerchantId === selectedMerchant.id}
          detail={cachedDetail}
          detailLoading={detailLoading && !cachedDetail}
          detailError={detailError}
          onRetryDetail={handleRetryDetail}
          onSaved={handleMerchantSaved}
        />
      )}

      <ConfirmDialog
        open={!!toggleTarget}
        title={`${(toggleTarget?.is_active ?? true) ? 'Suspend' : 'Reactivate'} merchant`}
        message={
          toggleTarget
            ? (toggleTarget.is_active ?? true)
              ? `Suspend "${toggleTarget.name}"? Suspended merchants cannot sign in.`
              : `Reactivate "${toggleTarget.name}"?`
            : undefined
        }
        confirmLabel={(toggleTarget?.is_active ?? true) ? 'Suspend' : 'Reactivate'}
        variant={(toggleTarget?.is_active ?? true) ? 'danger' : 'primary'}
        isBusy={!!toggleTarget && busyMerchantId === toggleTarget.id}
        onConfirm={performStatusToggle}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
};

export default AdminMerchantsView;
