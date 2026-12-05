import React, { useCallback, useEffect, useState } from 'react';
import InventoryPageHeader from '../main/components/InventoryPageHeader';
import RequiredMark from '../../../../components/common/RequiredMark';
import { canDo, usePermissionsVersion } from '../../layout/permissions';
import {
  cancelStocktake,
  completeStocktake,
  fetchStocktake,
  fetchStocktakes,
  saveStocktakeCounts,
  startStocktake,
  type ApiStocktakeSession,
} from '../../../../services/purchasing';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import EmptyState from '../../../../components/common/EmptyState';
import InlineLoader from '../../../../components/common/InlineLoader';

const inputCls = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm';
const labelCls = 'block text-[11px] font-medium uppercase tracking-wider text-gray-500';

const STATUS_META: Record<ApiStocktakeSession['status'], { label: string; cls: string }> = {
  open: { label: 'Open', cls: 'bg-blue-50 text-blue-700' },
  completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: 'Cancelled', cls: 'bg-gray-100 text-gray-500' },
};

/**
 * Stocktakes (Phase 3). Starting a session snapshots what the system
 * thinks a branch holds; staff type in what the shelf actually holds;
 * completing writes the difference into the stock ledger (reason
 * "Stocktake"). Rows never counted are deliberately left untouched.
 */
