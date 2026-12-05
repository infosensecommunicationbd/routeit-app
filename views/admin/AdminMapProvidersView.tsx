import React, { useEffect, useState } from 'react';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import {
  setGoogleMapsApiKey,
  hydratePlatformGoogleMapsKey,
  useGoogleMapsHasOverride,
} from '../../services/mapProviderStore';
import { getAuthSession } from '../../services/auth';
import { fetchWithDiagnostics, parseApiEnvelope } from '../../services/http';

/* ------------------------------------------------------------------ */
/*  Map providers — platform configuration                            */
/* ------------------------------------------------------------------ */
/*
 * The only platform-level credential the app persists is the Google Maps JS
 * API key. It is now stored SERVER-SIDE on the platform_settings singleton, so
 * the super-admin sets it once here and every tenant + the public order-tracking
 * page inherit it (previously it only lived in this browser's localStorage and
 * never reached merchants). Every other provider either needs no key
 * (OpenStreetMap) or isn't wired to a platform credential store, so this surface
 * configures just the Google Maps key. Merchants choose which provider to use
 * from their own Settings; this page does not gate that.
 *
 * The "preview on this device" affordance still writes a localStorage override
 * (via mapProviderStore) so an admin can trial a key on their own browser before
 * committing it to every merchant — that override never leaves this device.
 */

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

