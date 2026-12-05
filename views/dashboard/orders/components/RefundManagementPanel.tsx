import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRefund, fetchRefundsForOrder, updateRefundStatus, type Refund, type RefundStatus } from '../../../../services/refunds';
import RequiredMark from '../../../../components/common/RequiredMark';
import { formatOrderStamp } from '../../../../utils/date';
import { refundReasonLabel } from '../../../../utils/refundReason';
import { formatMoney } from '../../../../utils/money';
import { canDo } from '../../layout/permissions';

/*
 * Audit — Merchant refund panel
 *   Drop-in panel for the order detail modal. Shows every refund attached to
 *   an order (including ones customers raised through the public tracking
 *   page) and lets the merchant move status through the pipeline. Uses the
 *   same card tokens as other order detail sections.
 */

/**
 * Legal refund status transitions. The pipeline moves forward only:
 * a request is reviewed, then approved or rejected, and an approved
 * refund is finally marked refunded. `rejected` and `refunded` are
 * terminal — there is no path back to `pending`/`under_review`, which
 * is what the old "any status → any status" button grid allowed.
 */
const ALLOWED_TRANSITIONS: Record<RefundStatus, RefundStatus[]> = {
  pending: ['under_review', 'approved', 'rejected'],
  under_review: ['approved', 'rejected'],
  approved: ['refunded', 'rejected'],
  rejected: [],
  refunded: [],
};

/** Status changes that carry a customer-facing resolution note. */
const NOTE_STATUSES: RefundStatus[] = ['approved', 'rejected', 'refunded'];

const STATUS_STYLES: Record<RefundStatus, string> = {
  pending:      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700/50',
  under_review: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700/50',
  approved:     'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700/50',
  rejected:     'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-700/50',
  refunded:     'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-700/50',
};

interface Props {
  orderId: number;
  orderTotal?: number;
  /** ISO currency code for displayed refund amounts. Defaults to USD so the
   *  panel matches the rest of the currency-aware order-detail surface. */
  currency?: string;
  /** False until the order is delivered — the API only refunds delivered
   *  orders (no payment is confirmed before then). Existing requests stay
   *  reviewable either way. */
  canCreate?: boolean;
}