const StocktakesView: React.FC = () => {
  const { locations } = useActiveBranch();
  usePermissionsVersion();
  const canAdjust = canDo('adjustStock');

  const [sessions, setSessions] = useState<ApiStocktakeSession[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [startOpen, setStartOpen] = useState(false);
  const [startLocationId, setStartLocationId] = useState<number | ''>('');
  const [starting, setStarting] = useState(false);

  const [detail, setDetail] = useState<ApiStocktakeSession | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [acting, setActing] = useState(false);
  const [pendingComplete, setPendingComplete] = useState(false);
  const [pendingCancel, setPendingCancel] = useState(false);

  const load = useCallback(() => {
    setIsLoading(true);
    setError(null);
    fetchStocktakes()
      .then(({ stocktakes }) => setSessions(stocktakes))
      .catch((err: unknown) => {
        setSessions([]);
        setError(err instanceof Error ? err.message : 'Failed to load stocktakes');
      })
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const openSession = (session: ApiStocktakeSession) => {
    setDetail(session);
    const initial: Record<number, string> = {};
    for (const item of session.items ?? []) {
      initial[item.id] = item.counted_quantity !== null ? String(item.counted_quantity) : '';
    }
    setCounts(initial);
  };

  const handleOpenDetail = async (sessionId: number) => {
    setDetailLoading(true);
    setError(null);
    try {
      const { stocktake } = await fetchStocktake(sessionId);
      openSession(stocktake);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stocktake');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStart = async () => {
    if (startLocationId === '') { setError('Pick the branch to count'); return; }
    setStarting(true);
    setError(null);
    try {
      const { stocktake } = await startStocktake(Number(startLocationId));
      setFeedback(`Stocktake started for ${stocktake.location?.name ?? 'branch'} — ${stocktake.items_count} products to count.`);
      setStartOpen(false);
      load();
      openSession(stocktake);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start stocktake');
    } finally {
      setStarting(false);
    }
  };

  const dirtyItems = () => {
    if (!detail) return [];
    return (detail.items ?? [])
      .map((item) => ({ item, raw: counts[item.id] ?? '' }))
      .filter(({ item, raw }) => raw !== '' && Number(raw) !== item.counted_quantity)
      .map(({ item, raw }) => ({ item_id: item.id, counted_quantity: Number(raw) }));
  };

  const handleSaveCounts = async () => {
    if (!detail) return;
    const items = dirtyItems();
    if (items.length === 0) { setFeedback('No count changes to save.'); return; }
    setActing(true);
    setError(null);
    try {
      const { stocktake } = await saveStocktakeCounts(detail.id, items);
      setFeedback(`Saved ${items.length} count${items.length === 1 ? '' : 's'}.`);
      openSession(stocktake);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save counts');
    } finally {
      setActing(false);
    }
  };

  const handleComplete = async () => {
    if (!detail) return;
    setActing(true);
    setError(null);
    try {
      // Save any unsaved counts first so completion uses what's typed.
      const items = dirtyItems();
      if (items.length > 0) {
        await saveStocktakeCounts(detail.id, items);
      }
      const { stocktake } = await completeStocktake(detail.id);
      setFeedback(
        `Stocktake completed — ${stocktake.adjusted_items ?? 0} product${(stocktake.adjusted_items ?? 0) === 1 ? '' : 's'} adjusted to the counted quantities.`,
      );
      setPendingComplete(false);
      openSession(stocktake);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete stocktake');
      setPendingComplete(false);
    } finally {
      setActing(false);
    }
  };

  const handleCancel = async () => {
    if (!detail) return;
    setActing(true);
    try {
      const { stocktake } = await cancelStocktake(detail.id);
      setFeedback('Stocktake cancelled — no stock was changed.');
      setPendingCancel(false);
      openSession(stocktake);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel stocktake');
      setPendingCancel(false);
    } finally {
      setActing(false);
    }
  };

  const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  const editable = canAdjust && detail?.status === 'open';

  return (
    <div className="dashboard-page min-h-screen">
      <InventoryPageHeader
        title="Stocktakes"
        description="Count a branch's shelves and let the system correct itself to match."
      >
        {canAdjust && (
        <button
          type="button"
          onClick={() => { setStartLocationId(locations[0]?.id ?? ''); setStartOpen(true); }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[11px] font-medium text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Start stocktake
        </button>
        )}
      </InventoryPageHeader>

      {error && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button className="underline" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}
      {feedback && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{feedback}</span>
          <button className="underline" onClick={() => setFeedback(null)}>Dismiss</button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex justify-center py-14"><InlineLoader /></div>
        ) : sessions.length === 0 ? (
          <EmptyState message="No stocktakes yet." hint="Click 'Start stocktake' to count a branch." />
        ) : (
          <ul className="divide-y divide-gray-50">
            {sessions.map((s) => {
              const meta = STATUS_META[s.status];
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => void handleOpenDetail(s.id)}
                    className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left transition hover:bg-gray-50"
                  >
                    <span className="min-w-[160px] flex-1 text-sm font-medium text-gray-900" data-no-sentence-case="true">
                      {s.location?.name ?? 'Branch'}
                    </span>
                    <span className="text-xs text-gray-500">
                      {s.counted_items_count ?? 0}/{s.items_count} counted
                    </span>
                    <span className="text-xs text-gray-400">{formatDate(s.created_at)}</span>
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${meta.cls}`}>{meta.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Start dialog */}
      {startOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold text-gray-900">Start a stocktake</h2>
            <p className="mt-1 text-xs text-gray-500">
              The system snapshots what it expects at the branch. Counting doesn't change stock until you complete the stocktake.
            </p>
            <div className="mt-4">
              <label className={labelCls}>Branch<RequiredMark /></label>
              <select
                className={inputCls}
                value={startLocationId}
                onChange={(e) => setStartLocationId(e.target.value === '' ? '' : Number(e.target.value))}
              >
                <option value="">Select branch…</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              {locations.length === 0 && (
                <p className="mt-1 text-[11px] text-amber-600">No branches found — a stocktake counts one branch's shelves.</p>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStartOpen(false)}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={starting}
                onClick={() => void handleStart()}
                className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
              >
                {starting ? 'Starting…' : 'Start counting'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail dialog */}
      {(detailLoading || detail) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            {detailLoading || !detail ? (
              <div className="flex justify-center py-14"><InlineLoader /></div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-base font-semibold text-gray-900" data-no-sentence-case="true">
                    Stocktake · {detail.location?.name ?? 'Branch'}
                  </h2>
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_META[detail.status].cls}`}>
                    {STATUS_META[detail.status].label}
                  </span>
                  <span className="text-xs text-gray-500">
                    Started {formatDate(detail.created_at)}
                    {detail.completed_at ? ` · completed ${formatDate(detail.completed_at)}` : ''}
                  </span>
                </div>

                <div className="mt-4 overflow-hidden rounded-xl border border-gray-100">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-left text-[11px] uppercase tracking-wider text-gray-500">
                        <th className="px-3 py-2 font-medium">Product</th>
                        <th className="px-3 py-2 font-medium">Expected</th>
                        <th className="px-3 py-2 font-medium">Counted</th>
                        <th className="px-3 py-2 font-medium">Difference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {(detail.items ?? []).map((item) => {
                        const raw = counts[item.id] ?? '';
                        const counted = raw === '' ? null : Number(raw);
                        const variance = counted === null ? null : counted - item.expected_quantity;
                        return (
                          <tr key={item.id}>
                            <td className="px-3 py-2">
                              <span className="font-medium text-gray-900" data-no-sentence-case="true">
                                {item.product_name ?? 'Product'}{item.variant_name ? ` · ${item.variant_name}` : ''}
                              </span>
                              <span className="block font-mono text-[11px] text-gray-400">{item.sku ?? ''}</span>
                            </td>
                            <td className="px-3 py-2 text-gray-700">{item.expected_quantity}</td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                value={raw}
                                disabled={!editable}
                                onChange={(e) => setCounts((c) => ({ ...c, [item.id]: e.target.value }))}
                                placeholder="—"
                                className="w-24 rounded-lg border border-gray-300 px-2 py-1.5 text-sm disabled:bg-gray-50"
                                aria-label={`Counted quantity for ${item.sku ?? 'item'}`}
                              />
                            </td>
                            <td className={`px-3 py-2 font-medium ${variance === null || variance === 0 ? 'text-gray-400' : variance > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {variance === null ? '—' : variance > 0 ? `+${variance}` : variance}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {editable && (
                  <p className="mt-2 text-[11px] text-gray-400">
                    Leave a row blank to skip it — uncounted products are never adjusted. Completing sets each counted product's stock to the counted figure.
                  </p>
                )}

                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDetail(null)}
                    className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                  >
                    Close
                  </button>
                  {editable && (
                    <>
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => setPendingCancel(true)}
                        className="rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        Cancel stocktake
                      </button>
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => void handleSaveCounts()}
                        className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                      >
                        Save counts
                      </button>
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => setPendingComplete(true)}
                        className="rounded-lg bg-[#2548AB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e3d8f] disabled:opacity-50"
                      >
                        {acting ? 'Working…' : 'Complete stocktake'}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingComplete}
        title="Complete this stocktake?"
        message="Every counted product's stock at this branch is set to the counted figure, and the difference is written to the stock history as a Stocktake adjustment. Uncounted products stay as they are."
        confirmLabel="Complete stocktake"
        variant="primary"
        isBusy={acting}
        onConfirm={() => void handleComplete()}
        onCancel={() => setPendingComplete(false)}
      />
      <ConfirmDialog
        open={pendingCancel}
        title="Cancel this stocktake?"
        message="The counts entered so far are discarded and no stock changes."
        confirmLabel="Cancel stocktake"
        variant="danger"
        isBusy={acting}
        onConfirm={() => void handleCancel()}
        onCancel={() => setPendingCancel(false)}
      />
    </div>
  );
};

export default StocktakesView;
