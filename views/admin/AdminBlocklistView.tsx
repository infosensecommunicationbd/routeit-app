import React, { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import RequiredMark from '../../components/common/RequiredMark';
import AdminPageHeader from './components/AdminPageHeader';
import { formatAdminDateTime } from './formatters';
import { adminCan } from '../../services/platformAdmin';
import {
  addBlock,
  fetchBlocklist,
  removeBlock,
  setBlockActive,
  type BlocklistRow,
  type BlockType,
} from '../../services/trustSafety';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

const TYPE_HINTS: Record<BlockType, string> = {
  email: 'One exact address.',
  domain: 'Every address at a domain — what actually stops a disposable-mailbox wave.',
  phone: 'One number. Formatting is ignored when matching.',
  ip: 'One address.',
};

const TYPE_PLACEHOLDERS: Record<BlockType, string> = {
  email: 'someone@example.com',
  domain: 'tempmail.io',
  phone: '+15551234567',
  ip: '203.0.113.9',
};

const formatDate = (iso: string | null): string => formatAdminDateTime(iso, 'Never');

const AdminBlocklistView: React.FC = () => {
  const [entries, setEntries] = useState<BlocklistRow[]>([]);
  const [types, setTypes] = useState<BlockType[]>(['email', 'domain', 'phone', 'ip']);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<BlocklistRow | null>(null);

  // Create form
  const [type, setType] = useState<BlockType>('email');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [formError, setFormError] = useState('');

  const canManage = adminCan('platform.merchants.suspend');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchBlocklist();
      setEntries(data.entries);
      setTypes(data.types);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the blocklist.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!value.trim()) {
      setFormError('Enter the value to block.');
      return;
    }
    if (!reason.trim()) {
      setFormError('Say why — a block with no reason is one nobody can safely remove later.');
      return;
    }

    setBusy(true);
    setFormError('');
    try {
      await addBlock({
        type,
        value: value.trim(),
        reason: reason.trim(),
        expires_at: expiresAt || null,
      });
      await load();
      setCreating(false);
      setValue('');
      setReason('');
      setExpiresAt('');
      setNotice('Added to the blocklist.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add the block.');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (entry: BlocklistRow) => {
    setBusy(true);
    try {
      await setBlockActive(entry.id, !entry.is_active);
      await load();
      setNotice(`${entry.value} ${!entry.is_active ? 're-enabled' : 'disabled'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the entry.');
    } finally {
      setBusy(false);
    }
  };

  const runRemove = async () => {
    if (!removeTarget) return;
    setBusy(true);
    try {
      await removeBlock(removeTarget.id);
      await load();
      setNotice(`${removeTarget.value} unblocked.`);
      setRemoveTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the entry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operations"
        title="Blocklist"
        description="Identifiers refused at signup, across the merchant, customer, and driver signup paths."
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setCreating(true);
              }}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
            >
              Add block
            </button>
          ) : undefined
        }
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-[12px] font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8">
            <InlineLoader message="Loading the blocklist…" />
          </div>
        ) : entries.length === 0 ? (
          <div className="p-8">
            <EmptyState
              message="Nothing is blocked."
              hint="Block an email, a whole domain, a phone number, or an IP. Domain blocks are the ones that stop a disposable-mailbox signup wave."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Value</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Reason</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Blocked</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Expires</th>
                  {canManage && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <span className="font-mono text-[13px] font-semibold text-slate-900">{entry.value}</span>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{entry.type}</div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-slate-600">{entry.reason}</td>
                    <td className="px-4 py-3">
                      {/* `in_force` and `is_active` differ once a rule expires —
                          showing only one would make an expired rule look live. */}
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          entry.in_force
                            ? 'bg-rose-50 text-rose-700'
                            : entry.is_active
                              ? 'bg-slate-100 text-slate-500'
                              : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        {entry.in_force ? 'Blocking' : entry.is_active ? 'Expired' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-700">
                      {entry.hit_count}
                      {entry.last_hit_at && (
                        <div className="text-[10px] text-slate-400">last {formatDate(entry.last_hit_at)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-[12px] text-slate-500">{formatDate(entry.expires_at)}</td>
                    {canManage && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggle(entry)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
                          >
                            {entry.is_active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setRemoveTarget(entry)}
                            className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 transition hover:border-rose-400 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ModalShell
        open={creating}
        title="Block an identifier"
        subtitle="Checked on every signup path — merchant, customer, and driver."
        isBusy={busy}
        onClose={() => setCreating(false)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              disabled={busy}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="block-form"
              disabled={busy}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-rose-700 disabled:opacity-50"
            >
              {busy ? 'Adding…' : 'Add block'}
            </button>
          </div>
        }
      >
        <form id="block-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
              {formError}
            </p>
          )}

          <div>
            <label htmlFor="block-type" className={labelClass}>
              What to block<RequiredMark />
            </label>
            <select id="block-type" required value={type} onChange={(e) => setType(e.target.value as BlockType)} className={inputClass}>
              {types.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-400">{TYPE_HINTS[type]}</p>
          </div>

          <div>
            <label htmlFor="block-value" className={labelClass}>
              Value<RequiredMark />
            </label>
            <input
              id="block-value"
              type="text"
              required
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={TYPE_PLACEHOLDERS[type]}
              className={`${inputClass} font-mono`}
            />
          </div>

          <div>
            <label htmlFor="block-reason" className={labelClass}>
              Reason<RequiredMark />
            </label>
            <textarea
              id="block-reason"
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Fraudulent signups from this domain on 6 Sep."
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Whoever reviews this in six months needs to know whether it can come off.
            </p>
          </div>

          <div>
            <label htmlFor="block-expires" className={labelClass}>
              Expires
            </label>
            <input
              id="block-expires"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Blank blocks permanently. A temporary block for a burst releases itself.
            </p>
          </div>
        </form>
      </ModalShell>

      <ConfirmDialog
        open={removeTarget !== null}
        title={removeTarget ? `Unblock ${removeTarget.value}?` : ''}
        message="Signups with this identifier will be accepted again. To keep the record but stop enforcing it, disable the entry instead."
        confirmLabel="Remove block"
        variant="danger"
        isBusy={busy}
        onConfirm={() => void runRemove()}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
};

export default AdminBlocklistView;
