import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchSettingsIntegrations,
  updateSettingsIntegrations,
  type MerchantIntegration,
} from '../../../../services/settings';
type IntegrationDraft = { enabled: boolean; config: Record<string, string> };

/**
 * Owns the Integrations tab: the third-party connection cards (rows + editable
 * drafts) and an inline toast. Self-contained — `SettingsView` holds no
 * integration state. The map-provider section reads the shared
 * `settings.mapProvider` and stays a prop on the component (it's part of the
 * cross-cutting business profile that lives in the shell). Phone verification is
 * platform-managed (WhatsApp / Telegram) and no longer configured here.
 */
export function useIntegrationsTab() {
  const [integrationRows, setIntegrationRows] = useState<MerchantIntegration[]>([]);
  const [integrationDrafts, setIntegrationDrafts] = useState<Record<string, IntegrationDraft>>({});
  const [integrationsLoading, setIntegrationsLoading] = useState(true);
  const [integrationsError, setIntegrationsError] = useState('');
  const [integrationSavingSlug, setIntegrationSavingSlug] = useState<string | null>(null);

  const [toast, setToast] = useState<{ text: string; kind: 'success' | 'error' } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const postToast = useCallback((msg: string, kind: 'success' | 'error' = 'success') => {
    setToast({ text: msg, kind });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  const seedDraftsFromRows = useCallback((rows: MerchantIntegration[]) => {
    const drafts: Record<string, IntegrationDraft> = {};
    rows.forEach((row) => {
      const config: Record<string, string> = {};
      Object.entries(row.config || {}).forEach(([k, v]) => { config[k] = v == null ? '' : String(v); });
      drafts[row.slug] = { enabled: row.enabled, config };
    });
    setIntegrationDrafts(drafts);
  }, []);

  // Lazy-load on mount (= tab activation). The GET returns all known slugs
  // (saved or default) so a fresh tenant still sees every card.
  useEffect(() => {
    let cancelled = false;
    setIntegrationsLoading(true);
    setIntegrationsError('');
    fetchSettingsIntegrations()
      .then((rows) => {
        if (cancelled) return;
        setIntegrationRows(rows);
        seedDraftsFromRows(rows);
      })
      .catch((err) => { if (!cancelled) setIntegrationsError(err instanceof Error ? err.message : 'Failed to load integrations'); })
      .finally(() => { if (!cancelled) setIntegrationsLoading(false); });
    return () => { cancelled = true; };
  }, [seedDraftsFromRows]);

  const setIntegrationEnabled = (slug: string, enabled: boolean) => {
    setIntegrationDrafts((prev) => ({ ...prev, [slug]: { enabled, config: prev[slug]?.config ?? {} } }));
  };

  const setIntegrationConfigField = (slug: string, field: string, value: string) => {
    setIntegrationDrafts((prev) => ({
      ...prev,
      [slug]: { enabled: prev[slug]?.enabled ?? false, config: { ...(prev[slug]?.config ?? {}), [field]: value } },
    }));
  };

  const handleSaveIntegration = async (slug: string) => {
    const draft = integrationDrafts[slug];
    if (!draft) return;
    setIntegrationSavingSlug(slug);
    try {
      const config: Record<string, string | null> = {};
      Object.entries(draft.config).forEach(([k, v]) => {
        // Send everything we have; the backend preserves the prior value when
        // the incoming value starts with `***`, so masked secrets the merchant
        // didn't replace are not destroyed by echoing them back.
        config[k] = typeof v === 'string' ? v : v == null ? null : String(v);
      });
      const updated = await updateSettingsIntegrations([{ slug, enabled: draft.enabled, config }]);
      setIntegrationRows(updated);
      seedDraftsFromRows(updated);
      postToast(`${updated.find((r) => r.slug === slug)?.name || slug} saved`);
    } catch (err) {
      postToast(err instanceof Error ? err.message : 'Failed to save integration', 'error');
    } finally {
      setIntegrationSavingSlug(null);
    }
  };

  /** Removes everything saved for one integration and switches it off. */
  const handleDisconnectIntegration = async (slug: string) => {
    setIntegrationSavingSlug(slug);
    try {
      const updated = await updateSettingsIntegrations([{ slug, enabled: false, config: {}, disconnect: true }]);
      setIntegrationRows(updated);
      seedDraftsFromRows(updated);
      postToast(`${updated.find((r) => r.slug === slug)?.name || slug} details removed`);
    } catch (err) {
      postToast(err instanceof Error ? err.message : 'Could not remove the saved details', 'error');
    } finally {
      setIntegrationSavingSlug(null);
    }
  };

  return {
    integrationsLoading,
    integrationsError,
    integrationRows,
    integrationDrafts,
    integrationSavingSlug,
    setIntegrationEnabled,
    setIntegrationConfigField,
    handleSaveIntegration,
    handleDisconnectIntegration,
    toast,
    postToast,
  };
}