const RefundManagementPanel: React.FC<Props> = ({ orderId, orderTotal = 0, currency = 'USD', canCreate = true }) => {
  // Raising a request and deciding one are separate permissions: a manager
  // can file a refund that an admin then approves. The API enforces both.
  const mayCreate = canDo('createRefund');
  const mayDecide = canDo('decideRefund');
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  // Action errors (create / status change) — the backend message is
  // meaningful there (e.g. the remaining-refundable cap) so it renders
  // verbatim in the banner. Load failures get their own state so the body
  // can show a Retry affordance instead of a contradictory
  // "No refund requests" empty state under a red banner.
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newAmount, setNewAmount] = useState<string>(orderTotal.toFixed(2));
  const [newReason, setNewReason] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  // Pending status change awaiting a resolution note. Replaces the old
  // window.prompt — an inline form keeps the interaction inside the panel
  // chrome and lets us validate the transition before firing the request.
  const [pendingChange, setPendingChange] = useState<{ refund: Refund; next: RefundStatus } | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setRefunds(await fetchRefundsForOrder(orderId));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load refunds.');
    } finally {
      setIsLoading(false);
    }
  }, [orderId]);

  useEffect(() => { void load(); }, [load]);

  const activeRefund = useMemo(() => refunds.find((r) => ['pending', 'under_review', 'approved'].includes(r.status)) ?? null, [refunds]);

  // Money still refundable: the total less every refund that is not rejected
  // (a pending / approved request is already spoken for, a refunded one is
  // paid out). Rounded in cents so float noise can't leave a phantom 0.01.
  const reservedCents = useMemo(
    () => refunds.filter((r) => r.status !== 'rejected').reduce((s, r) => s + Math.round(r.amount * 100), 0),
    [refunds],
  );
  const refundedCents = useMemo(
    () => refunds.filter((r) => r.status === 'refunded').reduce((s, r) => s + Math.round(r.amount * 100), 0),
    [refunds],
  );
  const totalCents = Math.round(orderTotal * 100);
  const remainingCents = Math.max(0, totalCents - reservedCents);
  const nothingLeftToRefund = totalCents > 0 && remainingCents === 0;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReason.trim() || !newAmount) return;
    setError(null);
    try {
      await createRefund(orderId, {
        amount: Number(newAmount) || 0,
        reason: newReason.trim(),
        notes: newNotes.trim() || undefined,
        status: 'pending',
      });
      setShowCreate(false);
      setNewReason('');
      setNewNotes('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create refund.');
    }
  };

  // Guarded entry point. Status changes that carry a note open the inline
  // resolution form; the rest commit immediately. The transition is
  // re-validated against ALLOWED_TRANSITIONS before any request fires so a
  // stale button can't drive an illegal move (e.g. refunded → pending).
  const requestStatusChange = (refund: Refund, next: RefundStatus) => {
    if (!ALLOWED_TRANSITIONS[refund.status].includes(next)) return;
    if (NOTE_STATUSES.includes(next)) {
      setPendingChange({ refund, next });
      setResolutionNote(refund.resolution_notes ?? '');
    } else {
      void commitStatusChange(refund, next);
    }
  };

  const commitStatusChange = async (refund: Refund, next: RefundStatus, notes?: string) => {
    if (!ALLOWED_TRANSITIONS[refund.status].includes(next)) return;
    setBusyId(refund.id);
    setError(null);
    try {
      await updateRefundStatus(refund.id, next, notes);
      setPendingChange(null);
      setResolutionNote('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update refund.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
        <h3 className="text-[13px] font-bold text-gray-900 dark:text-gray-100">Refunds</h3>
        {/* Hidden while the list failed to load — we don't know whether an
            active refund exists, and a create would fail the same way. */}
        {canCreate && mayCreate && !activeRefund && !showCreate && !loadError && !nothingLeftToRefund && (
          <button
            onClick={() => { setNewAmount((remainingCents / 100).toFixed(2)); setShowCreate(true); }}
            className="text-[11px] font-semibold text-[#2548AB] dark:text-blue-300 hover:underline"
          >
            + New refund
          </button>
        )}
      </div>

      {/* Completed refunds change what the order is worth — say so once, here. */}
      {refundedCents > 0 && (
        <p className="px-5 pt-3 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
          Refunded {formatMoney(refundedCents / 100, currency)} · Net {formatMoney(Math.max(0, totalCents - refundedCents) / 100, currency)}
        </p>
      )}

      {error && (
        <div className="mx-5 mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700 dark:border-rose-700/50 dark:bg-rose-900/30 dark:text-rose-300">
          {error}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="px-5 py-4 space-y-3 border-b border-gray-100 dark:border-gray-800">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">Amount<RequiredMark /></label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={(remainingCents / 100).toFixed(2)}
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className="w-full px-3 py-2 text-[12px] bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] dark:focus:border-blue-400"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">Reason<RequiredMark /></label>
              <input
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                className="w-full px-3 py-2 text-[12px] bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] dark:focus:border-blue-400"
                placeholder="Short reason"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">Notes</label>
            <textarea
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 text-[12px] bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] dark:focus:border-blue-400"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-3 py-1.5 bg-[#2548AB] text-white text-[11px] font-semibold rounded-lg hover:bg-[#1e3d8f] dark:bg-blue-600 dark:hover:bg-blue-500">
              Create
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-[11px] font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="p-5">
        {isLoading && refunds.length === 0 ? (
          <p className="text-[12px] text-gray-400 dark:text-gray-500 text-center">Loading…</p>
        ) : loadError && refunds.length === 0 ? (
          <div className="text-center">
            <p className="text-[12px] text-rose-600 dark:text-rose-300">
              Couldn't load refunds for this order — {loadError}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-2 text-[11px] font-semibold text-[#2548AB] dark:text-blue-300 hover:underline"
            >
              Retry
            </button>
          </div>
        ) : refunds.length === 0 ? (
          <p className="text-[12px] text-gray-400 dark:text-gray-500 text-center">
            {canCreate
              ? 'No refund requests for this order yet.'
              : 'Refunds open once the order is delivered — no payment is confirmed before then.'}
          </p>
        ) : (
          <ul className="space-y-3">
            {refunds.map((r) => (
              <li key={r.id} className="border border-gray-100 dark:border-gray-800 rounded-lg p-3 bg-white dark:bg-gray-900/40">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[r.status]}`}>
                        {r.status.replace('_', ' ')}
                      </span>
                      <span className="text-[12px] font-bold text-gray-900 dark:text-gray-100 font-mono">{formatMoney(r.amount, currency)}</span>
                    </div>
                    <p className="text-[12px] text-gray-700 dark:text-gray-300 mt-1">{refundReasonLabel(r.reason)}</p>
                    {r.notes && <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">{r.notes}</p>}
                    {r.resolution_notes && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-1 italic">Resolution: {r.resolution_notes}</p>
                    )}
                    <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1">
                      {r.created_at ? formatOrderStamp(r.created_at) : ''}
                      {r.reviewed_at && ` · reviewed ${formatOrderStamp(r.reviewed_at)}`}
                    </p>
                  </div>
                </div>
                {pendingChange?.refund.id === r.id ? (
                  <div className="mt-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/60 p-3">
                    <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Resolution note for the customer (optional)
                    </label>
                    <textarea
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      rows={2}
                      autoFocus
                      className="w-full px-3 py-2 text-[12px] bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] dark:focus:border-blue-400"
                      placeholder="Shared with the customer on the tracking page"
                    />
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={() => { void commitStatusChange(pendingChange.refund, pendingChange.next, resolutionNote.trim() || undefined); }}
                        disabled={busyId === r.id}
                        className="px-3 py-1.5 bg-[#2548AB] text-white text-[11px] font-semibold rounded-lg hover:bg-[#1e3d8f] dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-50"
                      >
                        Mark {pendingChange.next.replace('_', ' ')}
                      </button>
                      <button
                        onClick={() => { setPendingChange(null); setResolutionNote(''); }}
                        disabled={busyId === r.id}
                        className="px-3 py-1.5 text-[11px] font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : ALLOWED_TRANSITIONS[r.status].length === 0 ? null : !mayDecide ? (
                  <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">
                    Waiting for an admin to decide this request.
                  </p>
                ) : (
                  <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                    {ALLOWED_TRANSITIONS[r.status].map((next) => (
                      <button
                        key={next}
                        onClick={() => requestStatusChange(r, next)}
                        disabled={busyId === r.id}
                        className={`text-[10px] font-semibold px-2 py-1 rounded-md border transition-colors disabled:opacity-50 ${STATUS_STYLES[next]} hover:opacity-80`}
                      >
                        Mark {next.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default RefundManagementPanel;
