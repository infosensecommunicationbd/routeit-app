import React, { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import RequiredMark from '../../components/common/RequiredMark';
import AdminPageHeader from './components/AdminPageHeader';
import { adminCan } from '../../services/platformAdmin';
import {
  createFeatureFlag,
  deleteFeatureFlag,
  fetchFeatureFlags,
  updateFeatureFlag,
  type FeatureFlagGroup,
  type FeatureFlagRow,
  type FlagScope,
} from '../../services/platformConfig';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

const SCOPE_STYLES: Record<string, string> = {
  all: 'bg-slate-100 text-slate-600',
  customer: 'bg-violet-50 text-violet-700',
  driver: 'bg-emerald-50 text-emerald-700',
  merchant: 'bg-blue-50 text-blue-700',
};

/** One flag row — global or a per-merchant override. */
const FlagRow: React.FC<{
  row: FeatureFlagRow;
  canManage: boolean;
  busy: boolean;
  onToggle: (row: FeatureFlagRow) => void;
  onDelete: (row: FeatureFlagRow) => void;
}> = ({ row, canManage, busy, onToggle, onDelete }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
    <div className="flex min-w-0 items-center gap-2">
      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${SCOPE_STYLES[row.scope] ?? SCOPE_STYLES.all}`}>
        {row.scope}
      </span>
      <span className="text-[12px] font-medium text-slate-700">
        {row.tenant_name ?? row.tenant_id ?? 'Global'}
      </span>
    </div>

    <div className="flex items-center gap-2">
      <span className={`text-[11px] font-bold uppercase tracking-wider ${row.enabled ? 'text-emerald-600' : 'text-slate-400'}`}>
        {row.enabled ? 'On' : 'Off'}
      </span>
      {canManage && (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => onToggle(row)}
            role="switch"
            aria-checked={row.enabled}
            aria-label={`Toggle ${row.name} for ${row.tenant_name ?? 'all merchants'}`}
            className={`relative h-5 w-9 shrink-0 rounded-full transition disabled:opacity-50 ${
              row.enabled ? 'bg-emerald-500' : 'bg-slate-300'
            }`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                row.enabled ? 'left-[18px]' : 'left-0.5'
              }`}
            />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDelete(row)}
            className="rounded px-1.5 py-1 text-[11px] font-semibold text-slate-400 transition hover:text-rose-600 disabled:opacity-50"
          >
            Remove
          </button>
        </>
      )}
    </div>
  </div>
);

const AdminFeatureFlagsView: React.FC = () => {
  const [groups, setGroups] = useState<FeatureFlagGroup[]>([]);
  const [scopes, setScopes] = useState<FlagScope[]>([]);
  const [merchants, setMerchants] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);

  // Create form
  const [name, setName] = useState('');
  const [scope, setScope] = useState<FlagScope>('all');
  const [tenantId, setTenantId] = useState('');
  const [description, setDescription] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [formError, setFormError] = useState('');

  const canManage = adminCan('platform.flags.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchFeatureFlags();
      setGroups(data.flags);
      setScopes(data.scopes);
      setMerchants(data.merchants);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load feature flags.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (row: FeatureFlagRow) => {
    setBusy(true);
    setError('');
    try {
      await updateFeatureFlag(row.id, { enabled: !row.enabled });
      await load();
      setNotice(`${row.name} ${!row.enabled ? 'enabled' : 'disabled'}${row.tenant_name ? ` for ${row.tenant_name}` : ' globally'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not toggle the flag.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: FeatureFlagRow) => {
    setBusy(true);
    setError('');
    try {
      await deleteFeatureFlag(row.id);
      await load();
      // Removing an override is not the same as switching it off — it falls
      // back to the global value. The message says which happened.
      setNotice(
        row.tenant_id
          ? `Override removed. ${row.tenant_name ?? row.tenant_id} now follows the global value.`
          : `${row.name} deleted.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the flag.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!/^[a-z0-9_]+$/.test(name.trim())) {
      setFormError('Use lowercase letters, numbers, and underscores only.');
      return;
    }

    setBusy(true);
    setFormError('');
    try {
      await createFeatureFlag({
        name: name.trim(),
        scope,
        tenant_id: tenantId || null,
        enabled,
        description: description.trim() || null,
      });
      await load();
      setCreating(false);
      setName('');
      setDescription('');
      setTenantId('');
      setEnabled(false);
      setNotice('Flag created.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create the flag.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Platform"
        title="Feature flags"
        description="Switches the mobile apps read at startup. A per-merchant override beats the global value, and a narrower scope beats a broader one."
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
              Create flag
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

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <InlineLoader message="Loading feature flags…" />
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <EmptyState
            message="No feature flags yet."
            hint="A flag with no row resolves to off. Create one to switch a feature on for everyone, or for one merchant at a time."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section key={group.name} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-mono text-[14px] font-bold text-slate-900">{group.name}</h3>
                  {(group.global?.[0]?.description || group.overrides[0]?.description) && (
                    <p className="mt-0.5 max-w-2xl text-[12px] text-slate-500">
                      {group.global?.[0]?.description ?? group.overrides[0]?.description}
                    </p>
                  )}
                </div>
                {group.overrides.length > 0 && (
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    {group.overrides.length} override{group.overrides.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-1.5">
                {(group.global ?? []).map((row) => (
                  <FlagRow key={row.id} row={row} canManage={canManage} busy={busy} onToggle={toggle} onDelete={remove} />
                ))}
                {group.overrides.map((row) => (
                  <FlagRow key={row.id} row={row} canManage={canManage} busy={busy} onToggle={toggle} onDelete={remove} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <ModalShell
        open={creating}
        title="Create a feature flag"
        subtitle="A global row sets the default; a merchant row overrides it for that merchant."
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
              form="flag-form"
              disabled={busy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {busy ? 'Creating…' : 'Create flag'}
            </button>
          </div>
        }
      >
        <form id="flag-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
              {formError}
            </p>
          )}

          <div>
            <label htmlFor="flag-name" className={labelClass}>
              Flag name<RequiredMark />
            </label>
            <input
              id="flag-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value.toLowerCase())}
              placeholder="new_checkout_flow"
              className={`${inputClass} font-mono`}
            />
            <p className="mt-1 text-[11px] text-slate-400">
              App code reads this exact key. Lowercase, numbers, underscores.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="flag-scope" className={labelClass}>
                Scope<RequiredMark />
              </label>
              <select id="flag-scope" required value={scope} onChange={(e) => setScope(e.target.value as FlagScope)} className={inputClass}>
                {scopes.map((option) => (
                  <option key={option} value={option}>
                    {option === 'all' ? 'All apps' : option}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="flag-tenant" className={labelClass}>
                Merchant
              </label>
              <select id="flag-tenant" value={tenantId} onChange={(e) => setTenantId(e.target.value)} className={inputClass}>
                <option value="">Global (all merchants)</option>
                {merchants.map((merchant) => (
                  <option key={merchant.id} value={merchant.id}>
                    {merchant.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="flag-description" className={labelClass}>
              What it controls
            </label>
            <input
              id="flag-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enables the rebuilt checkout in the customer app."
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Worth filling in — a flag outlives whoever created it.
            </p>
          </div>

          <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="rounded border-slate-300" />
            Enabled immediately
          </label>
        </form>
      </ModalShell>
    </div>
  );
};

export default AdminFeatureFlagsView;
