import React, { useCallback, useEffect, useMemo, useState } from 'react';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import AdminSwitchRow from './components/AdminSwitchRow';
import { adminCan } from '../../services/platformAdmin';
import { refreshIntegrationVisibility } from '../../services/integrationVisibility';
import {
  fetchIntegrationSwitches,
  updateIntegrationSwitches,
  type IntegrationSwitchRow,
} from '../../services/platformConfig';

/**
 * Integration visibility: one switch per integration that is hidden because it
 * does not work yet. Labels and descriptions come from the API, which owns the
 * list. Switches save as you flip them, then the shared reader reloads so the
 * sidebar and public pages follow without a refresh.
 */
const AdminIntegrationVisibilityView: React.FC = () => {
  const [rows, setRows] = useState<IntegrationSwitchRow[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const canManage = adminCan('platform.settings.manage');

  const load = useCallback(async () => {
    setError('');
    try {
      setRows(await fetchIntegrationSwitches());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the switches.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (row: IntegrationSwitchRow, enabled: boolean) => {
    if (!rows) return;
    const previous = rows;
    setRows(rows.map((r) => (r.key === row.key ? { ...r, enabled } : r)));
    setBusy(true);
    setError('');
    try {
      setRows(await updateIntegrationSwitches({ [row.key]: enabled }));
      await refreshIntegrationVisibility();
      setNotice(`${row.label} is now ${enabled ? 'shown' : 'hidden'}.`);
    } catch (err) {
      setRows(previous);
      setError(err instanceof Error ? err.message : 'Could not save that switch.');
    } finally {
      setBusy(false);
    }
  };

  const groups = useMemo(() => {
    const map = new Map<string, IntegrationSwitchRow[]>();
    (rows ?? []).forEach((row) => map.set(row.group, [...(map.get(row.group) ?? []), row]));
    return Array.from(map.entries());
  }, [rows]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Platform"
        title="Integration visibility"
        description="Integrations that do not work yet are hidden from stores and from the public site, and a store cannot save or select a hidden one. Turn one on to show it again; nothing saved is ever deleted."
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
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[13px] font-medium text-red-800">
          {error}
        </div>
      )}

      {!rows && !error && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <InlineLoader message="Loading the switches…" />
        </div>
      )}

      {groups.map(([group, items]) => (
        <section key={group} className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">{group}</h3>
          {items.map((row) => (
            <AdminSwitchRow
              key={row.key}
              label={row.label}
              description={row.description}
              checked={row.enabled}
              disabled={busy || !canManage}
              onChange={(value) => void toggle(row, value)}
            />
          ))}
        </section>
      ))}
    </div>
  );
};

export default AdminIntegrationVisibilityView;
