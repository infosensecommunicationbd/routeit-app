import { useCallback, useEffect, useState } from 'react';
import {
  createCampaign,
  endCampaign,
  fetchCampaigns,
  fetchStripeHealth,
  migrateSubscribersToCurrentPrice,
  syncAllPlansToStripe,
  updateCampaign,
  type Campaign,
  type CampaignInput,
  type CampaignsPayload,
  type StripeHealth,
} from '../../../services/platformCampaigns';

export interface CampaignsNotice {
  tone: 'success' | 'error';
  text: string;
}

/**
 * Everything the campaigns console needs: the offers, the Stripe health block,
 * and the four writes.
 *
 * Health is loaded alongside the campaigns rather than on its own timer. The
 * two are read together on every open, and a separate poll would mean an admin
 * watching a "0 unsynced plans" badge that went stale the moment they created
 * a plan in another tab.
 *
 * Every write reloads rather than patching local state. A campaign save can
 * change several things at once — the Stripe coupon id, the sync error, the
 * running flag — and the server already knows all of them.
 */
export function useCampaigns() {
  const [payload, setPayload] = useState<CampaignsPayload | null>(null);
  const [health, setHealth] = useState<StripeHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<CampaignsNotice | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      // Health is best-effort: a console that refuses to list campaigns
      // because the health probe failed is a console that hides the thing the
      // admin came to fix.
      const [campaigns, healthResult] = await Promise.all([
        fetchCampaigns(),
        fetchStripeHealth().catch(() => null),
      ]);
      setPayload(campaigns);
      setHealth(healthResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load campaigns.');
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

  const run = useCallback(
    async (action: () => Promise<string>, fallback: string): Promise<boolean> => {
      setBusy(true);
      try {
        const text = await action();
        await load();
        setNotice({ tone: 'success', text });
        return true;
      } catch (err) {
        setNotice({ tone: 'error', text: err instanceof Error ? err.message : fallback });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const save = useCallback(
    (input: CampaignInput, existing: Campaign | null) =>
      run(async () => {
        if (existing) {
          await updateCampaign(existing.id, input);
          return `${input.name || existing.name} saved.`;
        }
        await createCampaign(input);
        return `${input.name} is live.`;
      }, 'Could not save the campaign.'),
    [run],
  );

  const end = useCallback(
    (campaign: Campaign) =>
      run(async () => {
        await endCampaign(campaign.id);
        return `${campaign.name} ended. Merchants already on it keep what they were given.`;
      }, 'Could not end the campaign.'),
    [run],
  );

  const resyncPlans = useCallback(
    () =>
      run(async () => {
        const result = await syncAllPlansToStripe();
        return result.failed === 0
          ? `${result.synced} plan(s) synced to Stripe.`
          : `${result.synced} synced, ${result.failed} failed. Open each plan for the reason.`;
      }, 'Could not sync the plans.'),
    [run],
  );

  /**
   * Move a plan's grandfathered subscribers onto its current price.
   *
   * The confirmation is the plan key, typed. A bulk price change is not
   * something to trigger by mis-clicking, and the server refuses without it.
   */
  const migrateSubscribers = useCallback(
    (planId: number, confirm: string) =>
      run(async () => {
        const result = await migrateSubscribersToCurrentPrice(planId, confirm);

        return result.failed.length === 0
          ? `${result.moved} merchant(s) moved onto the current price, prorated.`
          : `${result.moved} moved, ${result.failed.length} failed and are still on the old price.`;
      }, 'Could not migrate the subscribers.'),
    [run],
  );

  return {
    campaigns: payload?.campaigns ?? [],
    types: payload?.types ?? [],
    durations: payload?.durations ?? [],
    countsOnOptions: payload?.counts_on ?? [],
    audiences: payload?.audiences ?? [],
    health,
    loading,
    error,
    busy,
    notice,
    reload: load,
    save,
    end,
    resyncPlans,
    migrateSubscribers,
  };
}
