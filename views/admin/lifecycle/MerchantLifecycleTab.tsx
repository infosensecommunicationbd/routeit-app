import React, { useCallback, useEffect, useState } from 'react';
import InlineLoader from '../../../components/common/InlineLoader';
import ModalShell from '../../../components/common/ModalShell';
import RequiredMark from '../../../components/common/RequiredMark';
import { adminCan } from '../../../services/platformAdmin';
import { formatAdminDateTime } from '../formatters';
import {
  deleteMerchant,
  endImpersonation,
  fetchDeletionPreview,
  impersonationHandoffUrl,
  reactivateMerchant,
  startImpersonation,
  suspendMerchant,
  updateMerchantAccount,
  type DeletionPreview,
  type ImpersonationSession,
  type MerchantLifecycleRecord,
} from '../../../services/merchantLifecycle';

const inputClass =
  'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

/**
 * The dangerous half of merchant management, kept on its own tab.
 *
 * Suspension, deletion, and impersonation live together and away from the
 * everyday edit fields deliberately — these are the actions where an
 * accidental click has consequences a merchant notices.
 */
const MerchantLifecycleTab: React.FC<{
  merchantId: string;
  merchantName: string;
  isActive: boolean;
  onChanged?: (merchant: MerchantLifecycleRecord) => void;
}> = ({ merchantId, merchantName, isActive, onChanged }) => {
  const [suspended, setSuspended] = useState(!isActive);
  const [record, setRecord] = useState<MerchantLifecycleRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Suspend
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [graceDays, setGraceDays] = useState('14');

  // Delete
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [preview, setPreview] = useState<DeletionPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmation, setConfirmation] = useState('');

  // Impersonation
  const [session, setSession] = useState<ImpersonationSession | null>(null);

  // Account
  const [notes, setNotes] = useState('');
  const [notesDirty, setNotesDirty] = useState(false);

  const canSuspend = adminCan('platform.merchants.suspend');
  const canImpersonate = adminCan('platform.merchants.impersonate');
  const canManage = adminCan('platform.merchants.manage');

  const apply = useCallback(
    (merchant: MerchantLifecycleRecord) => {
      setRecord(merchant);
      setSuspended(!merchant.is_active);
      setNotes(merchant.internal_notes ?? '');
      setNotesDirty(false);
      onChanged?.(merchant);
    },
    [onChanged],
  );

  const openDelete = async () => {
    setDeleteOpen(true);
    setConfirmation('');
    setPreviewLoading(true);
    setError('');
    try {
      setPreview(await fetchDeletionPreview(merchantId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the deletion preview.');
      setDeleteOpen(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const runSuspend = async () => {
    if (!reason.trim()) {
      setError('Give a reason — it is recorded and shown to the merchant.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      apply(await suspendMerchant(merchantId, reason.trim(), graceDays.trim() === '' ? null : Number(graceDays)));
      setSuspendOpen(false);
      setReason('');
      setNotice(`${merchantName} suspended.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not suspend.');
    } finally {
      setBusy(false);
    }
  };

  const runReactivate = async () => {
    setBusy(true);
    setError('');
    try {
      apply(await reactivateMerchant(merchantId));
      setNotice(`${merchantName} reactivated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reactivate.');
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async () => {
    setBusy(true);
    setError('');
    try {
      await deleteMerchant(merchantId, confirmation.trim());
      setDeleteOpen(false);
      setNotice(`${merchantName} deleted.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete.');
    } finally {
      setBusy(false);
    }
  };

  const runImpersonate = async (mode: 'read' | 'write') => {
    setBusy(true);
    setError('');
    try {
      setSession(await startImpersonation(merchantId, mode));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the session.');
    } finally {
      setBusy(false);
    }
  };

  const stopImpersonating = async () => {
    setBusy(true);
    try {
      await endImpersonation(merchantId);
      setSession(null);
      setNotice('Support session ended.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not end the session.');
    } finally {
      setBusy(false);
    }
  };

  const saveNotes = async () => {
    setBusy(true);
    setError('');
    try {
      apply(await updateMerchantAccount(merchantId, { internal_notes: notes.trim() || null }));
      setNotice('Notes saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save notes.');
    } finally {
      setBusy(false);
    }
  };

  // Sessions expire on their own; drop the handoff card when it lapses so the
  // console never offers a link that no longer works.
  useEffect(() => {
    if (!session) return;
    const remaining = new Date(session.expires_at).getTime() - Date.now();
    if (remaining <= 0) {
      setSession(null);
      return;
    }
    const timer = setTimeout(() => setSession(null), remaining);
    return () => clearTimeout(timer);
  }, [session]);

  return (
    <div className="space-y-4">
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* ---- Status ---- */}
      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <p className="text-[10px] font-semibold tracking-wider text-gray-400">Status</p>
        <p className="mt-1 text-lg font-bold text-gray-900">{suspended ? 'Suspended' : 'Active'}</p>

        {record?.suspension_reason && (
          <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2">
            <p className="text-[11px] font-semibold text-amber-900">{record.suspension_reason}</p>
            <p className="mt-0.5 text-[10px] text-amber-700">
              Suspended {formatDate(record.suspended_at)}
              {record.grace_ends_at && ` · read access until ${formatDate(record.grace_ends_at)}`}
            </p>
          </div>
        )}

        {canSuspend && (
          <div className="mt-3 flex gap-2">
            {suspended ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runReactivate()}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                Reactivate
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => setSuspendOpen(true)}
                className="rounded-lg border border-amber-300 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 transition hover:border-amber-500 disabled:opacity-50"
              >
                Suspend
              </button>
            )}
          </div>
        )}
      </div>

      {/* ---- Impersonation ---- */}
      {canImpersonate && (
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-[10px] font-semibold tracking-wider text-gray-400">Support session</p>
          <p className="mt-1 text-[12px] leading-relaxed text-gray-600">
            Sign in to this merchant's dashboard to reproduce a problem. Read-only by default; every session is
            recorded against you and expires on its own.
          </p>

          {session ? (
            <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
              <p className="text-[12px] font-semibold text-blue-900">
                {session.read_only ? 'Read-only' : 'Write'} session active as {session.owner.email}
              </p>
              <p className="mt-0.5 text-[11px] text-blue-700">Expires {formatDate(session.expires_at)}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href={impersonationHandoffUrl(session)}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white transition hover:bg-blue-700"
                >
                  Open dashboard
                </a>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void stopImpersonating()}
                  className="rounded-lg border border-blue-300 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700 transition hover:border-blue-500 disabled:opacity-50"
                >
                  End session
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void runImpersonate('read')}
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-600 transition hover:border-gray-400 hover:text-gray-900 disabled:opacity-50"
              >
                Start read-only session
              </button>
              {canManage && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runImpersonate('write')}
                  className="rounded-lg border border-amber-300 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 transition hover:border-amber-500 disabled:opacity-50"
                >
                  Start write session
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ---- Internal notes ---- */}
      {canManage && (
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-[10px] font-semibold tracking-wider text-gray-400">Internal notes</p>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setNotesDirty(true);
            }}
            placeholder="Contract terms, escalation history, anything the next admin needs."
            aria-label="Internal notes"
            className={`${inputClass} mt-2`}
          />
          {notesDirty && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void saveNotes()}
              className="mt-2 rounded-lg bg-gray-900 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white transition hover:bg-gray-700 disabled:opacity-50"
            >
              Save notes
            </button>
          )}
          <p className="mt-1.5 text-[10px] text-gray-400">Never shown to the merchant.</p>
        </div>
      )}

      {/* ---- Danger zone ---- */}
      {canSuspend && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4">
          <p className="text-[10px] font-semibold tracking-wider text-rose-600">Danger zone</p>
          <p className="mt-1 text-[12px] leading-relaxed text-rose-800">
            Deleting removes every order, driver, customer, and setting belonging to this merchant, and drops their
            database. It cannot be undone.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void openDelete()}
            className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white transition hover:bg-rose-700 disabled:opacity-50"
          >
            Delete merchant
          </button>
        </div>
      )}

      {/* ---- Suspend dialog ---- */}
      <ModalShell
        open={suspendOpen}
        title={`Suspend ${merchantName}?`}
        subtitle="They cannot sign in, and the reason is recorded against the account."
        isBusy={busy}
        onClose={() => setSuspendOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSuspendOpen(false)}
              disabled={busy}
              className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-600 transition hover:border-gray-400 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void runSuspend()}
              disabled={busy}
              className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-amber-700 disabled:opacity-50"
            >
              Suspend
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="suspend-reason" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Reason<RequiredMark />
            </label>
            <textarea
              id="suspend-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Non-payment after three reminders."
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="suspend-grace" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Grace period (days)
            </label>
            <input
              id="suspend-grace"
              type="number"
              min="0"
              max="90"
              value={graceDays}
              onChange={(e) => setGraceDays(e.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-gray-400">
              Leave blank for the suspension to bite immediately.
            </p>
          </div>
        </div>
      </ModalShell>

      {/* ---- Delete dialog ---- */}
      <ModalShell
        open={deleteOpen}
        title={`Delete ${merchantName}?`}
        subtitle="This cannot be undone."
        maxWidthClass="max-w-lg"
        isBusy={busy}
        onClose={() => setDeleteOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              disabled={busy}
              className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-600 transition hover:border-gray-400 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void runDelete()}
              // The typed confirmation is the gate. A dialog you can click
              // through without reading is not a confirmation.
              disabled={busy || confirmation.trim() !== (preview?.confirmation_phrase ?? merchantName)}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Delete permanently
            </button>
          </div>
        }
      >
        {previewLoading ? (
          <InlineLoader message="Counting what would be deleted…" />
        ) : preview ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
              <p className="text-[13px] font-semibold text-rose-900">
                {preview.total.toLocaleString()} row{preview.total === 1 ? '' : 's'} will be destroyed
              </p>
              {preview.tables.length > 0 && (
                <ul className="mt-2 max-h-40 space-y-0.5 overflow-y-auto">
                  {preview.tables.map((row) => (
                    <li key={row.table} className="flex justify-between font-mono text-[11px] text-rose-700">
                      <span>{row.table}</span>
                      <span className="tabular-nums">{row.rows.toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label htmlFor="delete-confirm" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Type <span className="font-mono text-gray-900">{preview.confirmation_phrase}</span> to confirm
              </label>
              <input
                id="delete-confirm"
                type="text"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                autoComplete="off"
                className={inputClass}
              />
            </div>
          </div>
        ) : null}
      </ModalShell>
    </div>
  );
};

export default MerchantLifecycleTab;
