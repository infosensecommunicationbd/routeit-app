import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ToggleSwitch from '../../components/common/ToggleSwitch';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import {
  adminVerifyDomain,
  domainStatusMeta,
  fetchAdminDomains,
  fetchAdminWhitelabel,
  setDomainActive,
  setMerchantWhitelabel,
  type AdminCustomDomain,
  type AdminWhitelabelMerchant,
} from '../../services/whitelabel';

type Tab = 'merchants' | 'domains';

/**
 * Platform admin -> White-label.
 *
 * Two decisions only the platform makes:
 *
 *   Who may white-label. The plan decides; the switch here is a manual grant
 *   on top of it. A merchant whose plan includes white-label shows as on with
 *   an "Included in plan" badge, and the switch cannot take that away — only
 *   a plan change can.
 *
 *   Whether a verified domain goes live. Verification proves the merchant owns
 *   the hostname — it says nothing about whether a TLS certificate exists for
 *   it, which on AWS is issued separately. Switching a domain on before the
 *   certificate is ready gives that merchant's customers a browser security
 *   warning, so it is a deliberate human step rather than an automatic
 *   consequence of verification.
 */
const AdminWhitelabelView: React.FC = () => {
  const [tab, setTab] = useState<Tab>('merchants');

  const [merchants, setMerchants] = useState<AdminWhitelabelMerchant[]>([]);
  const [domains, setDomains] = useState<AdminCustomDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const [search, setSearch] = useState('');

  const [pendingGrant, setPendingGrant] = useState<{ merchant: AdminWhitelabelMerchant; enabled: boolean } | null>(null);
  const [pendingActivation, setPendingActivation] = useState<{ domain: AdminCustomDomain; active: boolean } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overview, domainList] = await Promise.all([fetchAdminWhitelabel(), fetchAdminDomains()]);
      setMerchants(overview.merchants);
      setDomains(domainList.domains);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load white-label settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const confirmGrant = async () => {
    if (!pendingGrant) return;
    const { merchant, enabled } = pendingGrant;
    setPendingGrant(null);
    setBusyId(merchant.tenant_id);
    try {
      // Take the effective state from the response: removing the override on
      // a merchant whose plan includes white-label leaves them enabled.
      const result = await setMerchantWhitelabel(merchant.tenant_id, enabled);
      setMerchants((prev) =>
        prev.map((m) => (m.tenant_id === merchant.tenant_id
          ? { ...m, enabled: result.enabled, source: result.source, override: result.override }
          : m)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update that merchant');
    } finally {
      setBusyId(null);
    }
  };

  const confirmActivation = async () => {
    if (!pendingActivation) return;
    const { domain, active } = pendingActivation;
    setPendingActivation(null);
    setBusyId(domain.id);
    try {
      const { domain: updated } = await setDomainActive(domain.id, active);
      setDomains((prev) => prev.map((d) => (d.id === domain.id ? { ...d, ...updated } : d)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change that domain');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerify = async (domain: AdminCustomDomain) => {
    setBusyId(domain.id);
    try {
      const { domain: updated } = await adminVerifyDomain(domain.id);
      setDomains((prev) => prev.map((d) => (d.id === domain.id ? { ...d, ...updated } : d)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification check failed');
    } finally {
      setBusyId(null);
    }
  };

  const visibleMerchants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return merchants;
    return merchants.filter(
      (m) => m.name.toLowerCase().includes(q) || (m.code ?? '').toLowerCase().includes(q),
    );
  }, [merchants, search]);

  // Domains needing a decision surface first — that is the whole job of this
  // screen, and a long list of live ones should not bury them.
  const sortedDomains = useMemo(() => {
    const rank: Record<string, number> = { verified: 0, pending: 1, failed: 2, active: 3 };
    return [...domains].sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9));
  }, [domains]);

  const awaitingDecision = domains.filter((d) => d.status === 'verified').length;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">White-label</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Decide which merchants may brand their portal, and which of their domains go live
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
      )}

      <div className="flex items-center gap-1 border-b border-gray-200">
        {(['merchants', 'domains'] as Tab[]).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 text-xs font-semibold border-b-2 -mb-px ${
              tab === id
                ? 'border-[#2548AB] text-[#2548AB]'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {id === 'merchants' ? 'Merchants' : 'Domains'}
            {id === 'domains' && awaitingDecision > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px]">
                {awaitingDecision}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6 text-center">
          <p className="text-sm text-gray-500">Loading…</p>
        </div>
      ) : tab === 'merchants' ? (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-100">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchants…"
              className="w-full max-w-xs px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                  <th className="text-left font-semibold px-4 py-2">Merchant</th>
                  <th className="text-left font-semibold px-4 py-2">Subdomain</th>
                  <th className="text-left font-semibold px-4 py-2">Their domains</th>
                  <th className="text-right font-semibold px-4 py-2">White-label</th>
                </tr>
              </thead>
              <tbody>
                {visibleMerchants.map((m) => (
                  <tr key={m.tenant_id} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-3">
                      <span className="font-semibold text-gray-900">{m.name}</span>
                      {m.code && <span className="ml-2 text-[11px] text-gray-400">{m.code}</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{m.domain ?? '—'}</td>
                    <td className="px-4 py-3">
                      {m.domains.length === 0 ? (
                        <span className="text-xs text-gray-400">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {m.domains.map((d) => (
                            <span
                              key={d.id}
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${domainStatusMeta(d.status).cls}`}
                              title={`${d.hostname} — ${domainStatusMeta(d.status).label}`}
                            >
                              {d.hostname}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {m.enabled && m.source === 'plan' && (
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700"
                            title="Their plan includes white-labelling. The switch only adds or removes a manual grant on top."
                          >
                            Included in plan
                          </span>
                        )}
                        <ToggleSwitch
                          checked={m.override}
                          disabled={busyId === m.tenant_id}
                          onChange={(v: boolean) => setPendingGrant({ merchant: m, enabled: v })}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
                {visibleMerchants.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-gray-400">
                      No merchants match that search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedDomains.length === 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-6 text-center">
              <p className="text-sm text-gray-400">No merchant has added a domain yet.</p>
            </div>
          )}

          {sortedDomains.map((domain) => {
            const meta = domainStatusMeta(domain.status);
            return (
              <div key={domain.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gray-900">{domain.hostname}</span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{domain.merchant_name ?? domain.tenant_id}</p>
                    {domain.last_error && <p className="text-[11px] text-amber-700 mt-1">{domain.last_error}</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleVerify(domain)}
                      disabled={busyId === domain.id}
                      className="px-3 py-1.5 text-[11px] font-semibold text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                    >
                      Re-check DNS
                    </button>

                    {domain.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => setPendingActivation({ domain, active: false })}
                        disabled={busyId === domain.id}
                        className="px-3 py-1.5 text-[11px] font-semibold text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-50 disabled:opacity-50"
                      >
                        Take offline
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingActivation({ domain, active: true })}
                        disabled={busyId === domain.id || domain.status === 'pending'}
                        title={
                          domain.status === 'pending'
                            ? 'The merchant has not proven they own this domain yet.'
                            : undefined
                        }
                        className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3a8a] disabled:opacity-40"
                      >
                        Go live
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!pendingGrant}
        variant={pendingGrant?.enabled ? 'primary' : 'danger'}
        title={
          pendingGrant
            ? pendingGrant.enabled
              ? `Enable white-labelling for ${pendingGrant.merchant.name}?`
              : `Disable white-labelling for ${pendingGrant.merchant.name}?`
            : ''
        }
        message={
          pendingGrant?.enabled
            ? 'Their saved branding is applied across their portal and emails, and they can add their own domain.'
            : pendingGrant?.merchant.source === 'plan'
              ? 'This only removes the manual grant. Their plan still includes white-labelling, so their branding stays applied — change their plan to revoke it.'
              : 'Their portal reverts to Routeit branding. Nothing they configured is deleted — re-enabling restores it.'
        }
        confirmLabel={pendingGrant?.enabled ? 'Enable' : 'Remove grant'}
        onConfirm={confirmGrant}
        onCancel={() => setPendingGrant(null)}
      />

      <ConfirmDialog
        open={!!pendingActivation}
        variant={pendingActivation?.active ? 'primary' : 'danger'}
        title={
          pendingActivation
            ? pendingActivation.active
              ? `Put ${pendingActivation.domain.hostname} live?`
              : `Take ${pendingActivation.domain.hostname} offline?`
            : ''
        }
        message={
          pendingActivation?.active
            ? 'Requests to this domain will resolve to this merchant. Only do this once a TLS certificate covering the hostname is in place — otherwise their customers get a browser security warning.'
            : 'The domain stops resolving. Anyone using it will no longer reach this merchant.'
        }
        confirmLabel={pendingActivation?.active ? 'Go live' : 'Take offline'}
        onConfirm={confirmActivation}
        onCancel={() => setPendingActivation(null)}
      />
    </div>
  );
};

export default AdminWhitelabelView;