function adminHeaders(): Record<string, string> {
  const token = getAuthSession()?.token;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function fetchPlatformMapKey(): Promise<string | null> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/map-provider`, {
    method: 'GET',
    headers: adminHeaders(),
  }, { label: 'map-providers get platform key' });

  const envelope = await parseApiEnvelope<{ google_maps_api_key: string | null }>(response);
  if (!response.ok || !envelope.success) {
    throw new Error(envelope.message || 'Failed to load map provider settings');
  }
  return envelope.data?.google_maps_api_key ?? null;
}

async function savePlatformMapKey(key: string | null): Promise<string | null> {
  const response = await fetchWithDiagnostics(`${API_BASE_URL}/platform/admin/map-provider`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ google_maps_api_key: key }),
  }, { label: 'map-providers put platform key' });

  const envelope = await parseApiEnvelope<{ google_maps_api_key: string | null }>(response);
  if (!response.ok || !envelope.success) {
    throw new Error(envelope.message || 'Failed to save map provider settings');
  }
  return envelope.data?.google_maps_api_key ?? null;
}

// Build-time env key — the last-resort fallback when no platform key is stored.
const ENV_KEY = ((import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY ?? '').toString().trim();

const AdminMapProvidersView: React.FC = () => {
  // `serverKey` is the durable platform key saved for ALL merchants. `hasPreview`
  // is true only when a device-only preview override is set (mapProviderStore).
  const [serverKey, setServerKey] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const hasPreview = useGoogleMapsHasOverride();
  // Pending destructive action awaiting the user's confirmation. Clearing (or
  // empty-saving) the platform key affects every merchant + the public
  // tracking page, so those never fire from a single click.
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'clear-everyone' }
    | { kind: 'save-empty' }
    | { kind: 'remove-preview' }
    | null
  >(null);

  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchPlatformMapKey()
      .then((key) => {
        if (cancelled) return;
        setServerKey(key);
        setDraft(key ?? '');
      })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const dirty = draft.trim() !== (serverKey ?? '');

  const handleSave = async () => {
    const next = draft.trim() || null;
    setSaving(true);
    setError('');
    try {
      const stored = await savePlatformMapKey(next);
      setServerKey(stored);
      setDraft(stored ?? '');
      // Refresh the shared platform cache so this admin's own live maps pick up
      // the new key immediately (every other tenant does so on their next load).
      void hydratePlatformGoogleMapsKey();
      if (stored) {
        flash('Saved for all merchants');
      } else {
        flash(ENV_KEY
          ? 'Cleared for all merchants — falling back to the environment key'
          : 'Google Maps API key cleared for all merchants');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save map provider settings');
    } finally {
      setSaving(false);
    }
  };

  const handleClearForEveryone = async () => {
    setDraft('');
    setSaving(true);
    setError('');
    try {
      const stored = await savePlatformMapKey(null);
      setServerKey(stored);
      void hydratePlatformGoogleMapsKey();
      flash(ENV_KEY
        ? 'Cleared for all merchants — falling back to the environment key'
        : 'Google Maps API key cleared for all merchants');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear map provider settings');
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewOnDevice = () => {
    const next = draft.trim();
    if (!next) return;
    setGoogleMapsApiKey(next);
    flash('Previewing on this device only');
  };

  const handleRemovePreview = () => {
    setGoogleMapsApiKey(null);
    flash('Preview removed');
  };

  // A non-empty save is safe and stays unconfirmed; saving an EMPTY input
  // while a platform key exists clears it for everyone, so confirm first.
  const requestSave = () => {
    if (!draft.trim() && serverKey) {
      setPendingAction({ kind: 'save-empty' });
      return;
    }
    void handleSave();
  };

  // Copy for the shared ConfirmDialog, derived from the pending action.
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    const fallbackTail = ENV_KEY
      ? ' Maps fall back to the build-time environment key.'
      : ' Google Maps stops working everywhere until a new key is saved.';
    switch (pendingAction.kind) {
      case 'clear-everyone':
        return {
          title: 'Clear the key for everyone?',
          message: `The platform Google Maps key is removed for every merchant and the public tracking page.${fallbackTail}`,
          confirmLabel: 'Clear for everyone',
        };
      case 'save-empty':
        return {
          title: 'Save an empty key?',
          message: `The field is empty — saving removes the platform Google Maps key for every merchant and the public tracking page.${fallbackTail}`,
          confirmLabel: 'Remove the key',
        };
      case 'remove-preview':
        return {
          title: 'Remove the preview key?',
          message: 'Only this browser is affected — your maps go back to the saved platform key.',
          confirmLabel: 'Remove preview',
        };
    }
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'clear-everyone':
        void handleClearForEveryone();
        break;
      case 'save-empty':
        void handleSave();
        break;
      case 'remove-preview':
        handleRemovePreview();
        break;
    }
  };

  // Three-state status for the server key: saved for everyone, env fallback
  // only, or nothing set.
  const statusLabel = serverKey
    ? 'Saved for all merchants'
    : ENV_KEY
      ? 'Using environment key'
      : 'No key set';

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Platform settings</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">Map providers</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Routeit renders maps with OpenStreetMap by default, which needs no key. To let merchants use Google Maps,
          set the platform Google Maps API key below — it is saved for every merchant and the public tracking page.
          Merchants choose their provider from their own settings.
        </p>
      </header>

      {error && (
        <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          Loading map provider settings…
        </div>
      ) : (
        <>
          {/* Google Maps key card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-blue-500 to-green-500 text-[11px] font-bold text-white shadow-sm">
                G
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Google Maps</p>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      serverKey
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {serverKey && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                    {statusLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Industry standard. Best for North America, Europe, and most urban areas worldwide.
                </p>

                <label htmlFor="gmaps-api-key" className="mt-4 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">API key</label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id="gmaps-api-key"
                    type={reveal ? 'text' : 'password'}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Paste your Google Maps API key"
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder-slate-400 transition-all focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setReveal((v) => !v)}
                    className="rounded-lg border border-slate-200 px-3 py-2.5 text-[12px] font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {reveal ? 'Hide' : 'Reveal'}
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={requestSave}
                    disabled={!dirty || saving}
                    className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                  >
                    {saving ? 'Saving…' : 'Save for all merchants'}
                  </button>
                  {/* Only offer "Clear for everyone" when a platform key is stored —
                      otherwise there's nothing on the server to clear. */}
                  {serverKey && (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ kind: 'clear-everyone' })}
                      disabled={saving}
                      className="rounded-lg border border-rose-200 px-4 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-40 dark:border-rose-500/40 dark:text-rose-400 dark:hover:bg-rose-500/10"
                    >
                      Clear for everyone
                    </button>
                  )}
                </div>

                {/* Preview-on-this-device affordance */}
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">Preview on this device</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {hasPreview
                          ? 'A device-only preview key is active — your maps use it instead of the saved key. It never reaches merchants.'
                          : 'Trial the key above on this browser only before saving it for every merchant.'}
                      </p>
                    </div>
                    {hasPreview ? (
                      <button
                        type="button"
                        onClick={() => setPendingAction({ kind: 'remove-preview' })}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-[12px] font-medium text-slate-600 transition-colors hover:bg-white dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Remove preview
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handlePreviewOnDevice}
                        disabled={!draft.trim()}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-[12px] font-medium text-slate-600 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Preview on this device
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Info box */}
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
            <div className="flex gap-3">
              <svg className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
              <div>
                <p className="text-sm font-semibold text-blue-900 dark:text-blue-200">How it works</p>
                <p className="text-xs text-blue-700 mt-1 leading-relaxed dark:text-blue-300">
                  The Google Maps key you save here is stored on the platform and inherited by every merchant and the
                  public order-tracking page, so it can be rotated without a redeploy. If no key is saved, the app falls
                  back to the build-time environment key. OpenStreetMap needs no key and is always available. Merchants
                  never see or manage the key — they only pick which provider to render.
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-xl">
          {toast}
        </div>
      )}

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingCopy?.title ?? ''}
        message={pendingCopy?.message}
        confirmLabel={pendingCopy?.confirmLabel}
        variant="danger"
        onConfirm={runPendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};

export default AdminMapProvidersView;
