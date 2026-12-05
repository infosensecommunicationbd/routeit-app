import { useEffect, useState } from 'react';
import {
  fetchCampaignRedemptions,
  type Campaign,
  type CampaignRedemption,
} from '../../../services/platformCampaigns';

/**
 * The merchants holding places in one campaign, loaded when it is opened.
 *
 * Reloaded on every open rather than cached: places move with webhooks — a
 * trial lapses, an invoice is paid — and a list from five minutes ago is the
 * one that would mislead.
 */
export function useCampaignRedemptions(campaign: Campaign | null) {
  const [rows, setRows] = useState<CampaignRedemption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!campaign) return;

    let cancelled = false;
    setLoading(true);
    setError('');
    setRows([]);

    void (async () => {
      try {
        const data = await fetchCampaignRedemptions(campaign.id);
        if (!cancelled) setRows(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the merchants.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [campaign]);

  return { rows, loading, error };
}
