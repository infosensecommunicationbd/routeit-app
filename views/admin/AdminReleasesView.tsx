import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import AdminPageHeader from './components/AdminPageHeader';
import { formatAdminDateTime } from './formatters';
import { adminCan } from '../../services/platformAdmin';
import {
  fetchReleases,
  formatBytes,
  updateRelease,
  updateUpdatePolicy,
  type AppReleaseRow,
  type ReleasesPayload,
  type UpdatePolicy,
} from '../../services/platformConfig';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso);

/** The editable copy of a policy's recorded Google Play release. */
interface StoreDraft {
  version_name: string;
  version_code: string;
  store_url: string;
  release_notes: string;
}

const storeDraftOf = (policy: UpdatePolicy): StoreDraft => ({
  version_name: policy.store_version_name ?? '',
  version_code: policy.store_version_code === null ? '' : String(policy.store_version_code),
  store_url: policy.store_url ?? '',
  release_notes: policy.store_release_notes ?? '',
});

const EMPTY_STORE_DRAFT: StoreDraft = { version_name: '', version_code: '', store_url: '', release_notes: '' };

const STORE_INPUT_CLASS =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:opacity-60';

const AdminReleasesView: React.FC = () => {
  const [data, setData] = useState<ReleasesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [withdrawTarget, setWithdrawTarget] = useState<AppReleaseRow | null>(null);
  const [floorDrafts, setFloorDrafts] = useState<Record<string, string>>({});
  const [storeDrafts, setStoreDrafts] = useState<Record<string, StoreDraft>>({});

  const canManage = adminCan('platform.releases.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await fetchReleases();
      setData(payload);
      setFloorDrafts(
        Object.fromEntries(
          payload.policies.map((policy) => [
            policy.app,
            policy.min_supported_version_code === null ? '' : String(policy.min_supported_version_code),
          ]),
        ),
      );
      setStoreDrafts(Object.fromEntries(payload.policies.map((policy) => [policy.app, storeDraftOf(policy)])));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load releases.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const byApp = useMemo(() => {
    const map = new Map<string, AppReleaseRow[]>();
    for (const release of data?.releases ?? []) {
      const list = map.get(release.app) ?? [];
      list.push(release);
      map.set(release.app, list);
    }
    return Array.from(map.entries());
  }, [data]);

  const setPublished = async (release: AppReleaseRow, published: boolean) => {
    setBusy(true);
    setError('');
    try {
      await updateRelease(release.id, { is_published: published });
      await load();
      setNotice(
        published
          ? `${release.app} ${release.version_name} published.`
          : `${release.app} ${release.version_name} withdrawn — the apps will stop being offered it.`,
      );
      setWithdrawTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the release.');
    } finally {
      setBusy(false);
    }
  };

  const saveFloor = async (policy: UpdatePolicy) => {
    const raw = floorDrafts[policy.app] ?? '';
    setBusy(true);
    setError('');
    try {
      await updateUpdatePolicy(policy.app, {
        // Blank means no floor: nobody is forced to update. Zero would mean
        // "force everyone", which is never what clearing a field intends.
        min_supported_version_code: raw.trim() === '' ? null : Number(raw),
      });
      await load();
      setNotice(
        raw.trim() === ''
          ? `Forced updates turned off for ${policy.app}.`
          : `${policy.app} builds below ${raw} will now be forced to update.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the update policy.');
    } finally {
      setBusy(false);
    }
  };

  const editStore = (app: string, patch: Partial<StoreDraft>) =>
    setStoreDrafts((prev) => ({ ...prev, [app]: { ...(prev[app] ?? EMPTY_STORE_DRAFT), ...patch } }));

  /** Record what is rolled out on Google Play. The store builds compare their
   *  build number against this and prompt to update via the listing. */
  const saveStoreRelease = async (policy: UpdatePolicy) => {
    const draft = storeDrafts[policy.app] ?? EMPTY_STORE_DRAFT;
    const code = draft.version_code.trim();
    const name = draft.version_name.trim();
    if ((code === '') !== (name === '')) {
      setError('Enter both the version name and the build number, or clear both.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await updateUpdatePolicy(policy.app, {
        store_version_name: name === '' ? null : name,
        store_version_code: code === '' ? null : Number(code),
        store_url: draft.store_url.trim() === '' ? null : draft.store_url.trim(),
        store_release_notes: draft.release_notes.trim() === '' ? null : draft.release_notes.trim(),
      });
      await load();
      setNotice(
        code === ''
          ? `Cleared the recorded Google Play release for ${policy.app}.`
          : `${policy.app} builds older than ${code} will now be prompted to update from Google Play.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the store release.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Platform"
        title="App releases"
        description="Builds published to the mobile apps, what is live on Google Play, and the version below which an app forces an update. Uploading is still done by the post-build script."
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

      {/* Forced-update floors. Previously static config, so raising one meant
          an env edit and a deploy. */}
      {data && data.policies.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Forced updates</h3>
          <p className="mt-0.5 text-[12px] text-slate-500">
            Builds below this number refuse to run until updated. Leave blank so nobody is forced.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {data.policies.map((policy) => (
              <div key={policy.app} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <p className="text-[12px] font-bold uppercase tracking-wider text-slate-600">{policy.app}</p>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={floorDrafts[policy.app] ?? ''}
                    onChange={(e) => setFloorDrafts((prev) => ({ ...prev, [policy.app]: e.target.value }))}
                    disabled={!canManage}
                    placeholder="No floor"
                    aria-label={`Minimum supported build for ${policy.app}`}
                    className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[13px] tabular-nums text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:opacity-60"
                  />
                  {canManage && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void saveFloor(policy)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-50"
                    >
                      Save
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* What is live on Google Play. The Play Console upload is manual, so
          the admin records the rolled-out build here; store builds older than
          it show an "Update available" prompt that opens the listing (Google
          Play's own in-app update check runs first where it is available). */}
      {data && data.policies.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Google Play releases</h3>
          <p className="mt-0.5 text-[12px] text-slate-500">
            After a Play Console rollout, record the build here. Store builds older than it prompt to update and open the listing; builds below the forced-update floor above must update before they can continue.
          </p>

          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {data.policies.map((policy) => {
              const draft = storeDrafts[policy.app] ?? EMPTY_STORE_DRAFT;
              return (
                <div key={policy.app} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px] font-bold uppercase tracking-wider text-slate-600">{policy.app}</p>
                    <span className="text-[11px] text-slate-500">
                      {policy.store_version_code === null
                        ? 'Nothing recorded yet'
                        : `Live: ${policy.store_version_name ?? '?'} (build ${policy.store_version_code})`}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="text-[11px] font-semibold text-slate-500">
                      Version name
                      <input
                        type="text"
                        value={draft.version_name}
                        onChange={(e) => editStore(policy.app, { version_name: e.target.value })}
                        disabled={!canManage}
                        placeholder="1.3.4"
                        className={STORE_INPUT_CLASS}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-slate-500">
                      Build number
                      <input
                        type="number"
                        min="0"
                        value={draft.version_code}
                        onChange={(e) => editStore(policy.app, { version_code: e.target.value })}
                        disabled={!canManage}
                        placeholder="10"
                        className={`${STORE_INPUT_CLASS} tabular-nums`}
                      />
                    </label>
                  </div>
                  <label className="mt-2 block text-[11px] font-semibold text-slate-500">
                    Store listing URL
                    <input
                      type="url"
                      value={draft.store_url}
                      onChange={(e) => editStore(policy.app, { store_url: e.target.value })}
                      disabled={!canManage}
                      placeholder={policy.store_url_default ?? 'https://play.google.com/store/apps/details?id=…'}
                      className={STORE_INPUT_CLASS}
                    />
                  </label>
                  <label className="mt-2 block text-[11px] font-semibold text-slate-500">
                    What's new
                    <textarea
                      rows={2}
                      value={draft.release_notes}
                      onChange={(e) => editStore(policy.app, { release_notes: e.target.value })}
                      disabled={!canManage}
                      placeholder="Shown in the update prompt."
                      className={STORE_INPUT_CLASS}
                    />
                  </label>
                  {canManage && (
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveStoreRelease(policy)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-50"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <InlineLoader message="Loading releases…" />
        </div>
      ) : byApp.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <EmptyState
            message="No builds uploaded yet."
            hint="Releases arrive from the post-build script; this page publishes and withdraws them."
          />
        </div>
      ) : (
        byApp.map(([app, releases]) => (
          <section key={app} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-3">
              <h3 className="text-sm font-bold capitalize text-slate-900">{app} app</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left">
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Version</th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</th>
                    <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Size</th>
                    <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Downloads</th>
                    <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Uploaded</th>
                    {canManage && <th className="px-4 py-3" />}
                  </tr>
                </thead>
                <tbody>
                  {releases.map((release) => (
                    <tr key={release.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3">
                        <span className="font-mono text-[13px] font-semibold text-slate-900">{release.version_name}</span>
                        <div className="font-mono text-[11px] text-slate-400">build {release.version_code}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            release.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {release.is_published ? 'Published' : 'Withdrawn'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-600">
                        {formatBytes(release.file_size)}
                      </td>
                      <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-800">
                        {release.download_count.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-[12px] text-slate-500">{formatDate(release.created_at)}</td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          {release.is_published ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setWithdrawTarget(release)}
                              className="rounded-lg border border-amber-200 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 transition hover:border-amber-400 disabled:opacity-50"
                            >
                              Withdraw
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void setPublished(release, true)}
                              className="rounded-lg border border-emerald-200 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:border-emerald-400 disabled:opacity-50"
                            >
                              Publish
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}

      <ConfirmDialog
        open={withdrawTarget !== null}
        title={withdrawTarget ? `Withdraw ${withdrawTarget.app} ${withdrawTarget.version_name}?` : ''}
        message="The apps stop being offered this build immediately, and the download link stops serving it. Anyone who already installed it keeps it — withdrawing does not uninstall anything."
        confirmLabel="Withdraw build"
        variant="danger"
        isBusy={busy}
        onConfirm={() => withdrawTarget && void setPublished(withdrawTarget, false)}
        onCancel={() => setWithdrawTarget(null)}
      />
    </div>
  );
};

export default AdminReleasesView;
