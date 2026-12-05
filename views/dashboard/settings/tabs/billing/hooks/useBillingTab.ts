import { useCallback, useEffect, useState } from 'react';
import {
  fetchMerchantBilling,
  MerchantBillingError,
  requestPlanChange,
  withdrawPlanRequest,
  type MerchantBillingPayload,
  type MerchantCatalogPlan,
} from '../../../../../../services/merchantBilling';
import { refreshTenantSessionPermissions } from '../../../../../../services/auth';

export interface BillingNotice {
  tone: 'success' | 'error';
  text: string;
}

/**
 * Everything the billing tab needs: the payload, the one plan being asked
 * about, and the two writes a merchant can make.
 *
 * The payload is reloaded after every write rather than patched, because a
 * request changes several things at once (the open slot, the history, and
 * which catalog card is actionable) and the server already knows all of them.
 */
export function useBillingTab() {
  const [data, setData] = useState<MerchantBillingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<BillingNotice | null>(null);
  const [dialogPlan, setDialogPlan] = useState<MerchantCatalogPlan | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await fetchMerchantBilling());
      // The plan block in the session drives the "Your plan" card and the
      // plan-gated navigation. An admin approving a request changes it
      // server-side, so bring it current every time this page reads the
      // subscription — otherwise the two disagree until the next login.
      void refreshTenantSessionPermissions();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your plan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const submitRequest = useCallback(async (plan: MerchantCatalogPlan, note: string): Promise<boolean> => {
    setBusy(true);
    try {
      await requestPlanChange(plan.id, note);
      setNotice({ tone: 'success', text: `Request sent. We will review your move to ${plan.name} and let you know.` });
      setDialogPlan(null);
      await load();
      return true;
    } catch (e) {
      const text = e instanceof MerchantBillingError || e instanceof Error ? e.message : 'Could not send the request.';
      setNotice({ tone: 'error', text });
      return false;
    } finally {
      setBusy(false);
    }
  }, [load]);

  const withdraw = useCallback(async (requestId: number) => {
    setBusy(true);
    try {
      await withdrawPlanRequest(requestId);
      setNotice({ tone: 'success', text: 'Request withdrawn.' });
      await load();
    } catch (e) {
      setNotice({ tone: 'error', text: e instanceof Error ? e.message : 'Could not withdraw the request.' });
    } finally {
      setBusy(false);
    }
  }, [load]);

  return {
    data,
    loading,
    error,
    busy,
    notice,
    dialogPlan,
    openRequestDialog: setDialogPlan,
    closeRequestDialog: () => setDialogPlan(null),
    submitRequest,
    withdraw,
    reload: load,
    // Exposed so useSubscriptionActions can post its own banners into
    // the same slot rather than the tab growing a second notice area.
    notify: setNotice,
  };
}
